import { AppSetup } from "@avvado/shared";
import { createCollection, Provider } from "yappio";

const AppSetupModel = createCollection<AppSetup>("AppSetup").withSchema({
  key: { ...Provider.String, required: true, unique: true },
  setupCompleted: { ...Provider.Boolean, required: true, default: false },
  completedAt: { ...Provider.String, required: false },
  version: { ...Provider.Number, required: true, default: 1 },
  ingestionEnabled: { ...Provider.Boolean, required: true, default: false },
  documentRoot: { ...Provider.String, required: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type AppSetupRecord = AppSetup & { _id?: unknown };
export default AppSetupModel;
