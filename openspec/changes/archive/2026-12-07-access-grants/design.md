# Design

## Context

See `proposal.md` for the motivation. The specs (`capability-grants`, `ai-usage-limits`, `smb-connection-security`)
define the behavior. This document covers how it fits into the existing code.

Current state that shapes the approach:

- Access is decided in `server/app/platform/access.ts` by the yappio-auth role in the access token:
  `requirePerson()` for everyone, `requireOperator()` (`admin`, `root`) for the rest. `server/app/index.ts` mounts
  the operator routes behind one `server.use("/api", requireOperator())`.
- avvado has no record of who uses it. `GET /api/account` only echoes the token.
- Uploads run through an in-memory promise chain in `document.routes.ts`. `DocumentIngestionProcessor.process()`
  extracts text and calls the agent in one go. `documentService.failInterrupted()` marks everything `processing`,
  `pending` or `running` as failed on start.
- `RateLimiter` keeps counts in memory. That's fine for the upload limit, but not for a daily limit that has to
  survive restarts.
- SMB passwords are plaintext in `DocumentSource.smbPassword` and `AppSetting.smbPassword`. Sources fall back to the
  shared credentials in the settings (`documentSource.service.ts`, `FolderWatchService.ts`, `setup.service.ts`).
  `GET /api/settings` returns the password.
- Every model with `ownerId` must be listed in `platform/owned.ts`. `tests/ownership.test.ts` enforces this, and
  `deleteOwnedRecords` runs when yappio-auth reports a deleted account.

## Goals / Non-Goals

**Goals:**
- One place that answers "may this account use capability X right now", used by routes and background work alike.
- An AI counter that is exact under concurrency and survives restarts.
- Waiting documents that keep their extracted text and need no second extraction.
- Every SMB call goes through a single checkpoint for host and credentials, so no caller can bypass it.

**Non-Goals:**
- No SMB sources for granted users yet. The routes and wizard come with `smb-auto-scan`. This change only provides
  the capability, the checks and the security around SMB.
- Grants don't expire and aren't scoped (e.g. per host).
- No key rotation for the SMB encryption key.
- The upload limits (100 documents, 20 uploads a day) stay as they are.
- Operator roles stay managed in yappio-auth.

## Decisions

### 1. Grants live in avvado, not in yappio-auth

Grants are stored in avvado's database (`CapabilityGrant`, `CapabilityRequest`), not as roles or claims in
yappio-auth.

