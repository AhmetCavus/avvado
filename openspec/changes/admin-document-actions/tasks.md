# Tasks

## 1. Run again on the server

- [ ] 1.1 Let `DocumentIngestionProcessor.process()` continue an existing job via an optional `jobId`; verify a test that a run with `jobId` updates that job and creates no second one
- [ ] 1.2 Add `documentService.reanalyze(ownerId, documentId, { jobId })` and `processingService.runAgain(ownerId, id)` with the atomic reset and the 404/409 rules from design.md §1, and `POST /api/processing-jobs/:id/run-again`; verify tests for success, another account's job (404), a second press while pending (409), a deleted document (409) and a missing source file (409 with "The file is no longer available.")
- [ ] 1.3 Verify with a test that running again replaces AI to-dos, keeps manual to-dos, and leaves the document `waiting_ai` when the daily limit is used up

## 2. Job details and lists

- [ ] 2.1 Add `documentExists` to `ProcessingJobDetailResponse` and to listed jobs in `shared` and the processing service; verify tests for an existing and a deleted document

## 3. Admin site

- [ ] 3.1 Add `ConfirmDialog` (consequence list, Cancel focused, busy state, error inside); verify in the dev admin site that Enter on an open dialog cancels
- [ ] 3.2 On the queue: rename job removal to "Remove from queue" with confirmation, add "Delete document" with the deletion dialog (hidden when the document is gone), and confirm "Clear completed" with the count; verify each in the dev admin site, including that after "Remove from queue" the document is still on the main site
- [ ] 3.3 On the review page: add "Run again" (disabled with a reason when the document is gone, error shown on 409) and "Delete document", and poll while the job is pending or running; verify by running the eprimo document again and watching the result update without a reload
- [ ] 3.4 Run `npm run check:sites` and verify the main site bundle still contains no operator markers

## 4. Main site

- [ ] 4.1 Make the API client throw an `ApiError` carrying `status`; verify `npm run typecheck` passes for `app`
- [ ] 4.2 Reload `useLoaded()` data on `visibilitychange` to visible; verify in the dev site that a document deleted on the admin site disappears from the list after switching tabs
- [ ] 4.3 Show "This document no longer exists" with a link to the documents list on a 404 document page, in English and German; verify by opening a deleted document's URL

## 5. Docs and integration

- [ ] 5.1 Describe run again and deletion (what is removed, source files untouched) in the README; verify `npm test` and `npm run typecheck` pass
- [ ] 5.2 Deploy to the dev stack and verify end to end: run again on a job, delete a document from the admin site with the PWA open in the background, and see it gone after returning to the PWA

## Workflow follow-up

- `categories-and-actions` task 4.2 reuses `documentService.reanalyze` for re-analysis; implement this change first.
- Archive the change with `/opsx:archive` after review.
