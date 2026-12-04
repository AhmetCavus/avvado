export interface DataModel {
  id: string;
}

export interface Collection<T extends DataModel> {
  findAll(): Promise<T[]>;
  findById(id: string): Promise<T | undefined>;
  findByIds(ids: string[]): Promise<T[]>;
  create(item: Omit<T, "id">): Promise<T>;
  createOrUpdate(item: T): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
}

export function createInMemoryCollection<T extends DataModel>(seedData: T[] = []) {
  const data = new Map<string, T>(seedData.map((item) => [item.id, item]));

  return {
    async findAll() {
      return [...data.values()].sort((a, b) => (a.id > b.id ? 1 : -1));
    },
    async findById(id: string) {
      return data.get(id);
    },
    async findByIds(ids: string[]) {
      return ids.map((id) => data.get(id)).filter((item): item is T => Boolean(item));
    },
    async create(item: Omit<T, "id">) {
      const created = { ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}` } as T;
      data.set(created.id, created);
      return created;
    },
    async createOrUpdate(item: T) {
      data.set(item.id, item);
      return item;
    },
    async update(id: string, patch: Partial<T>) {
      const current = data.get(id);
      if (!current) {
        throw new Error(`Item ${id} not found`);
      }
      const updated = { ...current, ...patch } as T;
      data.set(id, updated);
      return updated;
    }
  };
}
