# Design

## Context

See proposal.md for why. Today:

- `server/app/models/documentCategory.model.ts` is a global collection with Mayan fields, seeded from
  `server/app/config/categories.config.ts` (two folder entries). Only `GET /api/categories` uses it; nothing links a
  document to a category. `server/app/collections/documentCategory.collection.ts` is an unused in-memory copy.
- `AgentDocumentAnalysisProvider` sends one fixed instruction and JSON schema (title, summary, language,
  documentType, tags, todos). `DocumentIngestionProcessor.finish()` writes the result to `DocumentAnalysis`,
  `DocumentTodo` (`source: "ai"`) and `Document` (title, tags, documentType).
- `Document.metadata` (`Record<string, MetadataValue>`) exists and is unused by the AI. `DocumentTodo` is untyped.
- The main site's document page is read-only; documents have no update route. To-dos have `PATCH /:id` for status only.
- One analysis reserves one slot of the account's daily limit (`aiUsageService.reserve`); without a slot the document
  parks as `waiting_ai` and the waiting worker finishes it.

## Goals / Non-Goals

**Goals:**
- One analysis per document stays one slot of the daily limit, also when the agent has to choose the category first.
- The agent's answer format stays strict JSON that small local models can follow.
- Upgrading needs no manual data migration.

**Non-Goals:**
- Assigning categories to SMB paths and the discovery review (`smb-auto-scan`).
- Creating actions by hand in the site; the data model allows it, the form comes later.
- Reminders or notifications for due actions.
- Translating category labels per locale beyond the defaults' German and English labels.

## Decisions

### 1. A new owned `Category` collection replaces `DocumentCategory`

Fields: `ownerId`, `key` (unique per owner), `label`, `description`, `enabled`, `defaultKey` (set for seeded
defaults), `fields: CategoryField[]`, `actionTypes: ActionType[]`, timestamps. `CategoryField` is
`{ key, label, type: "text" | "number" | "amount" | "date" | "boolean", required }`.

The model is registered in `OWNED_COLLECTIONS`, so account deletion and the owned-collections test cover it. On
start, a one-off cleanup deletes category records without `ownerId` (the Mayan entries); the old model, config and
in-memory collection are deleted.

*Alternative:* migrate the two Mayan entries into each account. Rejected: they are folder mappings for one operator,
not categories anyone chose.

### 2. Defaults live in code and are seeded lazily, once per account

`server/app/config/defaultCategories.ts` holds the 13 defaults with German and English labels, description, fields
and action types. The first category read for an account (list, upload, analysis) seeds them in one `insertMany`,
guarded by a unique index on `(ownerId, key)` so two parallel first requests cannot seed twice. Disabled or edited
defaults are never re-seeded; a later release adding a default adds only that key.

| Default | Fields (type) | Expected actions |
|---|---|---|
| Employment | employer, period, grossPay (amount), netPay (amount) | deadline, reply_submit |
| Self-employment | client, invoiceNumber, amount (amount), period | payment, deadline |
| Banking & Finance | institution, product, period, amount (amount) | payment, deadline |
| Taxes | taxOffice, taxNumber, taxYear (number, required), assessedAmount (amount), objectionDeadline (date) | payment, deadline, reply_submit |
| Insurance | insurer, policyNumber (required), insuranceType, premium (amount), renewalDate (date), cancellationDeadline (date) | payment, cancellation_window, renewal_expiry, reimbursement |
| Health | provider, treatmentDate (date), invoiceAmount (amount) | payment, appointment, reimbursement |
| Vehicle | licensePlate, vehicle, mileage (number), inspectionDue (date) | appointment, payment, renewal_expiry |
| Housing | landlordOrSupplier, address, period, amount (amount) | payment, deadline, cancellation_window |
| Contracts & Subscriptions | provider, contractNumber, startDate (date), endDate (date), monthlyAmount (amount), noticePeriod | payment, cancellation_window, renewal_expiry |
| Government & Legal | authority, fileNumber, deadline (date) | deadline, reply_submit, appointment, payment |
| Family & Education | institution, period | appointment, deadline, payment |
| Purchases & Warranty | seller, product, purchaseDate (date), price (amount), warrantyUntil (date) | renewal_expiry, reimbursement |
| Other / Unsorted | none | all types |

Field types are text unless named. The table is the starting point; labels and descriptions are tuned in the tasks.

### 3. Documents reference a category by id

`Document` gains `categoryId`, `categorySource: "person" | "source" | "agent"`, `suggestedCategoryId?`,
`documentDate?`, `person?`, `taxRelevant` (default false) and `editedFields: string[]` (keys a person changed since the
last analysis). Category field values go into the existing `metadata`, keyed by field key; amounts are stored as
`{ value, currency }` objects, so `MetadataValue` widens to allow that shape. `documentType` and `cabinet` stay for
older records and are no longer written by the AI; the site shows the category instead.

