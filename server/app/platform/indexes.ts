import aiUsageModel from "../models/aiUsage.model";
import capabilityGrantModel from "../models/capabilityGrant.model";
import capabilityRequestModel from "../models/capabilityRequest.model";
import { logger } from "../utils/logger";

type Indexed = { model: { collection: { createIndex(keys: object, options?: object): Promise<unknown> } } };

/**
 * Indexes the collection schemas cannot express: compound keys and expiry. Creating an existing index again
 * changes nothing, so this runs on every start.
 */
export const INDEXES: { collection: unknown; keys: Record<string, 1 | -1>; options?: object }[] = [
  { collection: capabilityGrantModel, keys: { ownerId: 1, capability: 1 }, options: { unique: true } },
  { collection: capabilityRequestModel, keys: { ownerId: 1, status: 1 } },
  // At most one open request per account and capability, even when two arrive at the same moment.
  {
    collection: capabilityRequestModel,
    keys: { ownerId: 1, capability: 1 },
    options: { unique: true, partialFilterExpression: { status: "open" }, name: "one_open_request" }
  },
  { collection: aiUsageModel, keys: { ownerId: 1, day: 1 }, options: { unique: true } },
  { collection: aiUsageModel, keys: { createdAt: 1 }, options: { expireAfterSeconds: 40 * 24 * 60 * 60 } }
];

export async function ensureIndexes(): Promise<void> {
  for (const { collection, keys, options } of INDEXES) {
    await (collection as Indexed).model.collection.createIndex(keys, options);
  }
  logger.info(`Ensured ${INDEXES.length} indexes.`);
}
