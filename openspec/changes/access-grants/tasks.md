# Tasks

## 1. Shared contracts

- [ ] 1.1 Add `GrantableCapability` (`smb.sources`, `ai.raised`) with an `isGrantableCapability` check to `shared/src/constants/permissions.ts` and verify `npm run typecheck -w shared` passes
- [ ] 1.2 Extend `AccountInfo` with `capabilities` and `aiUsage { limit, used, waiting, resetsAt }`, add contracts for known accounts, grants and requests, and verify the shared build succeeds
- [ ] 1.3 Add the document status `waiting_ai` with labels, and on sources and settings replace `smbPassword` in API types with `hasSmbPassword` (password only as an optional input field); verify `npm run typecheck` shows every place that still reads the password

## 2. Encrypting SMB passwords

- [ ] 2.1 Implement `platform/secrets.ts` (`seal`/`open`, AES-256-GCM, format `enc:v1:…`, key from `AVVADO_SECRET_KEY`) and verify with tests in `tests/secrets.test.ts`: round trip, tampered ciphertext fails, missing key prevents `seal`
- [ ] 2.2 Seal passwords when saving sources and settings (missing field keeps, `""` removes, without a key → clear error, nothing saved) and verify with service tests
- [ ] 2.3 Open passwords only right before an SMB call and drop them from every response mapping (sources, settings, setup); verify with tests that no response contains `smbPassword`
- [ ] 2.4 Startup migration seals plaintext passwords in `DocumentSource` and `AppSetting`, idempotent, warning without a key; verify with a test (plaintext → `enc:v1:`, second run changes nothing)
- [ ] 2.5 Add `AVVADO_SECRET_KEY` to the example env file and the README (generation, back it up, consequence if lost) and verify the README steps run as written

## 3. SMB checkpoint and allowlist

- [ ] 3.1 Add `smbAllowedHosts` to the settings (model, validation: no path, port, wildcard or whitespace; stored in lowercase) and verify with tests for valid and invalid entries
- [ ] 3.2 Make `actor { ownerId, isOperator }` a required parameter of `runSmbClientCommand` and pass it from every caller (`checkSmbPath`, `listSmbPdfFiles`, folder watch, setup, document sources); verify `npm run typecheck` passes
- [ ] 3.3 Check the host against the allowlist for non-operators (separate message for an empty list) and verify in `tests/smb.test.ts` that no `smbclient` call happens for disallowed hosts, while allowed hosts and operators get through
- [ ] 3.4 Fall back to the shared credentials only for operators, and verify with a test that a non-operator source without its own credentials reports "credentials missing"
- [ ] 3.5 Run `smbclient` error messages through `redactSecret` before logging and responding, and verify with a test that a password in stderr appears in neither

## 4. Known accounts and grants

- [ ] 4.1 Add the models `KnownAccount`, `CapabilityGrant` (unique `ownerId`+`capability`) and `CapabilityRequest`, register them in `platform/owned.ts`, and verify `tests/ownership.test.ts` passes
- [ ] 4.2 Upsert `KnownAccount` on `GET /api/account` (`lastSeenAt` at most hourly) and return `capabilities` (operators: all); verify with route tests for a new account, an account with a grant, and an operator
- [ ] 4.3 Implement `requireCapability` and `holdsCapability` in `platform/access.ts` (operator by token role, or by `KnownAccount` role for background work, otherwise a grant lookup without cache) and verify with tests that revocation applies on the very next request
- [ ] 4.4 Add the request routes for accounts (`POST`/`GET /api/account/requests`, max. 500 characters, at most one open request per capability, refused for operators) and verify with route tests
- [ ] 4.5 Add the admin routes behind `requireOperator` (list accounts, grant/revoke idempotently, approve/decline requests, `grantedBy` and time recorded; unknown account → 404; unknown capability → 400) and verify with route tests, including "a non-operator gets 403"
- [ ] 4.6 Verify with a test that `deleteOwnedRecords` removes `KnownAccount`, grants and requests

## 5. AI daily limit and waiting documents

- [ ] 5.1 Add the model `AiUsage` (unique `ownerId`+`day`, TTL), a `berlinDay()` helper and `reserveAnalysis(ownerId)` with an atomic `$lt` + upsert; verify with tests for the limit, concurrent reservations (exactly the limit succeeds) and the day boundary at midnight Berlin time (including daylight saving changes)
- [ ] 5.2 Add `aiDailyLimit` (20) and `aiRaisedDailyLimit` (200) to the settings, pick the limit from `ai.raised`, let operators skip it; verify with tests
- [ ] 5.3 Split `DocumentIngestionProcessor` into extraction and analysis: without a slot, set `waiting_ai`, store the analysis as `waiting` with `fullText`; AI off or no text does not count; verify with processor tests (failure counts, AI off does not count)
- [ ] 5.4 Leave `waiting_ai` alone in `failInterrupted()` and verify with a test that waiting documents are unchanged after the startup routine
- [ ] 5.5 Implement `WaitingAnalysisWorker` (oldest first per account, within the remaining slots, through the serial queue, at startup, every 10 minutes and after grant/limit changes; remove `fullText` afterwards unless the profile keeps it; skip deleted documents); verify with tests for "30 waiting, limit 20" and "deleted while waiting"
- [ ] 5.6 Return `aiUsage` (limit, used, waiting, next midnight Berlin time) in `GET /api/account` and verify with a route test

## 6. Site

- [ ] 6.1 Load the account with `capabilities` and `aiUsage` in `SessionContext`; verify `npm run typecheck -w app` passes
- [ ] 6.2 Build an "Accounts" page for operators (list, grant switches, approve/decline open requests, navigation entry next to the other operator items); verify in the running site with an operator and a regular account
- [ ] 6.3 Build an "Access" section for everyone (own capabilities, request with a note, AI usage with waiting count and reset time); verify in the running site that the request appears for the operator
- [ ] 6.4 Add the `waiting_ai` status badge to the document list and details, with de/en texts, and verify in the site with a document over the limit
- [ ] 6.5 Add the SMB allowlist and both AI limits to the settings page, show the password field as "set"; verify that saving without retyping keeps the password

## 7. Integration

- [ ] 7.1 Run `npm test` and `npm run typecheck` in full and verify both pass
- [ ] 7.2 End-to-end in the dev environment: a regular account requests `ai.raised`, an operator approves, the account reaches the old limit and keeps going, a revoke applies immediately; check the document status and `aiUsage` along the way
- [ ] 7.3 Before the deploy: verify the migration plan from `design.md` against a copy of the production database (sealing, operator sources still connect)

## Workflow follow-up

- Archive the change once implemented and reviewed (`/opsx:archive`).
- Afterwards, `smb-auto-scan` builds on `requireCapability("smb.sources")` and the SMB checkpoint.
