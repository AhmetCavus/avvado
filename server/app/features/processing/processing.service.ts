import documentModel from "../../models/document.model";
import processingJobModel, { ProcessingJobRecord } from "../../models/processingJob.model";
import { ProcessingJob, ProcessingJobCreateInput, ProcessingJobDetailResponse, ProcessingJobListQuery, ProcessingListResponse } from "@avvado/shared";
import { toApiEntity } from "../../utils/toApiEntity";
import { documentAnalysisService } from "../document-analyses/documentAnalysis.service";
import { documentService } from "../documents/document.service";
import { HttpError } from "../../platform/http";

export const processingService = {
  async list(ownerId: string, query: ProcessingJobListQuery = {}): Promise<ProcessingListResponse> {
    const filter: Record<string, unknown> = { ownerId };
    if (query.status) {
      filter.status = query.status;
    }
    if (query.sourceId) {
      filter.sourceId = query.sourceId;
    }

    const cursor = processingJobModel.model.find(filter).sort({ createdAt: -1 });
    if (query.limit && Number.isFinite(query.limit) && query.limit > 0) {
      cursor.limit(query.limit);
    }

    const items = (await cursor.lean()).map((item: ProcessingJobRecord) => toApiEntity(item) as ProcessingJob);
    const documentIds = [...new Set(items.map((job) => job.documentId).filter((id): id is string => Boolean(id)))];
    const existing = documentIds.length
      ? await documentModel.model.find({ ownerId, _id: { $in: documentIds } }).select({ _id: 1 }).lean()
      : [];
    const kept = new Set(existing.map((doc) => String((doc as { _id: unknown })._id)));
    return {
      items: items.map((job) => ({ ...job, documentExists: Boolean(job.documentId && kept.has(job.documentId)) })),
      total: items.length
    };
  },

  async create(input: ProcessingJobCreateInput) {
    const now = new Date().toISOString();
    const created = await processingJobModel.model.create({
      ...input,
      status: input.status ?? "pending",
      detectedAt: input.detectedAt ?? now,
      logs: input.logs?.length ? input.logs : ["created"],
      createdAt: now,
      updatedAt: now
    });
    const payload = created && "toObject" in created ? created.toObject() : created;
    return toApiEntity(payload as ProcessingJobRecord) as ProcessingJob;
  },

  async getById(ownerId: string, id: string) {
    const item = await processingJobModel.model.findOne({ _id: id, ownerId }).lean();
    return item ? (toApiEntity(item as ProcessingJobRecord) as ProcessingJob) : null;
  },

  async getDetail(ownerId: string, id: string): Promise<ProcessingJobDetailResponse | null> {
    const job = await this.getById(ownerId, id);
    if (!job) {
      return null;
    }

    const analysis = job.analysisId
      ? await documentAnalysisService.getById(ownerId, job.analysisId)
      : await documentAnalysisService.getByProcessingJobId(ownerId, job.id);

    const documentExists = job.documentId ? await documentService.exists(ownerId, job.documentId) : false;
    return {
      job,
      analysis,
      documentExists
    };
  },

  async update(id: string, patch: Partial<ProcessingJob>) {
    const item = await processingJobModel.model
      .findByIdAndUpdate(
        id,
        { ...patch, updatedAt: new Date().toISOString() },
        { new: true }
      )
      .lean();
    if (!item) {
      return null;
    }
    return toApiEntity(item as ProcessingJobRecord) as ProcessingJob;
  },

  /** Reads the job's document again under the same job. Null when the job is not the owner's. */
  async runAgain(ownerId: string, id: string): Promise<ProcessingJob | null> {
    const job = await this.getById(ownerId, id);
    if (!job) {
      return null;
    }
    if (!job.documentId) {
      throw new HttpError(409, "The document was deleted.");
    }
    return documentService.reanalyze(ownerId, job.documentId, { jobId: job.id });
  },

  async remove(ownerId: string, id: string) {
    const item = await processingJobModel.model.findOneAndDelete({ _id: id, ownerId }).lean();
    return item ? (toApiEntity(item as ProcessingJobRecord) as ProcessingJob) : null;
  },

  async clearCompleted(ownerId: string) {
    const result = await processingJobModel.model.deleteMany({ ownerId, status: { $in: ["completed", "skipped"] } });
    return { deleted: Number((result as { deletedCount?: number }).deletedCount ?? 0) };
  }
};
