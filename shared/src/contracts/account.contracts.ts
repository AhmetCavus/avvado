import type { GrantableCapability } from "../constants/permissions";

/** How much AI analysis the account has today. A day runs from midnight to midnight, Berlin time. */
export interface AiUsage {
  /** `null` for operators, who are not limited. */
  limit: number | null;
  used: number;
  /** Documents with extracted text that wait for a free analysis. */
  waiting: number;
  /** When `used` starts again at 0 (ISO time). */
  resetsAt: string;
}

/** The signed-in person, as yappio-auth describes them in the access token. */
export interface AccountInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  /** Admin and root: may set up folder sources and change the settings of the installation. */
  isOperator: boolean;
  /** What the account may use now. Operators hold every grantable capability. */
  capabilities: GrantableCapability[];
  aiUsage: AiUsage;
}

export interface CapabilityGrantInfo {
  capability: GrantableCapability;
  grantedBy: string;
  grantedByName: string;
  grantedAt: string;
}

export type CapabilityRequestStatus = "open" | "approved" | "declined";

export interface CapabilityRequestInfo {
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

export interface CapabilityRequestInput {
  capability: GrantableCapability;
  note?: string;
}

/** An account that has signed in to avvado at least once, as operators see it. */
export interface KnownAccountInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  isOperator: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  grants: CapabilityGrantInfo[];
  openRequests: CapabilityRequestInfo[];
}

export interface KnownAccountListResponse {
  items: KnownAccountInfo[];
  total: number;
}

/** Longest note an account can add to a request. */
export const CAPABILITY_REQUEST_NOTE_MAX = 500;
