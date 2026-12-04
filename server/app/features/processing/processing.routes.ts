import { Router } from "express";
import { knownId, ownerOf } from "../../platform/access";
import { processingService } from "./processing.service";

export function createProcessingRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", async (request, response) => {
    const limitRaw = request.query.limit;
    const limit = typeof limitRaw === "string" ? Number(limitRaw) : undefined;
    response.json(
      await processingService.list(ownerOf(response), {
        status: typeof request.query.status === "string" ? request.query.status as any : undefined,
        sourceId: typeof request.query.sourceId === "string" ? request.query.sourceId : undefined,
        limit: Number.isFinite(limit) ? limit : undefined
      })
    );
  });

  router.get("/:id", async (request, response) => {
    const item = await processingService.getDetail(ownerOf(response), request.params.id);
    if (!item) {
      response.status(404).json({ message: "processing job not found" });
      return;
    }
    response.json(item);
  });

  router.get("/:id/analysis", async (request, response) => {
    const item = await processingService.getDetail(ownerOf(response), request.params.id);
    if (!item) {
      response.status(404).json({ message: "processing job not found" });
      return;
    }
    if (!item.analysis) {
      response.status(404).json({ message: "document analysis not found" });
      return;
    }
    response.json(item.analysis);
  });

  router.delete("/:id", async (request, response) => {
    const item = await processingService.remove(ownerOf(response), request.params.id);
    if (!item) {
      response.status(404).json({ message: "processing job not found" });
      return;
    }
    response.json(item);
  });

  router.post("/clear-completed", async (_, response) => {
    response.json(await processingService.clearCompleted(ownerOf(response)));
  });

  return router;
}
