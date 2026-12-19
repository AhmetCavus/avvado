import type {
  Document,
  DocumentAnalysis,
  DocumentDetailResponse,
  DocumentListResponse,
  DocumentSource,
  DocumentTodo,
  ProcessingJob
} from "@avvado/shared";
import { access, constants } from "node:fs/promises";
import documentModel from "../../models/document.model";
import documentAnalysisModel from "../../models/documentAnalysis.model";
import documentFileModel from "../../models/documentFile.model";
import documentTodoModel from "../../models/documentTodo.model";
import documentSourceModel from "../../models/documentSource.model";
import processingJobModel from "../../models/processingJob.model";
import { HttpError } from "../../platform/http";
import { enqueueProcessing } from "../ingestion/processingQueue";
import { toApiEntity } from "../../utils/toApiEntity";

const ACTIVE = ["pending", "running"];

/** Loaded on first use: the processor itself uses this service. */
let processorInstance: { process(document: Document, source?: DocumentSource, options?: { jobId?: string }): Promise<void> } | null =
  null;
const processor = async () => {
  if (!processorInstance) {
    const { DocumentIngestionProcessor } = await import("../ingestion/DocumentIngestionProcessor");
    processorInstance = new DocumentIngestionProcessor();
  }
  return processorInstance;
};

/** Lets tests read documents without the OCR bridge. */
export const setReanalysisProcessor = (instance: typeof processorInstance) => {
  processorInstance = instance;
};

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

  /** Whether the file to read is still there: the stored upload, or the file in its source folder. */
  async fileAvailable(ownerId: string, document: Pick<Document, "id" | "sourcePath">): Promise<boolean> {
    if (!document.sourcePath) {
      return Boolean(await documentFileModel.model.exists({ ownerId, documentId: document.id }));
    }
    try {
      await access(document.sourcePath, constants.R_OK);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Reads a document again: text extraction, then AI analysis within the daily limit, like a first run. Continues
   * `jobId`, else the document's latest job, else a new one. Throws 409 when the document is gone, its file is
   * missing, or it is already queued or being read.
   */
  async reanalyze(ownerId: string, documentId: string, { jobId }: { jobId?: string } = {}): Promise<ProcessingJob> {
    const record = await documentModel.model.findOne({ _id: documentId, ownerId }).lean();
    if (!record) {
      throw new HttpError(409, "The document was deleted.");
    }
    const document = toApiEntity(record) as Document;
    if (!(await this.fileAvailable(ownerId, document))) {
      throw new HttpError(409, "The file is no longer available.");
    }
    const now = new Date().toISOString();
    // The claim is one update on the document, so of two requests for one document only one gets past it, whichever
    // of its jobs they name. A document being read already has the status "processing".
    const claimed = await documentModel.model
      .findOneAndUpdate({ _id: documentId, ownerId, status: { $ne: "processing" } }, { $set: { status: "processing", updatedAt: now } })
      .lean();
    if (!claimed) {
      throw new HttpError(409, "This document is already being read.");
    }
    const release = () =>
      documentModel.model.updateOne({ _id: documentId, ownerId }, { $set: { status: (claimed as Document).status, updatedAt: now } });
    try {
      // The waiting worker reads documents without setting "processing"; its job shows that it is busy.
      if (await processingJobModel.model.exists({ ownerId, documentId, status: { $in: ACTIVE } })) {
        throw new HttpError(409, "This document is already being read.");
      }
      return await this.startReading(ownerId, document, jobId, now);
    } catch (error) {
      await release();
      throw error;
    }
  },

  /** Puts a claimed document in the queue under `jobId`, its latest job, or a new one. */
  async startReading(ownerId: string, document: Document, jobId: string | undefined, now: string): Promise<ProcessingJob> {
    const documentId = document.id;
    const latest = jobId
      ? null
      : await processingJobModel.model.findOne({ ownerId, documentId }).sort({ createdAt: -1 }).lean();
    const targetId = jobId ?? (latest ? String((latest as { _id: unknown })._id) : undefined);
    let job: ProcessingJob;
    if (targetId) {
      // Only one request can move the job out of a finished state, so two quick presses read the document once.
      const reset = await processingJobModel.model
        .findOneAndUpdate(
          { _id: targetId, ownerId, status: { $nin: ACTIVE } },
          {
            $set: { status: "pending", logs: ["Run again requested"], updatedAt: now },
            $unset: { warnings: 1, finishedAt: 1, analysisId: 1, errorMessage: 1, startedAt: 1 }
          },
          { new: true }
        )
        .lean();
      if (!reset) {
        throw new HttpError(409, "This document is already being read.");
      }
      job = toApiEntity(reset) as ProcessingJob;
    } else {
      const created = await processingJobModel.model.create({
        ownerId,
        documentId,
        type: "ocr_extract",
        status: "pending",
        fileName: document.originalFilename,
        filePath: document.sourcePath,
        detectedAt: now,
        logs: ["Run again requested"],
        createdAt: now,
        updatedAt: now
      });
      job = toApiEntity("toObject" in created ? created.toObject() : created) as ProcessingJob;
    }

    const source = job.sourceId
      ? ((toApiEntity(await documentSourceModel.model.findOne({ _id: job.sourceId, ownerId }).lean()) as DocumentSource | null) ??
        undefined)
      : undefined;
    const reader = await processor();
    void enqueueProcessing("Reading a document again", () => reader.process(document, source, { jobId: job.id }));
    return job;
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
