import { access, constants } from "node:fs/promises";
import {
  AppSetup,
  DocumentSource,
  OnboardingDefaults,
  OnboardingSubmitRequest,
  OnboardingStateResponse,
  OcrAiSettings,
  PipelineProfile,
  TestPathEntry,
  TestPathsPayload
} from "@avvado/shared";
import appSetupModel from "../../models/appSetup.model";
import documentSourceModel from "../../models/documentSource.model";
import pipelineProfileModel from "../../models/pipelineProfile.model";
import appSettingModel from "../../models/appSetting.model";
import { onboardingDefaults } from "../../config/setup.config";
import { isSmbSource, normalizeSourceForStorage } from "../../services/sourcePath.service";
import { checkSmbPath } from "../../services/smbPath.service";

const APP_SETUP_DOC_KEY = "singleton";
const APP_SETTING_KEY = "ocr-ai";

async function checkPath(
  sourceKey: string,
  sourceIndex: number | undefined,
  type: "inputPath" | "exportPath" | "errorPath" | "processedPath",
  value: string | undefined
): Promise<TestPathEntry> {
  if (!value) {
    return {
      sourceKey,
      sourceIndex,
      type,
      path: "",
      result: "not_tested",
      message: "Not configured"
    };
  }

  try {
    await access(value, constants.F_OK);
  } catch (error) {
    return {
      sourceKey,
      sourceIndex,
      type,
      path: value,
      result: "failed",
      message: error instanceof Error ? error.message : "Path does not exist"
    };
  }

  try {
    await access(value, constants.R_OK | constants.W_OK);
  } catch {
    return {
      sourceKey,
      sourceIndex,
      type,
      path: value,
      result: "warning",
      message: "No full read/write permission"
    };
  }

  return {
    sourceKey,
    sourceIndex,
    type,
    path: value,
    result: "success",
    message: "Accessible"
  };
}

const normalizeSources = (sources: OnboardingSubmitRequest["sources"]) =>
  sources.map((source, index) => normalizeSourceForStorage(source, index));

