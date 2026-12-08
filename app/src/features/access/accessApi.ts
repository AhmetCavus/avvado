import type {
  CapabilityGrantInfo,
  CapabilityRequestInfo,
  GrantableCapability,
  KnownAccountListResponse
} from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

export const fetchMyRequests = () => requestJson<CapabilityRequestInfo[]>(clientRoutes.accountRequests);

export const requestCapability = (capability: GrantableCapability, note: string) =>
  requestJson<CapabilityRequestInfo>(clientRoutes.accountRequests, {
    method: "POST",
    body: JSON.stringify({ capability, note })
  });

export const fetchAccounts = () => requestJson<KnownAccountListResponse>(clientRoutes.adminAccounts);

const grantPath = (ownerId: string, capability: GrantableCapability) =>
  `${clientRoutes.adminAccounts}/${encodeURIComponent(ownerId)}/grants/${encodeURIComponent(capability)}`;

export const grantCapability = (ownerId: string, capability: GrantableCapability) =>
  requestJson<CapabilityGrantInfo>(grantPath(ownerId, capability), { method: "PUT" });

export const revokeCapability = (ownerId: string, capability: GrantableCapability) =>
  requestJson<{ revoked: boolean }>(grantPath(ownerId, capability), { method: "DELETE" });

export const resolveRequest = (requestId: string, decision: "approve" | "decline") =>
  requestJson<CapabilityRequestInfo>(`${clientRoutes.adminRequests}/${encodeURIComponent(requestId)}/${decision}`, {
    method: "POST"
  });
