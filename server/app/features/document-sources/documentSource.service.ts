import { access, constants } from "node:fs/promises";
import {
  DocumentSource,
  DocumentSourceListResponse,
  DocumentSourcePathStatus,
  DocumentSourcePathTestResponse,
  DocumentSourceUpsertInput
} from "@avvado/shared";
import appSettingModel from "../../models/appSetting.model";
import documentSourceModel, { DocumentSourceRecord } from "../../models/documentSource.model";
import { normalizeSourceForStorage } from "../../services/sourcePath.service";
import { checkSmbPath, normalizeSmbPath } from "../../services/smbPath.service";
import { toApiEntity } from "../../utils/toApiEntity";
import { folderWatchService } from "../ingestion/folderWatchRegistry";
import { setupService } from "../setup/setup.service";

const APP_SETTING_KEY = "ocr-ai";

const mapSource = (record: DocumentSourceRecord | null) =>
  (record ? (toApiEntity(record) as unknown as DocumentSource) : null);

const toBaseTags = (input?: string[]) => (Array.isArray(input) ? input.filter(Boolean) : []);

const validatePayload = (payload: DocumentSourceUpsertInput) => {
  if (!payload.label?.trim()) {
    throw new Error("Label is required.");
  }
  if (!payload.inputPath?.trim()) {
    throw new Error("Input path is required.");
  }
  if (!payload.exportPath?.trim()) {
    throw new Error("Export path is required.");
  }
};

const buildPathStatus = (
  path: string,
  exists: boolean,
  readable: boolean,
  writable: boolean,
  message: string
): DocumentSourcePathStatus => ({
  path,
  exists,
  readable,
  writable,
  message
});

