import { Document } from "@avvado/shared";
import { createCollection, Provider } from "yappio";

const DocumentModel = createCollection<Document>("Document").withSchema({
  ownerId: { ...Provider.String, required: true },
  title: { ...Provider.String, required: true },
  originalFilename: { ...Provider.String, required: true },
  generatedFilename: { ...Provider.String, required: false },
  sourcePath: { ...Provider.String, required: false },
  importPath: { ...Provider.String, required: false },
  dmsProvider: { ...Provider.String, required: false },
  dmsDocumentId: { ...Provider.String, required: false },
  documentType: { ...Provider.String, required: false },
  cabinet: { ...Provider.String, required: false },
  tags: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  metadata: {
    ...Provider.Mixed,
    required: true,
    default: {}
  },
  status: {
    ...Provider.Select,
    required: true,
    enum: ["pending", "processing", "waiting_ai", "imported", "needs_review", "failed", "archived"],
    default: "pending"
  },
  hasFile: { ...Provider.Boolean, required: true, default: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type { Document };
export type DocumentRecord = Document & { _id?: unknown };
export default DocumentModel;
