import { AiProvider } from "../constants/statuses";
import type {
  DocumentPathMode,
  DocumentSource,
  OcrAiSettings,
  OcrAiSettingsInput,
  PipelineProfile,
  PipelineProfileSettings,
  PipelineStepSettings
} from "../models/documentSource.types";
import { AppSetup } from "../models/appSetup.types";

export interface OnboardingSourceSmbConfig {
  pathMode?: DocumentPathMode;
  smbUsername?: string;
  smbPassword?: string;
}

export interface OnboardingSourceInput {
  label?: string;
  key?: string;
  inputPath: string;
  exportPath: string;
  errorPath?: string;
  processedPath?: string;
  documentType?: string;
  cabinet?: string;
  baseTags?: string[];
  enabled?: boolean;
  pipelineProfileId?: string;
  pathMode?: DocumentPathMode;
  smbUsername?: string;
  smbPassword?: string;
}

export interface OnboardingPipelineInput {
  label?: string;
  enabled: boolean;
  steps: PipelineStepSettings;
  settings: PipelineProfileSettings;
}

export interface OnboardingDefaults {
  sources: OnboardingSourceInput[];
  pipeline: OnboardingPipelineInput;
}

export interface OnboardingDraft {
  sources: OnboardingSourceInput[];
  pipeline: OnboardingPipelineInput;
  settings: OcrAiSettingsInput;
  enableIngestionAfterSetup: boolean;
}

export interface OnboardingSubmitRequest {
  sources: OnboardingSourceInput[];
  pipeline: OnboardingPipelineInput;
  settings: OcrAiSettingsInput;
  enableIngestionAfterSetup: boolean;
}

export interface OnboardingStateResponse {
  setupCompleted: boolean;
  completedAt?: string;
  version: number;
  ingestionEnabled: boolean;
  sourcesCount: number;
  pipelineEnabledSteps?: number;
}

export interface SetupStateResponse {
  state: Omit<AppSetup, "id" | "key">;
}

export interface TestPathEntry {
  sourceKey: string;
  sourceIndex?: number;
  type: "inputPath" | "exportPath" | "errorPath" | "processedPath";
  path: string;
  result: "not_tested" | "success" | "warning" | "failed" | "not_implemented";
  message?: string;
}

export type TestPathsPayload = {
  sources: OnboardingSourceInput[];
  smbHost?: string;
  smbUsername?: string;
  smbPassword?: string;
};

export interface SetupCompleteResponse {
  state: OnboardingStateResponse;
  setupId: string;
  pipelineProfile: PipelineProfile;
  sources: DocumentSource[];
  settings: OcrAiSettings;
}

export interface DefaultSetupResponse {
  sources: OnboardingSourceInput[];
  pipeline: OnboardingPipelineInput;
}
