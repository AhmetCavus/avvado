import type { ProcessingJob } from "@avvado/shared";

export const jobName = (job: ProcessingJob) => job.fileName ?? job.filePath ?? "this document";

/** What deleting a document removes, and what it never touches. */
export const DELETE_DOCUMENT_CONSEQUENCES = [
  "The document, its stored PDF, its analysis, its to-dos and its processing jobs are removed.",
  "The file in a source folder or SMB share is not touched.",
  "This cannot be undone."
];
