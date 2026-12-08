import { createCollection, Provider } from "yappio";

/** An account that has signed in to avvado at least once; `ownerId` is its yappio-auth id. */
export interface KnownAccount {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  /** The role from the last sign-in. Background work, which has no token, decides operator status by it. */
  role: string;
  firstSeenAt: string;
  lastSeenAt: string;
}

const KnownAccountModel = createCollection<KnownAccount>("KnownAccount").withSchema({
  ownerId: { ...Provider.String, required: true, unique: true },
  name: { ...Provider.String, required: false, default: "" },
  email: { ...Provider.String, required: false, default: "" },
  role: { ...Provider.String, required: false, default: "" },
  firstSeenAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  lastSeenAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type KnownAccountRecord = Omit<KnownAccount, "id"> & { _id?: unknown };
export default KnownAccountModel;
