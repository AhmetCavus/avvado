import { raw, Router, type RequestHandler } from "express";
import { knownId, ownerOf } from "../../platform/access";
import { RateLimiter } from "../../platform/rateLimit";
import { logger } from "../../utils/logger";
import { DocumentIngestionProcessor } from "../ingestion/DocumentIngestionProcessor";
import { documentService } from "./document.service";

// Anyone can register, and every upload costs storage and the agent's time.
const MAX_FILE = "10mb";
const MAX_DOCUMENTS = 100;
const uploadsPerDay = new RateLimiter(20, 24 * 60 * 60 * 1000);

const processor = new DocumentIngestionProcessor();
/** Uploads are read one after the other, so a burst does not overload the agent. */
let queue: Promise<void> = Promise.resolve();

/** Runs before the body is read. */
const withinLimits: RequestHandler = async (_, response, next) => {
  const ownerId = ownerOf(response);
  if ((await documentService.count(ownerId)) >= MAX_DOCUMENTS) {
    response.status(409).json({ message: `Your archive is full (${MAX_DOCUMENTS} documents). Delete some first.` });
    return;
  }
  if (!uploadsPerDay.allow(ownerId)) {
    response.status(429).json({ message: "You have reached today's upload limit. Please try again tomorrow." });
    return;
  }
  next();
};

export function createDocumentRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", async (_, response) => {
    response.json(await documentService.list(ownerOf(response)));
  });

  router.post("/", withinLimits, raw({ type: "application/pdf", limit: MAX_FILE }), async (request, response) => {
    const content: unknown = request.body;
    if (!Buffer.isBuffer(content) || !content.subarray(0, 1024).includes("%PDF-")) {
      response.status(400).json({ message: "Only PDF files can be added." });
      return;
    }
    const name = typeof request.query.name === "string" ? request.query.name : "";
    const fileName = name.replace(/[\x00-\x1f\x7f/\\]/g, "").trim().slice(0, 200) || "document.pdf";
    const document = await documentService.upload(ownerOf(response), fileName, content);
    queue = queue
      .then(() => processor.process(document))
      .catch((error) => logger.error("Reading an upload failed", error instanceof Error ? error.message : "unknown"));
    response.status(202).json(document);
  });

  router.get("/:id", async (request, response) => {
    const detail = await documentService.getDetail(ownerOf(response), request.params.id);
    if (!detail) {
      response.status(404).json({ message: "document not found" });
      return;
    }
    response.json(detail);
  });

  router.get("/:id/file", async (request, response) => {
    const content = await documentService.getFile(ownerOf(response), request.params.id);
    if (!content) {
      response.status(404).json({ message: "file not found" });
      return;
    }
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.attachment("document.pdf").type("application/pdf").send(content);
  });

  router.delete("/:id", async (request, response) => {
    if (!(await documentService.remove(ownerOf(response), request.params.id))) {
      response.status(404).json({ message: "document not found" });
      return;
    }
    response.json({ deleted: true });
  });

  return router;
}
