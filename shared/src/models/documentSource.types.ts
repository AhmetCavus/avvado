import { AiProvider } from "../constants/statuses";

export type ProcessingPipelineStep =
  | "waitForStableFile"
  | "ocrScan"
  | "aiAnalysis"
  | "generateFilename"
  | "createTodos"
  | "saveOcrContent"
  | "exportFile";

export interface PipelineStepSettings {
  waitForStableFile: boolean;
  ocrScan: boolean;
  aiAnalysis: boolean;
  generateFilename: boolean;
  createTodos: boolean;
  saveOcrContent: boolean;
  exportFile: boolean;
}

export interface PipelineProfileSettings {
  confidenceThreshold: number;
  saveFullOcrText: boolean;
  overwriteExistingFiles: boolean;
}

export interface PipelineProfile {
  id: string;
  label: string;
  enabled: boolean;
  steps: PipelineStepSettings;
  settings: PipelineProfileSettings;
  createdAt: string;
  updatedAt: string;
}

export interface OcrAiSettings {
  ocrBridgeUrl: string;
  ocrLanguages: string[];
  aiProvider: AiProvider;
  documentRoot?: string;
  smbHost?: string;
  smbUsername?: string;
  smbPassword?: string;
}

export type DocumentPathMode = "local" | "smb";

export interface DocumentSource {
  id: string;
  /** The yappio-auth account this belongs to. */
  ownerId: string;
  label: string;
  key: string;
  inputPath: string;
  exportPath: string;
  errorPath?: string;
  processedPath?: string;
  documentType?: string;
  cabinet?: string;
  baseTags: string[];
  enabled: boolean;
  monitoringEnabled?: boolean;
  pipelineProfileId?: string;
  pathMode?: DocumentPathMode;
  smbUsername?: string;
  smbPassword?: string;
  createdAt: string;
  updatedAt: string;
}
