import { EventEmitter } from "node:events";
import {
  CAPABILITY_REQUEST_NOTE_MAX,
  GrantableCapabilities,
  isGrantableCapability,
  type CapabilityGrantInfo,
  type CapabilityRequestInfo,
  type GrantableCapability,
  type KnownAccountInfo
} from "@avvado/shared";
import capabilityGrantModel, { type CapabilityGrantRecord } from "../../models/capabilityGrant.model";
import capabilityRequestModel, { type CapabilityRequestRecord } from "../../models/capabilityRequest.model";
import knownAccountModel, { type KnownAccountRecord } from "../../models/knownAccount.model";
import { isOperatorRole, type Actor } from "../../platform/access";
import { HttpError } from "../../platform/http";
import { toApiEntity } from "../../utils/toApiEntity";

/** A failure the API answers with its status and message. */
export class AccessError extends HttpError {
  constructor(status: 400 | 403 | 404 | 409, message: string) {
    super(status, message);
    this.name = "AccessError";
  }
}

/** The person acting, as the access token describes them. */
export type SignedIn = { sub: string; name?: string | null; email?: string | null; role?: string };

/** Emits `changed` with an account id whenever its grants change, e.g. so waiting analyses can start. */
export const grantEvents = new EventEmitter();

const ONE_HOUR = 60 * 60 * 1000;

const assertCapability = (value: unknown): GrantableCapability => {
  if (!isGrantableCapability(value)) {
    throw new AccessError(400, `Unknown capability. Grantable are: ${GrantableCapabilities.join(", ")}.`);
  }
  return value;
};

const toGrantInfo = (record: CapabilityGrantRecord): CapabilityGrantInfo => ({
  capability: record.capability,
  grantedBy: record.grantedBy,
  grantedByName: record.grantedByName ?? "",
  grantedAt: record.grantedAt
});

const toRequestInfo = (record: CapabilityRequestRecord): CapabilityRequestInfo => {
  const entity = toApiEntity(record)!;
  return {
    id: entity.id,
    ownerId: entity.ownerId,
    capability: entity.capability,
    note: entity.note ?? "",
    status: entity.status,
    createdAt: entity.createdAt,
    ...(entity.resolvedBy && {
      resolvedBy: entity.resolvedBy,
      resolvedByName: entity.resolvedByName,
      resolvedAt: entity.resolvedAt
    })
  };
};

