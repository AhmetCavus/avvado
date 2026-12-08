# Proposal

## Why

Anyone with an account in the family (ellma, assma, llmon) can sign in to avvado. Today access has only two levels: every
signed-in person, or the `admin`/`root` operator roles from yappio-auth. Features like SMB sources and heavy AI use
are too risky or too costly for everyone, but operator access is far too broad to hand out. Admins need to grant single
capabilities to single accounts. SMB auto-scan (`smb-auto-scan`) depends on this.

## What Changes

- Add capability grants that an admin gives to, or revokes from, an account inside avvado, separate from the yappio-auth
  roles. First capabilities: `smb.sources` (own SMB paths and scans) and `ai.raised` (a higher daily AI limit).
- Admins see the accounts that have signed in to avvado at least once and manage their grants there. Signed-in users
  can see their own grants and request one.
- Local server paths, the processing queue and settings stay operator-only and can never be granted.
- AI analysis is open to every account, limited to a number of analyses per day. The `ai.raised` grant raises that
  limit. A document over the limit waits in the queue until the next day instead of failing. Text extraction runs
  without a limit.
- Add an admin-managed allowlist of SMB hosts. SMB connections, tests and scans to hosts outside the list are refused,
  because a granted user could otherwise make the server reach any host on its network.
- Store SMB passwords encrypted at rest and never return them to the client. **BREAKING**: existing plaintext
  `smbPassword` values are migrated, and API responses no longer contain them.
- The account endpoint reports the account's grants, so the site shows only the features the person can use.

## Capabilities

### New Capabilities

- `capability-grants`: which capabilities exist, how admins grant and revoke them, how accounts request them, and which
  features each capability unlocks. Includes the rule that operator-only features cannot be granted.
- `ai-usage-limits`: the daily AI analysis limit per account, how a grant raises it, and how items over the limit are
  queued instead of failing.
- `smb-connection-security`: the SMB host allowlist and how SMB credentials are stored, used and never exposed.

### Modified Capabilities

None. There are no specs yet.

## Impact

- `server/app/platform/access.ts`: add a grant check next to `requirePerson`/`requireOperator`. `AccountInfo` gains the
  account's grants.
- New owned model for grants (registered in `server/app/platform/owned.ts`), plus a record of the accounts seen.
- `server/app/platform/rateLimit.ts` keeps counts in memory. A daily AI limit has to survive restarts, so it needs to
  be persisted.
- `DocumentSource` model and services, `smbPath.service.ts`: encrypted credentials, allowlist check before every
  `smbclient` call.
- Settings: a new allowlist field. A new admin page for accounts and grants, and a request button for users.
- New secret in `server/.env` for credential encryption.
- `shared` contracts for grants and account info.
