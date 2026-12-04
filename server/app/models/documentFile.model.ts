import { createCollection, Provider } from "yappio";

/** The PDF of an uploaded document. Kept apart so that lists of documents stay small. */
export type DocumentFile = { ownerId: string; documentId: string; content: Buffer };

export default createCollection<DocumentFile>("DocumentFile").withSchema({
  ownerId: { ...Provider.String, required: true },
  documentId: { ...Provider.String, required: true },
  content: { ...Provider.Buffer, required: true }
});