export const grantService = {
  /** Checked on every use, without a cache, so a revoke applies to the very next request. */
  async holds(actor: Actor, capability: GrantableCapability): Promise<boolean> {
    if (actor.isOperator) {
      return true;
    }
    return (await capabilityGrantModel.model.findOne({ ownerId: actor.ownerId, capability }).lean()) !== null;
  },

  async capabilitiesOf(actor: Actor): Promise<GrantableCapability[]> {
    if (actor.isOperator) {
      return [...GrantableCapabilities];
    }
    const grants = (await capabilityGrantModel.model.find({ ownerId: actor.ownerId }).lean()) as CapabilityGrantRecord[];
    return GrantableCapabilities.filter((capability) => grants.some((grant) => grant.capability === capability));
  },

  /**
   * Remembers an account that signed in. Writes at most once an hour, unless its name, email or role changed:
   * the role matters at once, because background work decides operator status by it.
   */
  async recordSignIn(account: SignedIn, now = new Date()): Promise<void> {
    const seen = {
      name: account.name ?? "",
      email: account.email ?? "",
      role: account.role ?? ""
    };
    const known = (await knownAccountModel.model.findOne({ ownerId: account.sub }).lean()) as KnownAccountRecord | null;
    if (!known) {
      const at = now.toISOString();
      try {
        await knownAccountModel.model.create({ ownerId: account.sub, ...seen, firstSeenAt: at, lastSeenAt: at });
      } catch (error) {
        // Two first requests at once: the other one recorded the account.
        if ((error as { code?: number }).code !== 11000) throw error;
      }
      return;
    }
    const changed = known.name !== seen.name || known.email !== seen.email || known.role !== seen.role;
    const stale = now.getTime() - Date.parse(known.lastSeenAt) >= ONE_HOUR;
    if (changed || stale) {
      await knownAccountModel.model.updateOne(
        { ownerId: account.sub },
        { $set: { ...seen, lastSeenAt: now.toISOString() } }
      );
    }
  },

  async requestCapability(actor: Actor, capability: unknown, note: unknown): Promise<CapabilityRequestInfo> {
    if (actor.isOperator) {
      throw new AccessError(400, "Operators already hold every capability.");
    }
    const wanted = assertCapability(capability);
    const text = typeof note === "string" ? note.trim() : "";
    if (note !== undefined && typeof note !== "string") {
      throw new AccessError(400, "The note must be text.");
    }
    if (text.length > CAPABILITY_REQUEST_NOTE_MAX) {
      throw new AccessError(400, `The note can be at most ${CAPABILITY_REQUEST_NOTE_MAX} characters long.`);
    }
    if (await this.holds(actor, wanted)) {
      throw new AccessError(409, "You already hold this capability.");
    }
    const findOpen = async () =>
      (await capabilityRequestModel.model
        .findOne({ ownerId: actor.ownerId, capability: wanted, status: "open" })
        .lean()) as CapabilityRequestRecord | null;
    const open = await findOpen();
    if (open) {
      return toRequestInfo(open);
    }
    try {
      const created = await capabilityRequestModel.model.create({
        ownerId: actor.ownerId,
        capability: wanted,
        note: text,
        status: "open",
        createdAt: new Date().toISOString()
      });
      return toRequestInfo(("toObject" in created ? created.toObject() : created) as CapabilityRequestRecord);
    } catch (error) {
      // A request that arrived at the same moment was stored first (unique index `one_open_request`).
      const winner = (error as { code?: number }).code === 11000 ? await findOpen() : null;
      if (!winner) throw error;
      return toRequestInfo(winner);
    }
  },

  async requestsOf(ownerId: string): Promise<CapabilityRequestInfo[]> {
    const records = (await capabilityRequestModel.model
      .find({ ownerId })
      .sort({ createdAt: -1 })
      .lean()) as CapabilityRequestRecord[];
    return records.map(toRequestInfo);
  },

  async listAccounts(): Promise<KnownAccountInfo[]> {
    const [accounts, grants, requests] = (await Promise.all([
      knownAccountModel.model.find().sort({ lastSeenAt: -1 }).lean(),
      capabilityGrantModel.model.find().lean(),
      capabilityRequestModel.model.find({ status: "open" }).sort({ createdAt: 1 }).lean()
    ])) as [KnownAccountRecord[], CapabilityGrantRecord[], CapabilityRequestRecord[]];
    return accounts.map((account) => ({
      id: account.ownerId,
      name: account.name ?? "",
      email: account.email ?? "",
      role: account.role ?? "",
      isOperator: isOperatorRole(account.role),
      firstSeenAt: account.firstSeenAt,
      lastSeenAt: account.lastSeenAt,
      grants: grants.filter((grant) => grant.ownerId === account.ownerId).map(toGrantInfo),
      openRequests: requests.filter((request) => request.ownerId === account.ownerId).map(toRequestInfo)
    }));
  },

  async assertKnown(ownerId: string): Promise<void> {
    if (!(await knownAccountModel.model.findOne({ ownerId }).lean())) {
      throw new AccessError(404, "This account has never signed in to avvado.");
    }
  },

  /** Gives a capability. Giving it again changes nothing; an open request for it counts as approved. */
  async grant(operator: SignedIn, ownerId: string, capability: unknown): Promise<CapabilityGrantInfo> {
    const wanted = assertCapability(capability);
    await this.assertKnown(ownerId);
    const now = new Date().toISOString();
    const existing = (await capabilityGrantModel.model.findOne({ ownerId, capability: wanted }).lean()) as
      | CapabilityGrantRecord
      | null;
    let grant = existing;
    if (!grant) {
      try {
        const created = await capabilityGrantModel.model.create({
          ownerId,
          capability: wanted,
          grantedBy: operator.sub,
          grantedByName: operator.name ?? "",
          grantedAt: now
        });
        grant = ("toObject" in created ? created.toObject() : created) as CapabilityGrantRecord;
      } catch (error) {
        // Granted twice at the same moment: the other grant stands.
        if ((error as { code?: number }).code !== 11000) throw error;
        grant = (await capabilityGrantModel.model.findOne({ ownerId, capability: wanted }).lean()) as CapabilityGrantRecord;
      }
    }
    await capabilityRequestModel.model.updateMany(
      { ownerId, capability: wanted, status: "open" },
      { $set: { status: "approved", resolvedBy: operator.sub, resolvedByName: operator.name ?? "", resolvedAt: now } }
    );
    if (!existing) {
      grantEvents.emit("changed", ownerId);
    }
    return toGrantInfo(grant);
  },

  /** Takes a capability away. The account's records stay. */
  async revoke(ownerId: string, capability: unknown): Promise<{ revoked: boolean }> {
    const wanted = assertCapability(capability);
    await this.assertKnown(ownerId);
    const { deletedCount } = await capabilityGrantModel.model.deleteMany({ ownerId, capability: wanted });
    if (deletedCount > 0) {
      grantEvents.emit("changed", ownerId);
    }
    return { revoked: deletedCount > 0 };
  },

  async resolveRequest(
    operator: SignedIn,
    requestId: string,
    decision: "approve" | "decline"
  ): Promise<CapabilityRequestInfo> {
    const request = (await capabilityRequestModel.model.findOne({ _id: requestId }).lean()) as CapabilityRequestRecord | null;
    if (!request) {
      throw new AccessError(404, "request not found");
    }
    if (request.status !== "open") {
      throw new AccessError(409, "This request has already been resolved.");
    }
    if (decision === "approve") {
      // Also marks this request approved.
      await this.grant(operator, request.ownerId, request.capability);
    } else {
      await capabilityRequestModel.model.updateOne(
        { _id: requestId, status: "open" },
        {
          $set: {
            status: "declined",
            resolvedBy: operator.sub,
            resolvedByName: operator.name ?? "",
            resolvedAt: new Date().toISOString()
          }
        }
      );
    }
    return toRequestInfo((await capabilityRequestModel.model.findOne({ _id: requestId }).lean()) as CapabilityRequestRecord);
  }
};