const testLocalPath = async (path: string, checkWrite: boolean): Promise<DocumentSourcePathStatus> => {
  if (!path) {
    return buildPathStatus("", false, false, false, "Not configured");
  }

  try {
    await access(path, constants.F_OK);
  } catch (error) {
    return buildPathStatus(
      path,
      false,
      false,
      false,
      error instanceof Error ? error.message : "Path does not exist"
    );
  }

  let readable = true;
  let writable = false;

  try {
    await access(path, constants.R_OK);
  } catch {
    readable = false;
  }

  if (checkWrite) {
    try {
      await access(path, constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }
  }

  const message = readable
    ? checkWrite
      ? writable
        ? "Readable and writable"
        : "Readable but not writable"
      : "Readable"
    : "Path exists but is not readable";

  return buildPathStatus(path, true, readable, writable, message);
};

const mapSmbEntry = (
  path: string,
  entry: Awaited<ReturnType<typeof checkSmbPath>>,
  checkWrite: boolean
): DocumentSourcePathStatus => {
  const success = entry.result === "success";
  const warning = entry.result === "warning";
  return buildPathStatus(
    path,
    success || warning,
    success || warning,
    checkWrite ? false : success || warning,
    entry.message ?? (checkWrite ? "SMB path reachable. Write access could not be verified." : "SMB path checked")
  );
};

const maybeStartMonitoring = async (source: DocumentSource) => {
  const state = await setupService.getState();
  if (!state.setupCompleted || !state.ingestionEnabled) {
    return;
  }
  folderWatchService.syncSource(source);
};

const loadDefaultSmbSettings = async () => {
  const record = await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean();
  return {
    smbHost: record?.smbHost as string | undefined,
    smbUsername: record?.smbUsername as string | undefined,
    smbPassword: record?.smbPassword as string | undefined
  };
};

export const documentSourceService = {
  async list(ownerId: string): Promise<DocumentSourceListResponse> {
    const items = await documentSourceModel.model.find({ ownerId }).sort({ createdAt: -1 }).lean();
    return {
      items: items.map((item: DocumentSourceRecord) => toApiEntity(item) as unknown as DocumentSource),
      total: items.length
    };
  },

  async getById(ownerId: string, id: string) {
    const item = await documentSourceModel.model.findOne({ _id: id, ownerId }).lean();
    return mapSource(item as DocumentSourceRecord | null);
  },

  async create(ownerId: string, payload: DocumentSourceUpsertInput) {
    validatePayload(payload);
    const normalized = normalizeSourceForStorage(
      {
        ...payload,
        baseTags: toBaseTags(payload.baseTags),
        enabled: payload.enabled ?? true,
        monitoringEnabled: payload.monitoringEnabled ?? false
      } as any,
      0
    );
    const now = new Date().toISOString();
    const created = await documentSourceModel.model.create({
      ...normalized,
      ownerId,
      monitoringEnabled: payload.monitoringEnabled ?? false,
      createdAt: now,
      updatedAt: now
    });
    const mapped = mapSource((created && "toObject" in created ? created.toObject() : created) as DocumentSourceRecord) as DocumentSource;
    await maybeStartMonitoring(mapped);
    return mapped;
  },

  async update(ownerId: string, id: string, payload: DocumentSourceUpsertInput) {
    validatePayload(payload);
    const current = await documentSourceModel.model.findOne({ _id: id, ownerId }).lean();
    if (!current) {
      return null;
    }

    const normalized = normalizeSourceForStorage(
      {
        ...current,
        ...payload,
        baseTags: toBaseTags(payload.baseTags),
        enabled: payload.enabled ?? true,
        monitoringEnabled: payload.monitoringEnabled ?? false
      } as any,
      0
    );

    const updated = await documentSourceModel.model
      .findOneAndUpdate(
        { _id: id, ownerId },
        {
          ...normalized,
          ownerId,
          monitoringEnabled: payload.monitoringEnabled ?? false,
          updatedAt: new Date().toISOString()
        },
        { new: true }
      )
      .lean();
    const mapped = mapSource(updated as DocumentSourceRecord | null);
    if (mapped) {
      await maybeStartMonitoring(mapped);
    }
    return mapped;
  },

  async remove(ownerId: string, id: string) {
    const deleted = await documentSourceModel.model.findOneAndDelete({ _id: id, ownerId }).lean();
    if (deleted) {
      folderWatchService.stopSource(id);
    }
    return mapSource(deleted as DocumentSourceRecord | null);
  },

  async setMonitoring(ownerId: string, id: string, monitoringEnabled: boolean) {
    const updated = await documentSourceModel.model
      .findOneAndUpdate({ _id: id, ownerId }, { monitoringEnabled, updatedAt: new Date().toISOString() }, { new: true })
      .lean();
    const mapped = mapSource(updated as DocumentSourceRecord | null);
    if (!mapped) {
      return null;
    }
    if (monitoringEnabled) {
      await maybeStartMonitoring(mapped);
    } else {
      folderWatchService.stopSource(id);
    }
    return mapped;
  },

  async testPaths(ownerId: string, id: string): Promise<DocumentSourcePathTestResponse | null> {
    const source = await this.getById(ownerId, id);
    if (!source) {
      return null;
    }

    const smbDefaults = await loadDefaultSmbSettings();
    const isSmb = source.pathMode === "smb";

    const runTest = async (path: string | undefined, checkWrite: boolean, type: "inputPath" | "exportPath" | "errorPath" | "processedPath") => {
      const safePath = path?.trim() ?? "";
      if (!safePath) {
        return undefined;
      }

      if (!isSmb) {
        return testLocalPath(safePath, checkWrite);
      }

      const normalizedPath = normalizeSmbPath(safePath, smbDefaults.smbHost);
      if (!normalizedPath) {
        return buildPathStatus(safePath, false, false, false, "Invalid SMB path format");
      }
      const entry = await checkSmbPath(
        source.key,
        type,
        safePath,
        {
          smbHost: smbDefaults.smbHost,
          smbUsername: source.smbUsername ?? smbDefaults.smbUsername,
          smbPassword: source.smbPassword ?? smbDefaults.smbPassword
        }
      );
      return mapSmbEntry(normalizedPath, entry, checkWrite);
    };

    return {
      inputPath: (await runTest(source.inputPath, false, "inputPath")) as DocumentSourcePathStatus,
      exportPath: (await runTest(source.exportPath, true, "exportPath")) as DocumentSourcePathStatus,
      errorPath: await runTest(source.errorPath, true, "errorPath"),
      processedPath: await runTest(source.processedPath, true, "processedPath")
    };
  }
};
