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
  /** Whether a shared SMB password is stored. The password itself never leaves the server. */
  hasSmbPassword: boolean;
  /** SMB hosts accounts that are not operators may connect to: host names or IP addresses, lowercase. */
  smbAllowedHosts: string[];
  /** AI analyses per day for an account, and for one holding `ai.raised`. Operators are not limited. */
  aiDailyLimit: number;
  aiRaisedDailyLimit: number;
}

/**
 * What the settings form sends. `smbPassword`: missing keeps the stored one, "" removes it.
 * Lists and limits that are missing keep their stored values.
 */
export type OcrAiSettingsInput = Omit<
  OcrAiSettings,
  "hasSmbPassword" | "smbAllowedHosts" | "aiDailyLimit" | "aiRaisedDailyLimit"
> & {
  smbPassword?: string;
  smbAllowedHosts?: string[];
  aiDailyLimit?: number;
  aiRaisedDailyLimit?: number;
};

export const DEFAULT_AI_DAILY_LIMIT = 20;
export const DEFAULT_AI_RAISED_DAILY_LIMIT = 200;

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
  /** Whether an SMB password is stored. The password itself never leaves the server. */
  hasSmbPassword: boolean;
  createdAt: string;
  updatedAt: string;
}
