import { DocumentAnalysis } from "@avvado/shared";
import documentAnalysisModel, { DocumentAnalysisRecord } from "../../models/documentAnalysis.model";
import { toApiEntity } from "../../utils/toApiEntity";

export const documentAnalysisService = {
  async getById(ownerId: string, id: string) {
    const item = await documentAnalysisModel.model.findOne({ _id: id, ownerId }).lean();
    return item ? (toApiEntity(item as DocumentAnalysisRecord) as DocumentAnalysis) : null;
  },

  async getByProcessingJobId(ownerId: string, processingJobId: string) {
    const item = await documentAnalysisModel.model.findOne({ processingJobId, ownerId }).sort({ createdAt: -1 }).lean();
    return item ? (toApiEntity(item as DocumentAnalysisRecord) as DocumentAnalysis) : null;
  }
};
