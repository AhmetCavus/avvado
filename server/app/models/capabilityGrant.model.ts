import { createCollection, Provider } from "yappio";
import type { GrantableCapability } from "@avvado/shared";

/** A capability an operator gave to one account. At most one per account and capability (see platform/indexes). */
export interface CapabilityGrant {
  id: string;
  ownerId: string;
  capability: GrantableCapability;
  /** The operator's account id and name at the time of granting. */
  grantedBy: string;
  grantedByName: string;
  grantedAt: string;
}

const CapabilityGrantModel = createCollection<CapabilityGrant>("CapabilityGrant").withSchema({
  ownerId: { ...Provider.String, required: true },
  capability: { ...Provider.String, required: true },
  grantedBy: { ...Provider.String, required: true },
  grantedByName: { ...Provider.String, required: false, default: "" },
  grantedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type CapabilityGrantRecord = Omit<CapabilityGrant, "id"> & { _id?: unknown };
export default CapabilityGrantModel;
