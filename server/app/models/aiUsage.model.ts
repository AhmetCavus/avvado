import { createCollection, Provider } from "yappio";

/** How many AI analyses an account had on one day (Europe/Berlin). One record per account and day. */
export interface AiUsage {
  id: string;
  ownerId: string;
  /** YYYY-MM-DD in Europe/Berlin. */
  day: string;
  count: number;
  /** For the expiry index: old days disappear on their own. */
  createdAt: Date;
}

const AiUsageModel = createCollection<AiUsage>("AiUsage").withSchema({
  ownerId: { ...Provider.String, required: true },
  day: { ...Provider.String, required: true },
  count: { ...Provider.Number, required: true, default: 0 },
  createdAt: { ...Provider.Date, required: false }
});

export type AiUsageRecord = Omit<AiUsage, "id"> & { _id?: unknown };
export default AiUsageModel;
