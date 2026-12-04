import type { Document, DocumentDetailResponse, DocumentListResponse } from "@avvado/shared";
import { clientRoutes, request, requestJson } from "@/integration/yappioClient";

const route = clientRoutes.documents;

export const fetchDocuments = () => requestJson<DocumentListResponse>(route);
export const fetchDocument = (id: string) => requestJson<DocumentDetailResponse>(`${route}/${id}`);
export const deleteDocument = (id: string) => requestJson<{ deleted: boolean }>(`${route}/${id}`, { method: "DELETE" });

export const uploadDocument = (file: File) =>
  requestJson<Document>(`${route}?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/pdf" },
    body: file
  });

export async function downloadDocument({ id, originalFilename }: Document) {
  const response = await request(`${route}/${id}/file`);
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(window.document.createElement("a"), { href: url, download: originalFilename });
  link.click();
  URL.revokeObjectURL(url);
}
