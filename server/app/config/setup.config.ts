import { OnboardingDefaults } from "@avvado/shared";

export const defaultPipeline: OnboardingDefaults["pipeline"] = {
  label: "Default Processing Pipeline",
  enabled: true,
  steps: {
    waitForStableFile: true,
    ocrScan: true,
    aiAnalysis: true,
    generateFilename: true,
    createTodos: true,
    saveOcrContent: true,
    exportFile: true
  },
  settings: {
    confidenceThreshold: 0.75,
    saveFullOcrText: false,
    overwriteExistingFiles: false
  }
};

export const defaultDocumentSources: OnboardingDefaults["sources"] = [];

export const onboardingDefaults: OnboardingDefaults = {
  sources: defaultDocumentSources,
  pipeline: defaultPipeline
};
