import type {
  Document,
  DocumentAnalysis,
  DocumentDetailResponse,
  DocumentListResponse,
  DocumentSource,
  DocumentTodo
} from "@avvado/shared";
import documentModel from "../../models/document.model";
import documentAnalysisModel from "../../models/documentAnalysis.model";
import documentFileModel from "../../models/documentFile.model";
import documentTodoModel from "../../models/documentTodo.model";
import processingJobModel from "../../models/processingJob.model";
import { toApiEntity } from "../../utils/toApiEntity";

type NewDocument = { ownerId: string; fileName: string; hasFile?: boolean; filePath?: string; source?: DocumentSource };

export const documentService = {
  async list(ownerId: string): Promise<DocumentListResponse> {
    const items = await documentModel.model.find({ ownerId }).sort({ createdAt: -1 }).lean();
    return { items: items.map((item) => toApiEntity(item) as Document), total: items.length };
  },

  count: (ownerId: string) => documentModel.model.countDocuments({ ownerId }),

  async getDetail(ownerId: string, id: string): Promise<DocumentDetailResponse | null> {
    const document = await documentModel.model.findOne({ _id: id, ownerId }).lean();
    if (!document) {
      return null;
    }
    const [analysis, todos] = await Promise.all([
      documentAnalysisModel.model.findOne({ documentId: id, ownerId }).lean(),
      documentTodoModel.model.find({ documentId: id, ownerId }).lean()
    ]);
    return {
      document: toApiEntity(document) as Document,
      analysis: toApiEntity(analysis) as DocumentAnalysis | null,
      todos: todos.map((todo) => toApiEntity(todo) as DocumentTodo)
    };
  },

  /** The record a new PDF starts with. A folder file that changed keeps the record it had. */
  async receive({ ownerId, fileName, filePath, hasFile = false, source }: NewDocument): Promise<Document> {
    const now = new Date().toISOString();
    if (filePath) {
      const known = await documentModel.model
        .findOneAndUpdate({ ownerId, sourcePath: filePath }, { status: "processing", updatedAt: now }, { new: true })
        .lean();
      if (known) {
        return toApiEntity(known) as Document;
      }
    }
    const created = await documentModel.model.create({
      ownerId,
      title: fileName.replace(/\.pdf$/i, "") || fileName,
      originalFilename: fileName,
      sourcePath: filePath,
      documentType: source?.documentType,
      cabinet: source?.cabinet,
      tags: source?.baseTags ?? [],
      metadata: {},
      status: "processing",
      hasFile,
      createdAt: now,
      updatedAt: now
    } as Omit<Document, "id">);
    return toApiEntity(created.toObject()) as Document;
  },

  async upload(ownerId: string, fileName: string, content: Buffer): Promise<Document> {
    const document = await this.receive({ ownerId, fileName, hasFile: true });
    try {
      await documentFileModel.model.create({ ownerId, documentId: document.id, content });
    } catch (error) {
      await this.remove(ownerId, document.id);
      throw error;
    }
    return document;
  },

  async getFile(ownerId: string, documentId: string): Promise<Buffer | null> {
    const file = await documentFileModel.model.findOne({ ownerId, documentId });
    return file ? file.content : null;
  },

  async update(ownerId: string, id: string, patch: Partial<Document>) {
    await documentModel.model.updateOne({ _id: id, ownerId }, { $set: { ...patch, updatedAt: new Date().toISOString() } });
  },

  exists: async (ownerId: string, id: string) => Boolean(await documentModel.model.exists({ _id: id, ownerId })),

  /** Removes the document and everything made from it. Files in folder sources stay where they are. */
  async remove(ownerId: string, id: string): Promise<boolean> {
    const { deletedCount } = await documentModel.model.deleteOne({ _id: id, ownerId });
    await Promise.all(
      [documentAnalysisModel, documentFileModel, documentTodoModel, processingJobModel].map((collection) =>
        (collection as typeof documentTodoModel).model.deleteMany({ documentId: id, ownerId })
      )
    );
    return deletedCount > 0;
  },

  /**
   * Work that a restart cut off will not go on by itself. Documents waiting for AI (`waiting_ai`) are not
   * touched: their text is kept, and the waiting worker picks them up again.
   */
  async failInterrupted() {
    await Promise.all([
      documentModel.model.updateMany({ status: "processing" }, { $set: { status: "failed" } }),
      processingJobModel.model.updateMany(
        { status: { $in: ["pending", "running"] } },
        { $set: { status: "failed", errorMessage: "The server restarted while reading this document." } }
      )
    ]);
  }
};
