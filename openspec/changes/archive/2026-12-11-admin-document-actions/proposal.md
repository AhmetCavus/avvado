# Proposal

## Why

On the admin site's processing queue, an operator cannot read a document again after a failed or poor analysis (for
example, after the `reader` agent timed out), so the document stays as it is. "Delete" there removes only the
processing-job record, with one click and no confirmation, and the document stays in the main site and the PWA. That
looks like deletion is broken, and nothing protects against a misclick.

## What Changes

- **Run again**: the job review page on the admin site gets a "Run again" button. It queues the job's document for
  processing again: text extraction, then AI analysis. The same job record shows the new run. Refused while the
  document is already queued or running, and when the document or its file is gone.
- **Safe delete**: each job in the queue and the review page offer "Delete document". A confirmation dialog names the
  file and says what is removed (document, file, analysis, to-dos, job) and that the file in a source folder is not
  touched. Only after confirming is the document deleted, through the same deletion the main site uses.
- The current job-only removal is renamed "Remove from queue", also asks for confirmation, and says the document
  stays. "Clear completed" asks for confirmation and states how many jobs it removes.
- **Stale views**: the main site reloads its document, to-do and dashboard data when the page becomes visible again,
  and a document page whose document was deleted shows that it no longer exists instead of an error.

## Capabilities

### New Capabilities

- `processing-queue`: what an operator can do with processing jobs on the admin site: review, run again, remove from
  the queue and clear completed jobs, and the confirmations these need.
- `document-deletion`: deleting a document: what is removed with it, what is never touched, the confirmation, and how
  the main site reflects a deletion made elsewhere.

### Modified Capabilities

None. `ai-usage-limits` already covers that every analysis counts against the daily limit; running again is an
analysis like any other.

## Impact

- `server/app/features/processing/*`: `POST /api/processing-jobs/:id/run-again`.
- `server/app/features/ingestion/DocumentIngestionProcessor.ts`: `process()` can continue an existing job record.
- `admin/src/features/processing/*`: buttons, confirmation dialog, polling while a run is in progress.
- `app/src`: reload on visibility, "document no longer exists" state on the document page.
- `categories-and-actions` reuses the run-again entry point for its re-analysis.