Deleting a category moves its documents to Other / Unsorted (`categorySource: "person"`) in the same request.

### 4. The agent answers every field as a string; the server parses by type

The answer schema is built per call from the category: `fields` is an object with one string property per field key,
all required, `""` when unknown. `actions` is an array of objects with `type` (enum of the category's expected types
plus the rest), and a flat set of string properties (`title`, `description`, `priority`, `amount`, `currency`,
`iban`, `reference`, `dueDate`, `dateTime`, `place`, `withWhom`, `lastCancelDate`, `contractEnd`, `expiryDate`,
`recipient`, `submitTo`, `recurrence`), all required, `""` when not applicable. Also `title`, `summary`, `language`,
`tags`, `documentDate`, `person`, `taxRelevant` (boolean) and `suggestedCategory` (enum of enabled keys plus `""`).

A shared parser (`server/app/features/ai/parseFieldValue.ts`) turns strings into typed values: ISO dates, decimal
numbers (accepting `,` as decimal separator), amounts with ISO 4217 currency (default EUR when the text names €),
booleans. Failures become warnings, never errors.

*Alternative:* one `anyOf` branch per action type with typed properties. Rejected: strict JSON-schema support for
`anyOf` and numbers varies between the models behind Yappai Host agents, and a flat all-strings object is what the
current provider already proves to work.

### 5. Choosing a category first is a second call within the same slot

When the document has no category, the processor first asks the agent a short classification question (category keys
with descriptions, document text; answer `{ category: enum }`), then runs the extraction with that category. Both
calls happen after one `reserve()`, so the daily limit counts one analysis. If classification fails, the document gets
Other / Unsorted and extraction still runs.

*Alternative:* one call whose schema contains every category's fields. Rejected: with 13 categories and up to 20
fields each the schema gets large and slow, and small models mix up fields across categories.

### 6. Suggestions, accept and re-analysis reuse the ingestion queue

`suggestedCategory` different from a person- or source-given category is stored as `suggestedCategoryId`; equal or
empty clears it. For `categorySource: "agent"`, the classification result is the category and no suggestion is stored.

Accepting a suggestion and changing the category both call `documentService.reanalyze(ownerId, id)` from
`admin-document-actions`, which
enqueues `processor.process(document, source)` again. That re-extracts the text from the stored upload or the source
path (the full text is only kept on the analysis when the profile says so) and reserves a slot as usual, so the
daily limit and the waiting worker apply unchanged. `admin-document-actions` uses the same entry point for its
"Run again" button.

### 7. API

- `GET/POST /api/categories`, `PATCH/DELETE /api/categories/:id`: owner-scoped, validated with zod (field types,
  duplicate keys, 20 fields, 50 categories, Other / Unsorted protected, keys immutable).
- `PATCH /api/documents/:id`: title, tags, `categoryId`, `documentDate`, `person`, `taxRelevant`, `metadata` (values
  validated against the category's field types). Changing `categoryId` triggers re-analysis.
- `POST /api/documents/:id/suggestion` with `{ accept: boolean }`.
- `POST /api/documents` (upload) takes an optional `categoryId` query parameter.
- `DocumentTodo` gains `type?: ActionType`, `fields?: Record<string, MetadataValue>` and `mainDate?` (computed on
  write). Lists sort by `mainDate`, then `dueDate`.

### 8. Site

Main site: a Categories page (list, enable/disable, create, edit fields and action types) under the existing nav; the
upload button gets a category picker defaulting to "Let avvado choose"; the document page shows category (with who
chose it), suggestion card, document date, person, tax flag and an editable details form generated from the category's
fields; action cards per type on the document and to-do pages. Admin site: the source form gets a category select
next to the existing type, cabinet and tag fields.

## Risks / Trade-offs

- [Longer prompts and two calls for uncategorized uploads make analysis slower, and a slow agent already timed out
  once at 5 minutes] → classification sends only the first 4,000 characters; extraction keeps the existing timeout;
  the timeout reason stays visible on the job.
- [Models answer dates and amounts in German formats] → the parser accepts `13.12.2017` and `69,00 €` and normalizes
  them, and the instructions ask for ISO formats.
- [Re-analysis re-extracts text and uses a slot] → the site says so next to Accept and category change; with the
  limit reached the document waits instead of failing.
- [Agent invents an IBAN from the recipient's direct-debit mandate] → instructions say payee only; IBANs are checked
  with the mod-97 checksum and dropped with a warning when invalid.
- [Older documents have no category] → they show "No category" with a picker; choosing one reads them again.

## Migration Plan

1. Deploy: on start the server removes global category records without `ownerId` and creates the `(ownerId, key)`
   index. Existing documents and to-dos stay as they are (no category, untyped).
2. Accounts get their defaults on first use.
3. Rollback: the previous image ignores the new fields; categories created in between stay unused in the collection.
