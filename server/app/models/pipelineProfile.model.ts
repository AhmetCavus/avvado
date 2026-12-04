import { createCollection, Provider } from "yappio";
import { PipelineProfile } from "@avvado/shared";

const PipelineProfileModel = createCollection<PipelineProfile>("PipelineProfile").withSchema({
  label: { ...Provider.String, required: true },
  enabled: { ...Provider.Boolean, required: true, default: true },
  steps: {
    waitForStableFile: { ...Provider.Boolean, required: true, default: true },
    ocrScan: { ...Provider.Boolean, required: true, default: true },
    aiAnalysis: { ...Provider.Boolean, required: true, default: true },
    generateFilename: { ...Provider.Boolean, required: true, default: true },
    createTodos: { ...Provider.Boolean, required: true, default: true },
    saveOcrContent: { ...Provider.Boolean, required: true, default: true },
    exportFile: { ...Provider.Boolean, required: true, default: true }
  },
  settings: {
    confidenceThreshold: { ...Provider.Number, required: true, default: 0.75 },
    saveFullOcrText: { ...Provider.Boolean, required: true, default: false },
    overwriteExistingFiles: { ...Provider.Boolean, required: true, default: false }
  },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type PipelineProfileRecord = PipelineProfile & { _id?: unknown };
export default PipelineProfileModel;

