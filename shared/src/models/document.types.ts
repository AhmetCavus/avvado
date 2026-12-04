import { DocumentStatus, MetadataValue } from "../constants/statuses";

export type Document = {
  id: string;
  /** The yappio-auth account this belongs to. */
  ownerId: string;
  title: string;
  originalFilename: string;
  generatedFilename?: string;
  sourcePath?: string;
  importPath?: string;
  dmsProvider?: string;
  dmsDocumentId?: string;
  documentType?: string;
  cabinet?: string;
  tags: string[];
  metadata: Record<string, MetadataValue>;
  status: DocumentStatus;
  /** Uploaded, so the original PDF is stored and can be downloaded. */
  hasFile: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DocumentPreview = {
  id: string;
  title: string;
  documentType?: string;
  cabinet?: string;
  tags: string[];
  status: DocumentStatus;
  createdAt: string;
}

export type AvvadoDocument = Document;
export type AvvadoDocumentPreview = DocumentPreview;
