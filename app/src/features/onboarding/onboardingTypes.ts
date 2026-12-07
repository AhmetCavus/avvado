import type {
  AiProvider,
  DocumentSource,
  OnboardingSubmitRequest,
  PipelineProfile,
  PipelineProfileSettings,
  ProcessingJob,
  TestPathEntry,
  OnboardingStateResponse,
  OnboardingDefaults
} from "@avvado/shared";

export interface SourceDraft extends Omit<DocumentSource, "id" | "ownerId" | "createdAt" | "updatedAt" | "hasSmbPassword"> {
  /** Typed in during setup; the server stores it sealed and never sends it back. */
  smbPassword?: string;
}

export interface PipelineDraft {
  label: string;
  enabled: boolean;
  steps: PipelineProfile["steps"];
  settings: PipelineProfileSettings;
}

export interface OcrAiDraft {
  ocrBridgeUrl: string;
  ocrLanguages: string;
  aiProvider: AiProvider;
  smbHost?: string;
  smbUsername?: string;
  smbPassword?: string;
}

export interface OnboardingDraftState {
  sources: SourceDraft[];
  pipeline: PipelineDraft;
  ocrAi: OcrAiDraft;
  enableIngestionAfterSetup: boolean;
  testPathStatuses?: TestPathEntry[];
}

export type OnboardingSubmitPayload = Omit<OnboardingSubmitRequest, "settings"> & {
  ocrAi: OcrAiDraft;
  settings: OcrAiDraft;
  enableIngestionAfterSetup: boolean;
};

export interface OnboardingRequestPayload {
  sources: SourceDraft[];
  pipeline: PipelineDraft;
  settings: OcrAiDraft;
  enableIngestionAfterSetup: boolean;
}

export interface SetupStepProps {
  draft: OnboardingDraftState;
  onDraftChange: (next: OnboardingDraftState) => void;
  testStatuses?: TestPathEntry[];
  onTestPaths?: (sourceIndex?: number) => Promise<void>;
  isSubmitting?: boolean;
}

export interface OnboardingInitData {
  state: OnboardingStateResponse;
  defaults?: OnboardingDefaults;
}

export interface OnboardingCompletionResponse {
  setup: {
    setupCompleted: boolean;
    completedAt?: string;
    version: number;
    ingestionEnabled: boolean;
    sourcesCount: number;
    pipelineEnabledSteps?: number;
  };
}
