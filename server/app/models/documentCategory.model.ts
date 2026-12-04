import { createCollection, Provider } from "yappio";
import { DocumentCategory } from "@avvado/shared";

const DocumentCategoryModel = createCollection<DocumentCategory>("DocumentCategory").withSchema({
  key: { ...Provider.String, required: true, unique: true },
  label: { ...Provider.String, required: true },
  folderName: { ...Provider.String, required: true },
  scanInboxPath: { ...Provider.String, required: true },
  importPath: { ...Provider.String, required: false },
  documentType: { ...Provider.String, required: false },
  cabinet: { ...Provider.String, required: false },
  baseTags: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  enabled: { ...Provider.Boolean, required: true, default: true },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type { DocumentCategory };
export type DocumentCategoryRecord = DocumentCategory & { _id?: unknown };
export default DocumentCategoryModel;
