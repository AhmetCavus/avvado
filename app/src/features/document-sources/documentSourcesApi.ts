import type {
  DocumentSource,
  DocumentSourceListResponse,
  DocumentSourcePathTestResponse,
  DocumentSourceUpsertInput
} from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

const baseRoute = clientRoutes.documentSources;

export function fetchDocumentSources() {
  return requestJson<DocumentSourceListResponse>(baseRoute);
}

export function createDocumentSource(payload: DocumentSourceUpsertInput) {
  return requestJson<DocumentSource>(baseRoute, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateDocumentSource(id: string, payload: DocumentSourceUpsertInput) {
  return requestJson<DocumentSource>(`${baseRoute}/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteDocumentSource(id: string) {
  return requestJson<DocumentSource>(`${baseRoute}/${id}`, {
    method: "DELETE"
  });
}

export function testDocumentSourcePaths(id: string) {
  return requestJson<DocumentSourcePathTestResponse>(`${baseRoute}/${id}/test-paths`, {
    method: "POST"
  });
}

export function setDocumentSourceMonitoring(id: string, enabled: boolean) {
  return requestJson<DocumentSource>(`${baseRoute}/${id}/${enabled ? "enable-monitoring" : "disable-monitoring"}`, {
    method: "POST"
  });
}
