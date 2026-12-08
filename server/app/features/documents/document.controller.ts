import type { NextFunction, Request, Response } from "express";
import { ownerOf } from "../../platform/access";
import { found, HttpError } from "../../platform/http";
import { RateLimiter } from "../../platform/rateLimit";
import { DocumentIngestionProcessor } from "../ingestion/DocumentIngestionProcessor";
import { enqueueProcessing } from "../ingestion/processingQueue";
import { documentService } from "./document.service";

// Anyone can register, and every upload costs storage and the agent's time.
const MAX_DOCUMENTS = 100;
const uploadsPerDay = new RateLimiter(20, 24 * 60 * 60 * 1000);

const processor = new DocumentIngestionProcessor();

export async function list(_request: Request, response: Response) {
  response.json(await documentService.list(ownerOf(response)));
}

/** Runs before the body is read. */
export async function withinLimits(_request: Request, response: Response, next: NextFunction) {
  const ownerId = ownerOf(response);
  if ((await documentService.count(ownerId)) >= MAX_DOCUMENTS) {
    throw new HttpError(409, `Your archive is full (${MAX_DOCUMENTS} documents). Delete some first.`);
  }
  if (!uploadsPerDay.allow(ownerId)) {
    throw new HttpError(429, "You have reached today's upload limit. Please try again tomorrow.");
  }
  next();
}

export async function upload(request: Request, response: Response) {
  const content: unknown = request.body;
  if (!Buffer.isBuffer(content) || !content.subarray(0, 1024).includes("%PDF-")) {
    throw new HttpError(400, "Only PDF files can be added.");
  }
  const name = typeof request.query.name === "string" ? request.query.name : "";
  const fileName = name.replace(/[\x00-\x1f\x7f/\\]/g, "").trim().slice(0, 200) || "document.pdf";
  const document = await documentService.upload(ownerOf(response), fileName, content);
  void enqueueProcessing("Reading an upload", () => processor.process(document));
  response.status(202).json(document);
}

export async function detail(request: Request<{ id: string }>, response: Response) {
  response.json(found(await documentService.getDetail(ownerOf(response), request.params.id), "document"));
}

export async function file(request: Request<{ id: string }>, response: Response) {
  const content = found(await documentService.getFile(ownerOf(response), request.params.id), "file");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.attachment("document.pdf").type("application/pdf").send(content);
}

export async function remove(request: Request<{ id: string }>, response: Response) {
  found(await documentService.remove(ownerOf(response), request.params.id), "document");
  response.json({ deleted: true });
}
