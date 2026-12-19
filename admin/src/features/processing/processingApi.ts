import type { DocumentAnalysis, ProcessingJob, ProcessingJobDetailResponse, ProcessingListResponse } from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

const baseRoute = clientRoutes.processingJobs;

export function fetchProcessingJobs() {
  return requestJson<ProcessingListResponse>(baseRoute);
}

export function clearCompletedJobs() {
  return requestJson<{ deleted: number }>(`${baseRoute}/clear-completed`, {
    method: "POST"
  });
}

export function deleteProcessingJob(id: string) {
  return requestJson<ProcessingJob>(`${baseRoute}/${id}`, {
    method: "DELETE"
  });
}

export function getProcessingJob(id: string) {
  return requestJson<ProcessingJobDetailResponse>(`${baseRoute}/${id}`);
}

export function getProcessingJobAnalysis(id: string) {
  return requestJson<DocumentAnalysis>(`${baseRoute}/${id}/analysis`);
}

export function getDocumentAnalysis(id: string) {
  return requestJson<DocumentAnalysis>(`${clientRoutes.documentAnalyses}/${id}`);
}

/** Reads the job's document again under the same job; 409 when it is running, deleted or its file is gone. */
export function runJobAgain(id: string) {
  return requestJson<ProcessingJob>(`${baseRoute}/${id}/run-again`, {
    method: "POST"
  });
}

/** Deletes the document and everything avvado made from it, its jobs included. Source files stay. */
export function deleteDocument(documentId: string) {
  return requestJson<{ deleted: boolean }>(`${clientRoutes.documents}/${documentId}`, {
    method: "DELETE"
  });
}
