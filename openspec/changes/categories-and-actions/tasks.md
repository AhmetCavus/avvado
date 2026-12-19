# Tasks

## 1. Shared types

- [ ] 1.1 In `shared`, replace `DocumentCategory` with `Category`, `CategoryField`, `CategoryFieldType` and `ActionType`, and the category request/response contracts; verify `npm run typecheck` names every old use
- [ ] 1.2 Extend `Document` (categoryId, categorySource, suggestedCategoryId, documentDate, person, taxRelevant, editedFields), widen `MetadataValue` to allow `{ value, currency }`, and extend `DocumentTodo` (type, fields, mainDate); verify `npm run build -w shared` and `npm run typecheck` pass

## 2. Categories on the server

- [ ] 2.1 Add the owned `Category` model with a unique `(ownerId, key)` index, register it in `OWNED_COLLECTIONS`, and verify the owned-collections test passes with it
- [ ] 2.2 Write `server/app/config/defaultCategories.ts` with the 13 defaults from design.md §2 (German and English labels, descriptions, fields, action types); verify a unit test checks 13 entries, unique keys, non-empty descriptions and Insurance's action types
- [ ] 2.3 Implement lazy, once-only seeding per account and verify tests: first list seeds 13, a second list and parallel first lists seed nothing more, a disabled default is not re-seeded
- [ ] 2.4 Implement `GET/POST /api/categories` and `PATCH/DELETE /api/categories/:id` with zod validation; verify tests for unknown field type, duplicate keys, 21 fields, 51st category, immutable keys, unknown action type, another account's id (404) and Other / Unsorted protected (400)
- [ ] 2.5 Make deleting a category move its documents to Other / Unsorted in the same request; verify a test with two documents
- [ ] 2.6 Remove category records without `ownerId` on start, and delete `documentCategory.model.ts`, `categories.config.ts` and `collections/documentCategory.collection.ts`; verify a test that seeds an old record, runs the start-up cleanup and finds it gone

## 3. Analysis

- [ ] 3.1 Add `parseFieldValue` for text, number, amount (with currency), date and boolean, accepting German formats; verify unit tests for `13.12.2017`, `69,00 €`, `1.234,56 EUR`, `next spring` (warning) and an invalid IBAN checksum (warning)
- [ ] 3.2 Build the answer schema and instructions per category in `AgentDocumentAnalysisProvider` (design.md §4), including document date, person, tax flag, suggested category and typed actions with the payee-only IBAN rule; verify tests that the schema lists every field of Insurance and that `parseAnswer` maps a recorded answer to typed values
- [ ] 3.3 Add the classification call for documents without a category within the same reserved slot, falling back to Other / Unsorted; verify tests that an uncategorized document gets the chosen category, a failed classification gets Other / Unsorted, and daily usage grows by one
- [ ] 3.4 Update `DocumentIngestionProcessor.finish()` to store fields in `metadata`, document date, person, tax flag, suggestion (only for person- or source-given categories, dropping unknown keys with a warning), typed AI actions with `mainDate`, and `needs_review` when a required field is empty; verify tests for each scenario in `specs/document-analysis` and `specs/document-actions`
- [ ] 3.5 Make re-analysis replace AI actions only, keep manual ones and clear `editedFields`; verify a test

## 4. Document API

- [ ] 4.1 Add `PATCH /api/documents/:id` (title, tags, categoryId, documentDate, person, taxRelevant, metadata) validated against the category's field types, recording `editedFields`; verify tests for a valid edit, an invalid date (400) and another account's document (404)
- [ ] 4.2 Call `documentService.reanalyze()` (from `admin-document-actions`) when the category changes; verify a test that changing the category re-runs analysis and, with the limit reached, leaves the document `waiting_ai`
- [ ] 4.3 Add `POST /api/documents/:id/suggestion` with accept/keep; verify tests that accept moves the category and re-analyzes, and keep only clears the suggestion
- [ ] 4.4 Accept an optional `categoryId` on upload (own, enabled categories only); verify tests for a valid id, a disabled category (400) and none (agent chooses)
- [ ] 4.5 Sort to-do lists by `mainDate`, then `dueDate`, with undated last; verify a test

## 5. Main site

- [ ] 5.1 Add the Categories page with list, enable/disable, create and edit (fields and action types), in English and German locales; verify by creating "Pets" with one field in the running dev site and seeing it offered on upload
- [ ] 5.2 Add the category picker to the upload button, defaulting to "Let avvado choose"; verify an upload with and without a category in the dev site
- [ ] 5.3 Show and edit category, who chose it, document date, person, tax flag and the category's fields on the document page, marking missing required fields; verify by editing a field, reloading and seeing the new value
- [ ] 5.4 Add the suggestion card with Accept and Keep and the note that Accept reads the document again; verify both buttons in the dev site against a document with a suggestion
- [ ] 5.5 Show action cards per type on the document and to-do pages, with untyped to-dos unchanged; verify with the eprimo contract that a monthly payment and a cancellation window appear
- [ ] 5.6 Show the category instead of `documentType` in document lists and cards; verify the list in the dev site

## 6. Admin site

- [ ] 6.1 Add a category select to the source form and pass it to processing as the source-given category; verify a source with Insurance produces documents in Insurance with `categorySource: "source"`

## 7. Docs and integration

- [ ] 7.1 Update the README's AI section (categories, fields, actions, daily-limit counting) and the suggested agent instruction; verify `npm test` and `npm run typecheck` pass
- [ ] 7.2 Deploy to the dev stack, upload `eprimo_nachricht_4175433.pdf` without a category and verify it lands in Contracts & Subscriptions with provider, startDate, endDate and monthlyAmount filled and a payment plus a cancellation_window action

## Workflow follow-up

- `smb-auto-scan` builds on the categories and the suggestion review defined here.
- Archive the change with `/opsx:archive` after review.
