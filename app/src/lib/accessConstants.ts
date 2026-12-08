import type { GrantableCapability } from "@avvado/shared";

/*
 * Values from @avvado/shared, repeated here: the site imports only types from it, because its CommonJS build
 * does not bundle (as with `clientRoutes`). The checks below fail to compile when the copies drift.
 */

export const GRANTABLE_CAPABILITIES = ["smb.sources", "ai.raised"] as const satisfies readonly GrantableCapability[];
type Missing = Exclude<GrantableCapability, (typeof GRANTABLE_CAPABILITIES)[number]>;
const everyCapabilityListed: [Missing] extends [never] ? true : false = true;
void everyCapabilityListed;

/** CAPABILITY_REQUEST_NOTE_MAX on the server. */
export const REQUEST_NOTE_MAX = 500;

/** DEFAULT_AI_DAILY_LIMIT and DEFAULT_AI_RAISED_DAILY_LIMIT on the server; shown until the settings have loaded. */
export const DEFAULT_LIMITS = { daily: 20, raised: 200 };
