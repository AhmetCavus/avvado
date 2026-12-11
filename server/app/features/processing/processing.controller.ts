import type { Request, Response } from "express";
import type { ProcessingJob } from "@avvado/shared";
import { ownerOf } from "../../platform/access";
import { found } from "../../platform/http";
import { processingService } from "./processing.service";

const JOB = "processing job";

export async function list(request: Request, response: Response) {
  const { status, sourceId, limit: limitRaw } = request.query;
  const limit = typeof limitRaw === "string" ? Number(limitRaw) : undefined;
  response.json(
    await processingService.list(ownerOf(response), {
      status: typeof status === "string" ? (status as ProcessingJob["status"]) : undefined,
      sourceId: typeof sourceId === "string" ? sourceId : undefined,
      limit: Number.isFinite(limit) ? limit : undefined
    })
  );
}

export async function detail(request: Request<{ id: string }>, response: Response) {
  response.json(found(await processingService.getDetail(ownerOf(response), request.params.id), JOB));
}

export async function analysis(request: Request<{ id: string }>, response: Response) {
  const item = found(await processingService.getDetail(ownerOf(response), request.params.id), JOB);
  response.json(found(item.analysis, "document analysis"));
}

export async function runAgain(request: Request<{ id: string }>, response: Response) {
  response.status(202).json(found(await processingService.runAgain(ownerOf(response), request.params.id), JOB));
}

export async function remove(request: Request<{ id: string }>, response: Response) {
  response.json(found(await processingService.remove(ownerOf(response), request.params.id), JOB));
}

export async function clearCompleted(_request: Request, response: Response) {
  response.json(await processingService.clearCompleted(ownerOf(response)));
}
