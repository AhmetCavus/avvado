import { access, constants } from "node:fs/promises";
import {
  DocumentSource,
  DocumentSourceListResponse,
  DocumentSourcePathStatus,
  DocumentSourcePathTestResponse,
  DocumentSourceUpsertInput
} from "@avvado/shared";
import documentSourceModel, { DocumentSourceRecord } from "../../models/documentSource.model";
import { nextStoredSecret } from "../../platform/secrets";
import { normalizeSourceForStorage } from "../../services/sourcePath.service";
import { checkSmbPath, normalizeSmbPath } from "../../services/smbPath.service";
import { resolveSmbCredentials, toApiSource } from "../../services/smbCredentials.service";
import type { Actor } from "../../platform/access";
import { folderWatchService } from "../ingestion/folderWatchRegistry";
import { setupService } from "../setup/setup.service";

const mapSource = (record: DocumentSourceRecord | null) => toApiSource(record);

/** Splits a stored password into `$set` or `$unset`, so a removed password is really gone. */
const passwordUpdate = (stored: string | undefined) =>
  stored === undefined ? { $unset: { smbPassword: 1 } } : { $set: { smbPassword: stored } };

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

export const documentSourceService = {
  async list(ownerId: string): Promise<DocumentSourceListResponse> {
    const items = await documentSourceModel.model.find({ ownerId }).sort({ createdAt: -1 }).lean();
    return {
      items: items.map((item) => mapSource(item as DocumentSourceRecord) as DocumentSource),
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
    const { smbPassword: _sent, ...withoutPassword } = normalized;
    const smbPassword = nextStoredSecret(payload.smbPassword, undefined);
    const created = await documentSourceModel.model.create({
      ...withoutPassword,
      ...(smbPassword && { smbPassword }),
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

    const { smbPassword: storedPassword, ...currentWithoutPassword } = current as DocumentSourceRecord;
    const normalized = normalizeSourceForStorage(
      {
        ...currentWithoutPassword,
        ...payload,
        baseTags: toBaseTags(payload.baseTags),
        enabled: payload.enabled ?? true,
        monitoringEnabled: payload.monitoringEnabled ?? false
      } as any,
      0
    );

    const { smbPassword: _sent, ...withoutPassword } = normalized;
    const password = passwordUpdate(nextStoredSecret(payload.smbPassword, storedPassword));
    const updated = await documentSourceModel.model
      .findOneAndUpdate(
        { _id: id, ownerId },
        {
          ...password,
          $set: {
            ...withoutPassword,
            ...("$set" in password ? password.$set : {}),
            ownerId,
            monitoringEnabled: payload.monitoringEnabled ?? false,
            updatedAt: new Date().toISOString()
          }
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

  async testPaths(actor: Actor, id: string): Promise<DocumentSourcePathTestResponse | null> {
    const source = await this.getById(actor.ownerId, id);
    if (!source) {
      return null;
    }

    const isSmb = source.pathMode === "smb";
    // Opened only for this test, never returned.
    const credentials = isSmb ? await resolveSmbCredentials(actor, source) : {};

    const runTest = async (path: string | undefined, checkWrite: boolean, type: "inputPath" | "exportPath" | "errorPath" | "processedPath") => {
      const safePath = path?.trim() ?? "";
      if (!safePath) {
        return undefined;
      }

      if (!isSmb) {
        return testLocalPath(safePath, checkWrite);
      }

      const normalizedPath = normalizeSmbPath(safePath, credentials.smbHost);
      if (!normalizedPath) {
        return buildPathStatus(safePath, false, false, false, "Invalid SMB path format");
      }
      const entry = await checkSmbPath(actor, source.key, type, safePath, credentials);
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
