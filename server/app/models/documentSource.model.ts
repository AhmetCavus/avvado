import { createCollection, Provider } from "yappio";
import { DocumentSource } from "@avvado/shared";

const DocumentSourceModel = createCollection<DocumentSource>("DocumentSource").withSchema({
  ownerId: { ...Provider.String, required: true },
  label: { ...Provider.String, required: true },
  key: { ...Provider.String, required: true, unique: true },
  inputPath: { ...Provider.String, required: true },
  exportPath: { ...Provider.String, required: true },
  errorPath: { ...Provider.String, required: false },
  processedPath: { ...Provider.String, required: false },
  documentType: { ...Provider.String, required: false },
  cabinet: { ...Provider.String, required: false },
  baseTags: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  enabled: { ...Provider.Boolean, required: true, default: true },
  monitoringEnabled: { ...Provider.Boolean, required: true, default: false },
  pathMode: { ...Provider.String, required: false },
  smbUsername: { ...Provider.String, required: false },
  smbPassword: { ...Provider.String, required: false },
  pipelineProfileId: { ...Provider.String, required: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type DocumentSourceRecord = DocumentSource & { _id?: unknown };
export default DocumentSourceModel;
