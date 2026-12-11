import type { CapabilityRequestInfo, GrantableCapability } from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

export const fetchMyRequests = () => requestJson<CapabilityRequestInfo[]>(clientRoutes.accountRequests);

export const requestCapability = (capability: GrantableCapability, note: string) =>
  requestJson<CapabilityRequestInfo>(clientRoutes.accountRequests, {
    method: "POST",
    body: JSON.stringify({ capability, note })
  });
