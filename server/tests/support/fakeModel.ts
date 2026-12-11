import { randomBytes } from "node:crypto";

/**
 * A small in-memory stand-in for the part of a Mongoose model avvado's services use, so service tests run
 * without a database. It knows plain equality, `$lt`, `$lte`, `$gt`, `$gte`, `$in`, `$nin`, `$ne` and `$exists` in filters;
 * `$set`, `$setOnInsert`, `$unset` and `$inc` in updates; upsert; unique indexes (duplicate key = code 11000); sort, select, limit.
 */
type Doc = Record<string, unknown> & { _id: string };
type Filter = Record<string, unknown>;

const newId = () => randomBytes(12).toString("hex");

const matchesValue = (actual: unknown, expected: unknown): boolean => {
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    const ops = expected as Record<string, unknown>;
    if (Object.keys(ops).some((key) => key.startsWith("$"))) {
      return Object.entries(ops).every(([op, value]) => {
        switch (op) {
          case "$lt":
            return actual !== undefined && (actual as number) < (value as number);
          case "$lte":
            return actual !== undefined && (actual as number) <= (value as number);
          case "$gt":
            return actual !== undefined && (actual as number) > (value as number);
          case "$gte":
            return actual !== undefined && (actual as number) >= (value as number);
          case "$in":
            return (value as unknown[]).some((entry) => String(entry) === String(actual));
          case "$nin":
            return !(value as unknown[]).some((entry) => String(entry) === String(actual));
          case "$ne":
            return String(actual) !== String(value);
          case "$exists":
            return (actual !== undefined) === Boolean(value);
          default:
            throw new Error(`fakeModel does not know ${op}`);
        }
      });
    }
  }
  if (actual === undefined || expected === undefined) {
    return actual === expected;
  }
  return String(actual) === String(expected);
};

const matches = (doc: Doc, filter: Filter) =>
  Object.entries(filter).every(([key, expected]) => matchesValue(doc[key], expected));

const clone = <T>(value: T): T => structuredClone(value);

class DuplicateKeyError extends Error {
  code = 11000;
  constructor(index: string[]) {
    super(`E11000 duplicate key error index: ${index.join("_")}`);
  }
}

class FakeQuery<T> implements PromiseLike<T> {
  private sortBy?: Record<string, 1 | -1>;
  private projection?: Record<string, 0 | 1>;
  private max?: number;

  constructor(private readonly run: () => unknown) {}

  lean() {
    return this;
  }
  exec() {
    return Promise.resolve(this.result());
  }
  sort(sortBy: Record<string, 1 | -1>) {
    this.sortBy = sortBy;
    return this;
  }
  select(projection: Record<string, 0 | 1>) {
    this.projection = projection;
    return this;
  }
  limit(max: number) {
    this.max = max;
    return this;
  }

  private shape(doc: Doc | null) {
    if (!doc || !this.projection) {
      return doc;
    }
    const keep = Object.entries(this.projection).filter(([, on]) => on).map(([key]) => key);
    if (keep.length === 0) {
      return doc;
    }
    return Object.fromEntries(Object.entries(doc).filter(([key]) => key === "_id" || keep.includes(key)));
  }

  private result(): T {
    const value = this.run();
    if (!Array.isArray(value)) {
      return this.shape(value as Doc | null) as T;
    }
    let list = [...(value as Doc[])];
    if (this.sortBy) {
      const entries = Object.entries(this.sortBy);
      list.sort((a, b) => {
        for (const [key, direction] of entries) {
          const left = a[key] as string | number;
          const right = b[key] as string | number;
          if (left < right) return -direction;
          if (left > right) return direction;
        }
        return 0;
      });
    }
    if (this.max !== undefined) {
      list = list.slice(0, this.max);
    }
    return list.map((doc) => this.shape(doc)) as T;
  }

  then<R1 = T, R2 = never>(
    onFulfilled?: ((value: T) => R1 | PromiseLike<R1>) | null,
    onRejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null
  ): PromiseLike<R1 | R2> {
    return new Promise<T>((resolve) => resolve(this.result())).then(onFulfilled, onRejected);
  }
}

export class FakeModel {
  readonly docs: Doc[] = [];

  /** A unique index is its keys, or its keys and a filter for a partial index (`partialFilterExpression`). */
  constructor(private readonly uniqueIndexes: (string[] | { keys: string[]; where: Doc })[] = []) {}

  private checkUnique(candidate: Doc) {
    for (const entry of this.uniqueIndexes) {
      const { keys: index, where } = Array.isArray(entry) ? { keys: entry, where: {} } : entry;
      const covered = (doc: Doc) => Object.entries(where).every(([key, value]) => doc[key] === value);
      if (!covered(candidate)) continue;
      const clash = this.docs.find(
        (doc) =>
          doc._id !== candidate._id && covered(doc) && index.every((key) => String(doc[key]) === String(candidate[key]))
      );
      if (clash) {
        throw new DuplicateKeyError(index);
      }
    }
  }

