import type { Model } from "mongoose";
import aiUsageModel from "../models/aiUsage.model";
import capabilityGrantModel from "../models/capabilityGrant.model";
import capabilityRequestModel from "../models/capabilityRequest.model";
import documentModel from "../models/document.model";
import documentAnalysisModel from "../models/documentAnalysis.model";
import documentFileModel from "../models/documentFile.model";
import documentSourceModel from "../models/documentSource.model";
import documentTodoModel from "../models/documentTodo.model";
import knownAccountModel from "../models/knownAccount.model";
import processingJobModel from "../models/processingJob.model";
import { folderWatchService } from "../features/ingestion/folderWatchRegistry";

type OwnedCollection = { model: Model<{ ownerId: string }> };

/** Every collection whose records carry `ownerId`; a test fails when one is missing. */
export const OWNED_COLLECTIONS = [
  aiUsageModel,
  capabilityGrantModel,
  capabilityRequestModel,
  documentModel,
  documentAnalysisModel,
  documentFileModel,
  documentSourceModel,
  documentTodoModel,
  knownAccountModel,
  processingJobModel
] as unknown as readonly OwnedCollection[];

/** Removes everything a person has in avvado. Safe to run again. */
export async function deleteOwnedRecords(ownerId: string): Promise<void> {
  const sources = await documentSourceModel.model.find({ ownerId }).lean();
  sources.forEach((source) => folderWatchService.stopSource(String((source as { _id?: unknown })._id)));
  await Promise.all(OWNED_COLLECTIONS.map(({ model }) => model.deleteMany({ ownerId })));
}