export const setupService = {
  defaults(): OnboardingDefaults {
    return onboardingDefaults;
  },

  async getState(): Promise<OnboardingStateResponse> {
    const [storedSetup, sources] = await Promise.all([
      appSetupModel.model.findOne({ key: APP_SETUP_DOC_KEY }).lean(),
      documentSourceModel.model.find().lean()
    ]);

    const setupRecord = (storedSetup || null) as (AppSetup & { _id?: string; key?: string }) | null;
    const setup = (
      setupRecord ||
      (await appSetupModel.model.findOne().sort({ createdAt: -1 }).lean())
    ) as AppSetup | null;

    return {
      setupCompleted: setup?.setupCompleted ?? false,
      completedAt: setup?.completedAt,
      version: setup?.version ?? 1,
      ingestionEnabled: setup?.ingestionEnabled ?? false,
      sourcesCount: sources.length,
      pipelineEnabledSteps: undefined
    };
  },

  async testPaths(payload: TestPathsPayload): Promise<TestPathEntry[]> {
    const normalizedSources = payload.sources.map((source, index) => normalizeSourceForStorage(source, index));
    const smbDefaults: Pick<OcrAiSettings, "smbHost" | "smbUsername" | "smbPassword"> = {
      smbHost: payload.smbHost,
      smbUsername: payload.smbUsername,
      smbPassword: payload.smbPassword
    };
    const results: TestPathEntry[] = [];

    for (const [sourceIndex, source] of normalizedSources.entries()) {
      if (isSmbSource(source)) {
        const credentials = {
          smbHost: smbDefaults.smbHost,
          smbUsername: source.smbUsername ?? smbDefaults.smbUsername,
          smbPassword: source.smbPassword ?? smbDefaults.smbPassword
        };

        results.push(
          await checkSmbPath(source.key, "inputPath", source.inputPath, credentials, sourceIndex),
          await checkSmbPath(source.key, "exportPath", source.exportPath, credentials, sourceIndex),
          await checkSmbPath(source.key, "errorPath", source.errorPath, credentials, sourceIndex),
          await checkSmbPath(source.key, "processedPath", source.processedPath, credentials, sourceIndex)
        );
        continue;
      }

      const pathResults = await Promise.all([
        checkPath(source.key, sourceIndex, "inputPath", source.inputPath),
        checkPath(source.key, sourceIndex, "exportPath", source.exportPath),
        checkPath(source.key, sourceIndex, "errorPath", source.errorPath),
        checkPath(source.key, sourceIndex, "processedPath", source.processedPath)
      ]);
      results.push(...pathResults);
    }

    return results;
  },

  async complete(ownerId: string, payload: OnboardingSubmitRequest) {
    const existing = (await appSetupModel.model.findOne({ key: APP_SETUP_DOC_KEY }).lean()) as
      | (AppSetup & { _id?: string; id?: string })
      | null;
    if (existing?.setupCompleted) {
      throw new Error("Setup already completed.");
    }

    const now = new Date().toISOString();
    const pipeline = await pipelineProfileModel.model.create({
      ...payload.pipeline,
      createdAt: now,
      updatedAt: now
    });

    const pipelineId = String((pipeline as any).id ?? pipeline._id);
    const sourcesToCreate = normalizeSources(payload.sources);

    const createdSources: DocumentSource[] = [];
    for (const source of sourcesToCreate) {
      const item = await documentSourceModel.model.create({
        ...source,
        ownerId,
        monitoringEnabled: true,
        pipelineProfileId: source.pipelineProfileId ?? pipelineId,
        createdAt: now,
        updatedAt: now
      });
      const created = item && "toObject" in item ? item.toObject() : item;
      createdSources.push(created as DocumentSource);
    }

    const settings = payload.settings;
    await appSettingModel.model.deleteMany({ key: APP_SETTING_KEY });
    await appSettingModel.model.create({
      key: APP_SETTING_KEY,
      ocrBridgeUrl: settings.ocrBridgeUrl,
      ocrLanguages: settings.ocrLanguages,
      aiProvider: settings.aiProvider,
      smbHost: settings.smbHost,
      smbUsername: settings.smbUsername,
      smbPassword: settings.smbPassword,
      documentRoot: settings.documentRoot ?? process.env.AVVADO_DOCUMENT_ROOT,
      createdAt: now,
      updatedAt: now
    });

    const setupRecord: Omit<AppSetup, "id"> = {
      key: APP_SETUP_DOC_KEY,
      setupCompleted: true,
      completedAt: now,
      version: (existing?.version ?? 0) + 1,
      ingestionEnabled: payload.enableIngestionAfterSetup,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };

    if (existing) {
      await appSetupModel.model.findByIdAndUpdate(
        existing._id,
        {
          key: APP_SETUP_DOC_KEY,
          setupCompleted: true,
          completedAt: now,
          version: setupRecord.version,
          ingestionEnabled: payload.enableIngestionAfterSetup,
          documentRoot: settings.documentRoot ?? process.env.AVVADO_DOCUMENT_ROOT,
          updatedAt: now
        },
        { upsert: true }
      );
    } else {
      await appSetupModel.model.create(setupRecord);
    }

    return {
      setup: {
        setupCompleted: true,
        completedAt: now,
        version: setupRecord.version,
        ingestionEnabled: payload.enableIngestionAfterSetup,
        sourcesCount: createdSources.length,
        pipelineEnabledSteps: Object.values(payload.pipeline.steps).filter(Boolean).length
      } as OnboardingStateResponse,
      sources: createdSources,
      pipelineProfile: (pipeline as any).toObject ? (pipeline.toObject() as PipelineProfile) : (pipeline as PipelineProfile),
      settings
    };
  }
};
