# Proposal

## Why

People keep their paper documents as scans on a NAS, often years' worth. Today the only way in is to upload one PDF
at a time, or an operator-only folder watch that moves files and processes everything right away. Granted users need
to point avvado at their own SMB folders, see what is there, and choose what gets analyzed, without avvado touching
the share or spending AI calls on files nobody asked about.

## What Changes

- Add an SMB path wizard for accounts with the `smb.sources` grant (see `access-grants`): key and label, SMB path and
  credentials with a connection test, multiple tags, file types (from the supported types, see `real-ocr`), a category
  (see `categories-and-actions`), recursive scan on or off, and a schedule.
- A scan only discovers files. It lists the matching files and records each one as a discovered item. Nothing is
  copied, moved, renamed, extracted or analyzed, and the share is only read.
- Schedule per path: manual ("Scan now") plus off, hourly, daily or weekly, with daily as the default. A counter shows
  new finds.
- Add a discovery inbox ("Waiting for metadata"). Each item shows filename, size, relative path and modified date
  right away. The real creation date is fetched afterwards, only for items that are shown or selected, because it
  needs one extra SMB call per file.
- The user confirms or changes category and tags per item, or for several items at once (pre-filled from the path),
  then releases the items for processing or ignores them. Ignored items are not offered again. Items whose file
  disappears are marked missing.
- Discovered items don't count against the archive limit. Released items become documents and count from then on.
- When an item is released, the file is fetched and hashed. A file whose content is already in the account's archive
  is not added again.
- Released items go through the processing queue: text extraction, then AI analysis within the account's daily limit
  (see `access-grants`).
- Review: if the agent suggests a different category than the one the user gave, the review shows both, and the user
  accepts or keeps. Documents with confidence below the threshold always need a review.
- The existing operator folder watch for local paths stays as it is.

## Capabilities

### New Capabilities

- `smb-sources`: SMB paths owned by an account: the wizard, fields, connection test, file-type and category settings,
  and the grant required.
- `source-scanning`: how and when a source is scanned (manual and scheduled, recursive, file-type filter, read-only),
  and how a file is recognized again on later scans.
- `discovery-inbox`: discovered items, their details (including the lazily loaded creation date), statuses
  (discovered, ignored, released, missing), bulk metadata, release, duplicate check by content, and the archive limit.
- `document-review`: when a processed document needs review (confidence threshold, category suggestion) and how the
  user resolves a category suggestion.

### Modified Capabilities

None. There are no specs yet.

## Impact

- Depends on `access-grants` (grant, allowlist, encrypted credentials, AI limit), `real-ocr` (supported file types) and
  `categories-and-actions` (per-account categories, category suggestion).
- `server/app/services/smbPath.service.ts`: `listSmbPdfFiles` only lists `*.pdf` at the top level and drops dates. It
  needs file-type filters, recursion, modified dates, a per-file `allinfo` lookup for the creation date, and a file
  download for release.
- `DocumentSource` model, routes and services: per-account SMB sources behind the grant, with new fields (file types,
  category id, recursive, schedule).
- New owned model for discovered items, registered in `server/app/platform/owned.ts`. A scheduler for periodic scans.
- `FolderWatchService` keeps the 5-second polling for operator sources only.
- `server/app/features/documents/document.routes.ts`: the archive limit (100) and the daily upload limit have to
  account for released items.
- Site: SMB wizard, discovery inbox page with bulk actions, review view with category suggestion.
- Load on users' NAS devices: scans list directories on a schedule, and recursive scans of large shares take time.
