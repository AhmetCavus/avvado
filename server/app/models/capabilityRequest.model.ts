import { createCollection, Provider } from "yappio";
import type { CapabilityRequestStatus, GrantableCapability } from "@avvado/shared";

/** An account asking operators for a capability. */
export interface CapabilityRequest {
  id: string;
  ownerId: string;
  capability: GrantableCapability;
  note: string;
  status: CapabilityRequestStatus;
  createdAt: string;
  resolvedBy?: string;
  resolvedByName?: string;
  resolvedAt?: string;
}

const CapabilityRequestModel = createCollection<CapabilityRequest>("CapabilityRequest").withSchema({
  ownerId: { ...Provider.String, required: true },
  capability: { ...Provider.String, required: true },
  note: { ...Provider.String, required: false, default: "" },
  status: { ...Provider.String, required: true, default: "open" },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  resolvedBy: { ...Provider.String, required: false },
  resolvedByName: { ...Provider.String, required: false },
  resolvedAt: { ...Provider.String, required: false }
});

export type CapabilityRequestRecord = Omit<CapabilityRequest, "id"> & { _id?: unknown };
export default CapabilityRequestModel;
