import processingJobModel, { ProcessingJobRecord } from "../../models/processingJob.model";
import { ProcessingJob, ProcessingJobCreateInput, ProcessingJobDetailResponse, ProcessingJobListQuery, ProcessingListResponse } from "@avvado/shared";
import { toApiEntity } from "../../utils/toApiEntity";
import { documentAnalysisService } from "../document-analyses/documentAnalysis.service";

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

    const items = await cursor.lean();
    return {
      items: items.map((item: ProcessingJobRecord) =>
        toApiEntity(item) as ProcessingJob
      ),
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

    return {
      job,
      analysis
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

  async remove(ownerId: string, id: string) {
    const item = await processingJobModel.model.findOneAndDelete({ _id: id, ownerId }).lean();
    return item ? (toApiEntity(item as ProcessingJobRecord) as ProcessingJob) : null;
  },

  async clearCompleted(ownerId: string) {
    const result = await processingJobModel.model.deleteMany({ ownerId, status: { $in: ["completed", "skipped"] } });
    return { deleted: Number((result as { deletedCount?: number }).deletedCount ?? 0) };
  }
};
