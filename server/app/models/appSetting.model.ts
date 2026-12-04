import { createCollection, Provider } from "yappio";
import { OcrAiSettings } from "@avvado/shared";

const AppSettingModel = createCollection<OcrAiSettings & { key: string; createdAt: string; updatedAt: string }>("AppSetting").withSchema({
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
  documentRoot: { ...Provider.String, required: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type AppSettingRecord = OcrAiSettings & { _id?: unknown; key?: string; createdAt?: string; updatedAt?: string };
export default AppSettingModel;
