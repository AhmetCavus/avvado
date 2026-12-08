import type { DocumentSource, OcrAiSettings } from "@avvado/shared";
import appSettingModel, { type AppSettingRecord } from "../models/appSetting.model";
import documentSourceModel, { type DocumentSourceRecord } from "../models/documentSource.model";
import type { Actor } from "../platform/access";
import { openOptional } from "../platform/secrets";
import { toApiEntity } from "../utils/toApiEntity";

export const APP_SETTING_KEY = "ocr-ai";

/** A source as the API shows it: whether a password is set, never the password. */
export function toApiSource(record: DocumentSourceRecord | null | undefined): DocumentSource | null {
  const entity = toApiEntity(record ?? null);
  if (!entity) {
    return null;
  }
  const { smbPassword, ...rest } = entity as typeof entity & { smbPassword?: string };
  return { ...(rest as unknown as Omit<DocumentSource, "hasSmbPassword">), hasSmbPassword: Boolean(smbPassword) };
}

/** Settings as the API shows them: whether a shared password is set, never the password. */
export function toApiSettings(
  record: Omit<AppSettingRecord, "_id" | "key" | "createdAt" | "updatedAt">,
  fallbackPassword?: string
): Pick<OcrAiSettings, "smbHost" | "smbUsername" | "hasSmbPassword"> {
  return {
    smbHost: record.smbHost,
    smbUsername: record.smbUsername,
    hasSmbPassword: Boolean(record.smbPassword ?? fallbackPassword)
  };
}

/** The environment's shared password, which applies while none is stored and nobody removed it. */
export const environmentSmbPassword = (record: Pick<AppSettingRecord, "smbPasswordRemoved"> | null): string | undefined =>
  record?.smbPasswordRemoved ? undefined : process.env.AVVADO_SMB_PASSWORD || undefined;

export type SmbCredentials = {
  smbHost?: string;
  smbUsername?: string;
  smbPassword?: string;
};

/**
 * The installation's shared SMB settings, with the password opened. Only for SMB calls made on behalf of
 * operators; never send the result to a client.
 */
export async function loadSharedSmbCredentials(): Promise<SmbCredentials> {
  const record = (await appSettingModel.model.findOne({ key: APP_SETTING_KEY }).lean()) as AppSettingRecord | null;
  if (!record) {
    return {
      smbHost: process.env.AVVADO_SMB_HOST,
      smbUsername: process.env.AVVADO_SMB_USERNAME,
      smbPassword: process.env.AVVADO_SMB_PASSWORD
    };
  }
  return {
    smbHost: record.smbHost,
    smbUsername: record.smbUsername,
    smbPassword: openOptional(record.smbPassword) ?? environmentSmbPassword(record)
  };
}

/** A source's own SMB credentials, with the password opened. Never send the result to a client. */
export async function loadSourceSmbCredentials(ownerId: string, sourceId: string): Promise<SmbCredentials> {
  const record = (await documentSourceModel.model
    .findOne({ _id: sourceId, ownerId })
    .select({ smbUsername: 1, smbPassword: 1 })
    .lean()) as DocumentSourceRecord | null;
  return {
    smbUsername: record?.smbUsername,
    smbPassword: openOptional(record?.smbPassword)
  };
}

/**
 * The credentials an SMB call for this source may use, with the password opened. Operators fall back to the
 * installation's shared host and credentials; everyone else uses only what they entered for the source.
 */
export async function resolveSmbCredentials(
  actor: Actor,
  source: { ownerId: string; id: string }
): Promise<SmbCredentials> {
  const own = await loadSourceSmbCredentials(source.ownerId, source.id);
  if (!actor.isOperator) {
    return own;
  }
  const shared = await loadSharedSmbCredentials();
  return {
    smbHost: shared.smbHost,
    smbUsername: own.smbUsername ?? shared.smbUsername,
    smbPassword: own.smbPassword ?? shared.smbPassword
  };
}
