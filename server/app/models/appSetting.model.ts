import { createCollection, Provider } from "yappio";
import { OcrAiSettings } from "@avvado/shared";

/**
 * As stored: `smbPassword` is sealed (see platform/secrets) and never leaves the server. Without one, the
 * environment's `AVVADO_SMB_PASSWORD` applies, unless an operator removed the password (`smbPasswordRemoved`).
 */
export type StoredOcrAiSettings = Omit<OcrAiSettings, "hasSmbPassword"> & {
  smbPassword?: string;
  smbPasswordRemoved?: boolean;
  key: string;
  createdAt: string;
  updatedAt: string;
};

const AppSettingModel = createCollection<StoredOcrAiSettings>("AppSetting").withSchema({
  key: { ...Provider.String, required: true, unique: true },
  ocrBridgeUrl: { ...Provider.String, required: true },
  ocrLanguages: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  aiProvider: { ...Provider.String, required: true },
  smbHost: { ...Provider.String, required: false },
  smbUsername: { ...Provider.String, required: false },
  smbPassword: { ...Provider.String, required: false },
  smbPasswordRemoved: { ...Provider.Boolean, required: false },
  documentRoot: { ...Provider.String, required: false },
  aiDailyLimit: { ...Provider.Number, required: false },
  aiRaisedDailyLimit: { ...Provider.Number, required: false },
  smbAllowedHosts: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: false,
    default: []
  },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type AppSettingRecord = Partial<StoredOcrAiSettings> & { _id?: unknown };
export default AppSettingModel;