  private applyUpdate(doc: Doc, update: Record<string, unknown>) {
    const hasOperators = Object.keys(update).some((key) => key.startsWith("$"));
    const set = (hasOperators ? update.$set : update) as Record<string, unknown> | undefined;
    for (const [key, value] of Object.entries(set ?? {})) {
      if (key === "_id") continue;
      if (value === undefined) delete doc[key];
      else doc[key] = clone(value);
    }
    for (const key of Object.keys((update.$unset as Record<string, unknown>) ?? {})) {
      delete doc[key];
    }
    for (const [key, value] of Object.entries((update.$inc as Record<string, number>) ?? {})) {
      doc[key] = ((doc[key] as number) ?? 0) + value;
    }
  }

  private seedFromFilter(filter: Filter): Doc {
    const doc: Doc = { _id: newId() };
    for (const [key, value] of Object.entries(filter)) {
      if (!(value && typeof value === "object")) {
        doc[key] = value;
      }
    }
    return doc;
  }

  find(filter: Filter = {}) {
    return new FakeQuery<Doc[]>(() => clone(this.docs.filter((doc) => matches(doc, filter))));
  }

  findOne(filter: Filter = {}) {
    return new FakeQuery<Doc | null>(() => clone(this.docs.find((doc) => matches(doc, filter)) ?? null));
  }

  findById(id: string) {
    return this.findOne({ _id: id });
  }

  async exists(filter: Filter = {}) {
    const doc = this.docs.find((entry) => matches(entry, filter));
    return doc ? { _id: doc._id } : null;
  }

  findByIdAndUpdate(id: string, update: Record<string, unknown>, options: { new?: boolean } = {}) {
    return this.findOneAndUpdate({ _id: id }, update, options);
  }

  async countDocuments(filter: Filter = {}) {
    return this.docs.filter((doc) => matches(doc, filter)).length;
  }

  async create(input: Record<string, unknown>) {
    const doc = { ...clone(input), _id: (input._id as string) ?? newId() } as Doc;
    for (const key of Object.keys(doc)) {
      if (doc[key] === undefined) delete doc[key];
    }
    this.checkUnique(doc);
    this.docs.push(doc);
    return clone(doc);
  }

  async insertMany(inputs: Record<string, unknown>[]) {
    return Promise.all(inputs.map((input) => this.create(input)));
  }

  findOneAndUpdate(filter: Filter, update: Record<string, unknown>, options: { upsert?: boolean; new?: boolean } = {}) {
    return new FakeQuery<Doc | null>(() => {
      const existing = this.docs.find((doc) => matches(doc, filter));
      if (existing) {
        const before = clone(existing);
        const next = clone(existing);
        this.applyUpdate(next, update);
        this.checkUnique(next);
        Object.keys(existing).forEach((key) => delete existing[key]);
        Object.assign(existing, next);
        return clone(options.new ? existing : before);
      }
      if (!options.upsert) {
        return null;
      }
      const doc = this.seedFromFilter(filter);
      this.applyUpdate(doc, update);
      this.applyUpdate(doc, { $set: update.$setOnInsert ?? {} });
      this.checkUnique(doc);
      this.docs.push(doc);
      return options.new ? clone(doc) : null;
    });
  }

  findOneAndDelete(filter: Filter) {
    return new FakeQuery<Doc | null>(() => {
      const index = this.docs.findIndex((doc) => matches(doc, filter));
      if (index < 0) return null;
      const [removed] = this.docs.splice(index, 1);
      return clone(removed!);
    });
  }

  async updateOne(filter: Filter, update: Record<string, unknown>, options: { upsert?: boolean } = {}) {
    const result = await this.findOneAndUpdate(filter, update, options);
    return { matchedCount: result ? 1 : 0 };
  }

  async updateMany(filter: Filter, update: Record<string, unknown>) {
    const hits = this.docs.filter((doc) => matches(doc, filter));
    hits.forEach((doc) => this.applyUpdate(doc, update));
    return { modifiedCount: hits.length };
  }

  async deleteOne(filter: Filter = {}) {
    const index = this.docs.findIndex((doc) => matches(doc, filter));
    if (index < 0) return { deletedCount: 0 };
    this.docs.splice(index, 1);
    return { deletedCount: 1 };
  }

  async deleteMany(filter: Filter = {}) {
    const keep = this.docs.filter((doc) => !matches(doc, filter));
    const deletedCount = this.docs.length - keep.length;
    this.docs.splice(0, this.docs.length, ...keep);
    return { deletedCount };
  }
}

/** Puts a fake behind a yappio collection for the length of a test file. */
export function useFake<T extends { model: unknown }>(collection: T, fake = new FakeModel()): FakeModel {
  (collection as { model: unknown }).model = fake;
  return fake;
}
