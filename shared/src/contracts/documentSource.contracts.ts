import type { DocumentPathMode, DocumentSource } from "../models/documentSource.types";

export interface DocumentSourceUpsertInput {
  label: string;
  key?: string;
  inputPath: string;
  exportPath: string;
  errorPath?: string;
  processedPath?: string;
  documentType?: string;
  cabinet?: string;
  baseTags?: string[];
  enabled?: boolean;
  monitoringEnabled?: boolean;
  pathMode?: DocumentPathMode;
  smbUsername?: string;
  smbPassword?: string;
}

export interface DocumentSourceListResponse {
  items: DocumentSource[];
  total: number;
}

export interface DocumentSourcePathStatus {
  path: string;
  exists: boolean;
  readable: boolean;
  writable: boolean;
  message: string;
}

export interface DocumentSourcePathTestResponse {
  inputPath: DocumentSourcePathStatus;
  exportPath: DocumentSourcePathStatus;
  errorPath?: DocumentSourcePathStatus;
  processedPath?: DocumentSourcePathStatus;
}
