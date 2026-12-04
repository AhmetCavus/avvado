import type { AiProvider, OcrAiSettings } from "@avvado/shared";
import appSetupModel from "../../models/appSetup.model";
import documentSourceModel from "../../models/documentSource.model";
import pipelineProfileModel from "../../models/pipelineProfile.model";
import { OnboardingStateResponse } from "@avvado/shared";
import appSettingModel from "../../models/appSetting.model";
import processingJobModel from "../../models/processingJob.model";

const APP_SETTING_KEY = "ocr-ai";

const isValidAiProvider = (value: unknown): value is AiProvider => value === "agent" || value === "mock";

const parseLanguages = (value: string[]): string[] =>
  [...new Set(value.map((entry) => entry.trim()).filter(Boolean))];

const readDocumentRoot = () => process.env.AVVADO_DOCUMENT_ROOT;

/** Named fields only: records from before the rename can still hold an old API key. */
const mapSavedSettings = (record: OcrAiSettings): OcrAiSettings => ({
  ocrBridgeUrl: record.ocrBridgeUrl,
  ocrLanguages: record.ocrLanguages,
  // Anything else (the former "openai") means text extraction only until someone picks the agent.
  aiProvider: isValidAiProvider(record.aiProvider) ? record.aiProvider : "mock",
  smbHost: record.smbHost,
  smbUsername: record.smbUsername,
  smbPassword: record.smbPassword,
  documentRoot: record.documentRoot
});

const defaultSettings = (): OcrAiSettings => ({
  ocrBridgeUrl: process.env.OCR_BRIDGE_URL ?? "http://ocr-bridge:8090",
  ocrLanguages: parseLanguages((process.env.OCR_LANGUAGES ?? "deu, eng, tur").split(",")),
  aiProvider: "agent",
  smbHost: process.env.AVVADO_SMB_HOST,
  smbUsername: process.env.AVVADO_SMB_USERNAME,
  smbPassword: process.env.AVVADO_SMB_PASSWORD,
  documentRoot: readDocumentRoot()
});

export const settingsService = {
  async getSettings(): Promise<OcrAiSettings> {
    const record = await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean();
    if (!record) {
      return defaultSettings();
    }

    return mapSavedSettings(record as unknown as OcrAiSettings);
  },

  async saveSettings(payload: OcrAiSettings) {
    if (!payload.ocrBridgeUrl?.trim()) {
      throw new Error("OCR bridge URL is required.");
    }
    if (!Array.isArray(payload.ocrLanguages) || payload.ocrLanguages.length === 0) {
      throw new Error("OCR languages are required.");
    }
    if (!isValidAiProvider(payload.aiProvider)) {
      throw new Error("AI provider must be agent or mock.");
    }

    const existing = await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean();

    await appSettingModel.model.findOneAndUpdate(
      { key: APP_SETTING_KEY },
      {
        key: APP_SETTING_KEY,
        ocrBridgeUrl: payload.ocrBridgeUrl,
        ocrLanguages: parseLanguages(payload.ocrLanguages),
      aiProvider: payload.aiProvider,
      smbHost: payload.smbHost,
      smbUsername: payload.smbUsername,
      smbPassword: payload.smbPassword,
      documentRoot: payload.documentRoot ?? readDocumentRoot(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString()
      },
      { upsert: true }
    );

    return mapSavedSettings({
      ocrBridgeUrl: payload.ocrBridgeUrl,
      ocrLanguages: parseLanguages(payload.ocrLanguages),
      aiProvider: payload.aiProvider,
      smbHost: payload.smbHost ?? existing?.smbHost,
      smbUsername: payload.smbUsername ?? existing?.smbUsername,
      smbPassword: payload.smbPassword ?? existing?.smbPassword,
      documentRoot: payload.documentRoot ?? existing?.documentRoot
    } as OcrAiSettings);
  },

  async resetSetup(confirmation: string): Promise<OnboardingStateResponse> {
    if (confirmation !== "reset") {
      throw new Error("Confirmation text must be \"reset\".");
    }

    await appSetupModel.model.deleteMany({});
    await documentSourceModel.model.deleteMany({});
    await pipelineProfileModel.model.deleteMany({});
    await processingJobModel.model.deleteMany({ sourceId: { $exists: true } });

    return {
      setupCompleted: false,
      version: 1,
      ingestionEnabled: false,
      sourcesCount: 0
    };
  }
};
