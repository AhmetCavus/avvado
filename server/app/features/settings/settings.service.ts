import {
  DEFAULT_AI_DAILY_LIMIT,
  DEFAULT_AI_RAISED_DAILY_LIMIT,
  type AiProvider,
  type OcrAiSettings,
  type OcrAiSettingsInput
} from "@avvado/shared";
import appSetupModel from "../../models/appSetup.model";
import documentSourceModel from "../../models/documentSource.model";
import pipelineProfileModel from "../../models/pipelineProfile.model";
import { OnboardingStateResponse } from "@avvado/shared";
import appSettingModel, { type AppSettingRecord } from "../../models/appSetting.model";
import { nextStoredSecret } from "../../platform/secrets";
import { normalizeAllowedHosts } from "../../services/smbHostAllowlist";
import { APP_SETTING_KEY, environmentSmbPassword, toApiSettings } from "../../services/smbCredentials.service";
import processingJobModel from "../../models/processingJob.model";

const isValidAiProvider = (value: unknown): value is AiProvider => value === "agent" || value === "mock";

const parseLanguages = (value: string[]): string[] =>
  [...new Set(value.map((entry) => entry.trim()).filter(Boolean))];

const readDocumentRoot = () => process.env.AVVADO_DOCUMENT_ROOT;

/** Named fields only: records from before the rename can still hold an old API key. Never the SMB password. */
const mapSavedSettings = (record: AppSettingRecord): OcrAiSettings => ({
  ocrBridgeUrl: record.ocrBridgeUrl ?? "",
  ocrLanguages: record.ocrLanguages ?? [],
  // Anything else (the former "openai") means text extraction only until someone picks the agent.
  aiProvider: isValidAiProvider(record.aiProvider) ? record.aiProvider : "mock",
  documentRoot: record.documentRoot,
  smbAllowedHosts: record.smbAllowedHosts ?? [],
  aiDailyLimit: record.aiDailyLimit ?? DEFAULT_AI_DAILY_LIMIT,
  aiRaisedDailyLimit: record.aiRaisedDailyLimit ?? DEFAULT_AI_RAISED_DAILY_LIMIT,
  ...toApiSettings(record, environmentSmbPassword(record))
});

/** A daily limit must be a whole number from 0 to 100000. */
export function normalizeDailyLimit(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 100_000) {
    throw new Error(`${label} must be a whole number from 0 to 100000.`);
  }
  return value;
}

const defaultSettings = (): OcrAiSettings => ({
  ocrBridgeUrl: process.env.OCR_BRIDGE_URL ?? "http://ocr-bridge:8090",
  ocrLanguages: parseLanguages((process.env.OCR_LANGUAGES ?? "deu, eng, tur").split(",")),
  aiProvider: "agent",
  documentRoot: readDocumentRoot(),
  smbAllowedHosts: [],
  aiDailyLimit: DEFAULT_AI_DAILY_LIMIT,
  aiRaisedDailyLimit: DEFAULT_AI_RAISED_DAILY_LIMIT,
  // The environment's password stays a default for operators and is never stored.
  ...toApiSettings({ smbHost: process.env.AVVADO_SMB_HOST, smbUsername: process.env.AVVADO_SMB_USERNAME }, environmentSmbPassword(null))
});

export const settingsService = {
  async getSettings(): Promise<OcrAiSettings> {
    const record = (await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean()) as AppSettingRecord | null;
    if (!record) {
      return defaultSettings();
    }

    return mapSavedSettings(record);
  },

  async saveSettings(payload: OcrAiSettingsInput): Promise<OcrAiSettings> {
    if (!payload.ocrBridgeUrl?.trim()) {
      throw new Error("OCR bridge URL is required.");
    }
    if (!Array.isArray(payload.ocrLanguages) || payload.ocrLanguages.length === 0) {
      throw new Error("OCR languages are required.");
    }
    if (!isValidAiProvider(payload.aiProvider)) {
      throw new Error("AI provider must be agent or mock.");
    }

    const existing = (await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean()) as AppSettingRecord | null;
    const smbPassword = nextStoredSecret(payload.smbPassword, existing?.smbPassword);
    const fields = {
      key: APP_SETTING_KEY,
      ocrBridgeUrl: payload.ocrBridgeUrl,
      ocrLanguages: parseLanguages(payload.ocrLanguages),
      aiProvider: payload.aiProvider,
      smbHost: payload.smbHost,
      smbUsername: payload.smbUsername,
      documentRoot: payload.documentRoot ?? readDocumentRoot(),
      smbAllowedHosts:
        payload.smbAllowedHosts === undefined
          ? existing?.smbAllowedHosts ?? []
          : normalizeAllowedHosts(payload.smbAllowedHosts),
      aiDailyLimit:
        payload.aiDailyLimit === undefined
          ? existing?.aiDailyLimit ?? DEFAULT_AI_DAILY_LIMIT
          : normalizeDailyLimit(payload.aiDailyLimit, "The daily AI limit"),
      aiRaisedDailyLimit:
        payload.aiRaisedDailyLimit === undefined
          ? existing?.aiRaisedDailyLimit ?? DEFAULT_AI_RAISED_DAILY_LIMIT
          : normalizeDailyLimit(payload.aiRaisedDailyLimit, "The raised daily AI limit"),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Left out keeps what applies, the environment's password included; "" removes it, that one too.
    const removed = payload.smbPassword === "" ? true : smbPassword === undefined ? existing?.smbPasswordRemoved : undefined;
    const unset = { ...(smbPassword === undefined && { smbPassword: 1 }), ...(!removed && { smbPasswordRemoved: 1 }) };
    const saved = await appSettingModel.model
      .findOneAndUpdate(
        { key: APP_SETTING_KEY },
        {
          $set: { ...fields, ...(smbPassword !== undefined && { smbPassword }), ...(removed && { smbPasswordRemoved: true }) },
          ...(Object.keys(unset).length > 0 && { $unset: unset })
        },
        { upsert: true, new: true }
      )
      .lean();

    return mapSavedSettings(saved as AppSettingRecord);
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
