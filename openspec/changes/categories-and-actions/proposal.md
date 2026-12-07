# Proposal

## Why

Today the agent returns the same fixed fields for every document (title, summary, type, tags, untyped todos). An
insurance policy, a tax assessment and a doctor's bill need different information, though. For example, the policy
number and the cancellation deadline, or the tax year and the objection deadline. The existing `DocumentCategory` is a
global, Mayan-era folder mapping (`scanInboxPath`, `importPath`) without an `ownerId`, and doesn't fit avvado's
per-account archives. Todos are free text, so a payment can't carry an amount or IBAN, and nothing tells a deadline
apart from an appointment. SMB auto-scan (`smb-auto-scan`) assigns categories to paths, so it builds on this change.

## What Changes

- **BREAKING**: replace the global `DocumentCategory` with per-account categories. Each account starts with a set of
  default categories it can then edit, disable or extend. The Mayan fields (`folderName`, `scanInboxPath`,
  `importPath`, `cabinet`) go away.
- Default categories: Employment, Self-employment, Banking & Finance, Taxes, Insurance, Health, Vehicle, Housing,
  Contracts & Subscriptions, Government & Legal, Family & Education, Purchases & Warranty, Other / Unsorted. Each
  comes with a short description so the agent can tell neighbors apart (for example: policies and premiums go to
  Insurance; treatments, bills and prescriptions go to Health).
- A category defines its metadata fields (name, label, type: text, number, amount, date, boolean; required or not) and
  the action types it expects.
- Add a category wizard: pick from the defaults or create your own, edit fields and expected action types.
- The agent receives the category's fields as part of its answer schema and extracts them. It always also extracts
  the document date (the date written on the document) and the person the document is about, where named.
- The agent may suggest a different category than the given one. The suggestion is kept apart from the given
  category and is never applied on its own (accept or keep happens in the review, see `smb-auto-scan`).
- Typed actions replace free-text AI todos: `payment` (amount, currency, IBAN, reference, due date), `appointment`
  (date and time, place, with whom), `deadline`, `cancellation_window`, `renewal_expiry`, `reply_submit`,
  `reimbursement`, `sign_review`. Each type has its own structured fields. `tax_relevant` is a flag on the document,
  not a todo.
- Manual todos stay possible. Existing AI todos are kept and shown as untyped.

## Capabilities

### New Capabilities

- `document-categories`: per-account categories, the defaults, their metadata field definitions and expected action
  types, and the category wizard.
- `document-actions`: the action types, their structured fields, how they are created from an analysis, and the
  tax-relevant flag.
- `document-analysis`: what the agent is asked and must answer: category-specific metadata, document date, person,
  category suggestion and typed actions, and the rule that the document is data, never instructions.

### Modified Capabilities

None. There are no specs yet.

## Impact

- `server/app/models/documentCategory.model.ts`, `server/app/config/categories.config.ts`,
  `server/app/features/categories/*`: rebuilt per account. The model is registered in
  `server/app/platform/owned.ts`. Existing global categories are migrated or dropped.
- `server/app/features/ai/AgentDocumentAnalysisProvider.ts`: the answer schema is built per category instead of fixed.
  Prompts get longer.
- `DocumentAnalysis`, `DocumentTodo` and `Document` types in `shared`: category id, suggested category, document date,
  person, typed action fields, tax flag. `Document.metadata` holds the category fields.
- `DocumentIngestionProcessor`: creates typed actions.
- Site: category wizard, metadata shown and editable per category, todo cards per action type.
- Onboarding steps that refer to categories or cabinets.