- Why: the capabilities are avvado-specific. Adding claims to yappio-auth would mean changes in another service and
  tokens that only refresh on the next sign-in, while revocation has to take effect immediately (spec: "Revoked grant
  takes effect immediately").
- Alternative: roles in yappio-auth (e.g. `avvado-smb`). Rejected: revocation is delayed until the token expires,
  and the family's roles would get cluttered with per-app permissions.

### 2. Capability check per request, without caching

`requireCapability(capability)` in `access.ts`: operators pass right away. Everyone else needs a lookup on
`CapabilityGrant` by `(ownerId, capability)` (unique index). A helper `holdsCapability(ownerId, capability)` does
the same for background work.

- Why: one indexed lookup per request is cheap, and a cache would delay revocation.
- Operators are recognized by their token role. For background work there is no token, so see decision 6.

### 3. Known accounts are recorded on `GET /api/account`

The site calls this route at startup, so it upserts `KnownAccount` (`ownerId` = `sub`, name, email, role,
`firstSeenAt`, `lastSeenAt`). To spare writes, it only updates `lastSeenAt` when the last update is older than an hour.

- `KnownAccount` gets `ownerId` like every other owned model, so it lands in `OWNED_COLLECTIONS` and is deleted
  along with everything else when the account is deleted. The same goes for `CapabilityGrant` and
  `CapabilityRequest`.
- `grantedBy` and `resolvedBy` store the operator's `sub` and name at the time. If the operator account is deleted,
  their name remains as plain text in other people's grants. That's deliberate, as a history entry.

### 4. Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /api/account` | signed in | as before, plus `capabilities[]` and `aiUsage { limit, used, waiting, resetsAt }` |
| `POST /api/account/requests` | signed in, not operator | request a capability (`capability`, `note`) |
| `GET /api/account/requests` | signed in | own requests |
| `GET /api/admin/accounts` | operator | known accounts with grants and open requests |
| `PUT /api/admin/accounts/:ownerId/grants/:capability` | operator | grant (idempotent) |
| `DELETE /api/admin/accounts/:ownerId/grants/:capability` | operator | revoke |
| `POST /api/admin/requests/:id/approve` / `decline` | operator | resolve a request |

The account routes sit before the `requireOperator` mount, and `/api/admin` sits behind it. Capability names are
checked against a constant list in `shared` (`GrantableCapability`), which the site uses too.

### 5. AI counter: atomic reservation in Mongo

The model is `AiUsage { ownerId, day: "YYYY-MM-DD" (Berlin), count }` with a unique index on `(ownerId, day)`. Before
each agent call, the processor reserves a slot:

```
findOneAndUpdate({ ownerId, day, count: { $lt: limit } }, { $inc: { count: 1 } }, { upsert: true })
  -> duplicate key error  = limit reached (the record exists, but count >= limit)
  -> otherwise            = reserved
```

- Why: exact even when several documents are processed at the same time, and it survives restarts. A failed agent
  call still counts (spec), so nothing gets refunded.
- `day` comes from `Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" })`. Old records get a TTL index
  (e.g. 40 days).
- Operators skip the reservation entirely.
- The limits (`aiDailyLimit` = 20, `aiRaisedDailyLimit` = 200) are new fields in the settings, with these defaults.
- Alternative: persist the `RateLimiter`. Rejected: its sliding window doesn't match "per calendar day", and an
  in-memory counter breaks on restart.

### 6. Operator status for background work

Background work (folder watch, waiting worker, and later scans) has no token. It uses the role from `KnownAccount`
as the last seen operator status.

- Why: the only place avvado knows a role without a request.
- Consequence: if an operator is demoted in yappio-auth, avvado only learns this at their next sign-in. That's
  acceptable, because operator sources already exist today without this check. It's recorded under Risks.

### 7. Waiting documents: split processing into two steps

`DocumentIngestionProcessor` gets two stages:

1. **Extraction** as before.
2. **Analysis**: reserve a slot (decision 5) and then call the agent. Without a slot, the document gets the new
   status `waiting_ai`, and the `DocumentAnalysis` record gets `status: "waiting"` and keeps `fullText`,
   regardless of `saveFullOcrText`.

A `WaitingAnalysisWorker` picks up waiting documents per account, oldest first, while slots are free. It runs at
startup, every 10 minutes, and right after a grant or limit change, through the same serial queue as uploads.
After the analysis, `fullText` is removed again if the profile doesn't keep it.

- `failInterrupted()` ignores `waiting_ai`, so waiting documents survive a restart (spec).
- If a document is deleted while waiting, the worker finds no record and skips it. No slot was reserved for it.
- Every 10 minutes instead of exactly at midnight: simpler, and at most 10 minutes late.
- Alternative: run extraction again when the document's turn comes. Rejected, because with `real-ocr` that would mean
  doing the expensive OCR twice.

### 8. SMB checkpoint in `smbPath.service.ts`

`runSmbClientCommand` gets a required parameter `actor: { ownerId, isOperator }` and checks two things before
calling `smbclient`:

1. If the actor is not an operator, the host must be on `smbAllowedHosts` (settings, a list of host names or IPs,
   lowercase, exact match). Otherwise it fails with a clear error, and with a separate message when the list is
   empty.
2. If the actor is not an operator, only the source's own credentials are used. The fallback to the settings'
   credentials only applies to operators.

- Why a required parameter: TypeScript forces every caller (`checkSmbPath`, `listSmbPdfFiles`, folder watch, setup)
  to state on whose behalf it connects, so nobody can forget the check.
- Validating list entries: no `/`, `\`, `:`, `*`, or whitespace; host name or IP literal only.
- Alternative: a separate SMB proxy service, or network rules in Docker. Rejected as more than needed right now.
  Network rules could come on top later.

### 9. Encryption: AES-256-GCM with a key from the environment

- `AVVADO_SECRET_KEY` (32 bytes, base64) in `server/.env`. `platform/secrets.ts` provides `seal(text)` and
  `open(sealed)`.
- Stored format: `enc:v1:<iv>:<tag>:<ciphertext>` (base64 parts). The prefix lets the migration tell plaintext apart
  and leaves room for a later `v2`.
- Without a key: storing a new password fails (spec), and the migration logs a warning and changes nothing.
- On start, a migration seals all `DocumentSource.smbPassword` and `AppSetting.smbPassword` values without the prefix.
  It's idempotent.
- `AVVADO_SMB_PASSWORD` from the environment stays a default for operators and is never stored.
- Alternative: Mongo's client-side field-level encryption. Rejected: it needs extra infrastructure (a key vault) for
  two fields.

### 10. Passwords out of responses and logs

- Mapping to API objects drops `smbPassword` and sets `hasSmbPassword: boolean` instead, for sources
  (`documentSource.service.ts`), settings (`settings.service.ts`) and setup/onboarding responses.
- Saving: field missing means keep it, `""` means remove it, any other value means seal and store it.
- `smbclient` errors (stderr/stdout) pass through `redactSecret(message, password)` before they are logged or
  returned. The command line was already kept out of messages, but `smbclient` can echo parts of its input.

### 11. Site

- `AccountInfo` in `shared` gets `capabilities` and `aiUsage`. `isOperator` stays.
- New operator page "Accounts": list with grants as switches, open requests with approve/decline.
- For everyone: an "Access" section (in the user menu or on the dashboard) with their own capabilities, a request
  button and the AI usage ("12 of 20 today, 3 waiting, continues tomorrow").
- Document list and details: status badge for `waiting_ai` (de and en).
- Settings: the SMB allowlist and the two AI limits. The password field shows "set" instead of the value.

## Risks / Trade-offs

- [A demoted operator stays an operator for background work until their next sign-in] → Note it in the
  documentation. Revocation is done in yappio-auth plus an avvado visit. If needed later, compare against the
  token's role on every request.
- [An allowlisted host name resolves to another address (DNS)] → Operators only add names they control. IP literals
  are possible as an alternative. No DNS pinning in this change.
- [The encryption key is lost] → Stored SMB passwords become unreadable. They have to be re-entered, and documents are
  not affected. Point out in the README that the key must be backed up.
- [The key sits next to the database (same host)] → Protects against database dumps and backups, not against full
  server access. Accepted.
- [The worker runs every 10 minutes] → Waiting documents start up to 10 minutes after midnight or after a grant.
  Grants and limit changes trigger it right away.
- [`fullText` is stored temporarily for waiting documents, even with `saveFullOcrText: false`] → Removed right after
  the analysis. Deleted along with the account.
- [Many waiting documents keep the serial queue busy] → Per account, at most its limit runs per day, and the queue
  processes one item after the other. Uploads may wait behind it. Acceptable at the current size.

## Migration Plan

1. Generate `AVVADO_SECRET_KEY` (`openssl rand -base64 32`), put it in `server/.env` and the example env file, and
   back it up.
2. Deploy. On start: create indexes, seal plaintext SMB passwords, and the settings get the defaults `aiDailyLimit`
   20, `aiRaisedDailyLimit` 200 and an empty `smbAllowedHosts`.
3. Existing operator sources keep working (operators are exempt from the allowlist and may use the shared
   credentials).
4. Operators fill the allowlist before granting `smb.sources`.

Rollback: the old version can't read sealed passwords. Before rolling back, operators re-enter SMB passwords, or
the state from before the deploy is restored from a database backup. Documents with `waiting_ai` show up as an
unknown status in the old version, and get processed again once the new version is back.

## Open Questions

- Where exactly the "Access" section for users goes (user menu or dashboard) can be decided during implementation.
- Whether operators should be notified about new requests (badge in the navigation) is optional and doesn't change
  the specs.
