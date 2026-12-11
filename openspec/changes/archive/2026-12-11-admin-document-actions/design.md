# Design

## Context

See proposal.md for why. Today:

- `DocumentIngestionProcessor.process(document, source)` creates a new job record and runs extraction, then analysis
  through `aiUsageService.reserve`. It is called through `enqueueProcessing()` (one document at a time) by uploads
  and the folder watch. `finish()` already replaces the document's analysis and AI to-dos and keeps manual ones.
- `documentService.remove(ownerId, id)` deletes the document and its analyses, files, to-dos and jobs. It never touches
  source files. The folder watch runs with `ignoreInitial: true` and reacts to `add`/`change` only, so a deleted
  document is not re-imported unless its file changes.
- The admin queue calls `DELETE /api/processing-jobs/:id` (job only) with no confirmation.
- `ProcessingJobDetailResponse` is `{ job, analysis }`; it does not say whether the document still exists.
- Main-site pages load through `useLoaded()` (`app/src/lib/useLoaded.ts`), which polls only while data is pending.
  The API client throws a plain `Error` with the server's message, so a 404 cannot be told apart from other errors.

## Goals / Non-Goals

**Goals:**
- Run again goes through the same queue, limit and waiting rules as a first run.
- One reusable confirmation dialog for every destructive action on the admin site.

**Non-Goals:**
- A trash or undo for deleted documents.
- Run again or delete on the main site (owners already delete there; running again for owners comes with
  `categories-and-actions`).
- Push updates (WebSocket, server-sent events) to the main site.

## Decisions

### 1. Run again reuses the job record

`POST /api/processing-jobs/:id/run-again` loads the owner's job and its document. It refuses with 404 for unknown
jobs, 409 when the job has no document left, when the document has another job that is `pending` or `running`, or when
the file is not available (stored upload missing, or `access()` fails on the source path). Otherwise it resets the job
(`status: "pending"`, cleared warnings, finishedAt and analysisId, logs `["Run again requested"]`), sets the document
to `processing`, enqueues `processor.process(document, source, { jobId })`, and answers with the job.

`process()` gets an optional `jobId`: with it, it updates that record to `running` instead of creating one. Keeping
the record means the review page URL stays valid and the queue shows one entry per document.

The 409 check and the reset happen in one `findOneAndUpdate` on the job with `status: { $nin: ["pending",
"running"] }`, so two quick presses cannot both enqueue.

*Alternative:* create a new job each time and keep the old one as history. Rejected: the queue fills with duplicates
and the old job's analysis link points at an analysis `finish()` already deleted.

The work after the job lookup lives in `documentService.reanalyze(ownerId, documentId, { jobId })`, which reuses the
document's latest job or creates one when none is left. `processingService.runAgain` calls it, and
`categories-and-actions` calls it for its re-analysis.

### 2. The detail response says whether the document exists

`ProcessingJobDetailResponse` gains `documentExists: boolean`, and list items gain the same flag (one `$in` query over
the listed document ids). The admin site uses it to disable "Run again" and hide "Delete document".

### 3. Deleting goes through the existing document route

"Delete document" calls `DELETE /api/documents/:id`, which already removes the job too. No new delete route, so main
site and admin site delete the same way.

### 4. One confirmation dialog component on the admin site

`admin/src/design-system/components/ConfirmDialog.tsx`: title, body, list of consequences, confirm label in the error
color, `autoFocus` on Cancel, a busy state while the request runs, and the error shown inside the dialog. Used for
delete document, remove from queue and clear completed (which takes its count from the loaded list).

*Alternative:* type the file name to confirm. Rejected for now: a named, non-default destructive button is enough for
a single-operator tool; the dialog can be tightened later without changing the API.

### 5. Polling the review page during a run

The review page polls the job every 3 seconds while its status is `pending` or `running` (same pattern as
`useLoaded`'s `isPending`), so the new result appears without reloading.

### 6. Main site reloads on visibility

`useLoaded()` adds a `visibilitychange` listener that calls `reload()` when the document becomes visible. Every page
that uses it (dashboard, documents, document page, to-dos) gets fresh data when the PWA comes to the foreground. The
API client throws an `ApiError` with `status`, so the document page can show "This document no longer exists" with a
link to `/documents` on 404.

## Risks / Trade-offs

- [Run again uses an AI slot for the account] → operators are not limited; for others the document waits as usual.
- [Source file changed since the first run] → run again reads the current file; the result reflects it.
- [Visibility reload sends a few extra requests when switching apps often] → requests are small and only fire on
  visibility changes, not on a timer.
