import { Router } from "express";
import { actorOf, knownId, ownerOf } from "../../platform/access";
import { documentSourceService } from "./documentSource.service";

export function createDocumentSourceRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", async (_, response) => {
    response.json(await documentSourceService.list(ownerOf(response)));
  });

  router.get("/:id", async (request, response) => {
    const item = await documentSourceService.getById(ownerOf(response), request.params.id);
    if (!item) {
      response.status(404).json({ message: "document source not found" });
      return;
    }
    response.json(item);
  });

  router.post("/", async (request, response) => {
    try {
      const created = await documentSourceService.create(ownerOf(response), request.body);
      response.status(201).json(created);
    } catch (error) {
      response.status(400).json({ message: error instanceof Error ? error.message : "Unable to create document source." });
    }
  });

  router.put("/:id", async (request, response) => {
    try {
      const updated = await documentSourceService.update(ownerOf(response), request.params.id, request.body);
      if (!updated) {
        response.status(404).json({ message: "document source not found" });
        return;
      }
      response.json(updated);
    } catch (error) {
      response.status(400).json({ message: error instanceof Error ? error.message : "Unable to update document source." });
    }
  });

  router.delete("/:id", async (request, response) => {
    const deleted = await documentSourceService.remove(ownerOf(response), request.params.id);
    if (!deleted) {
      response.status(404).json({ message: "document source not found" });
      return;
    }
    response.json(deleted);
  });

  router.post("/:id/test-paths", async (request, response) => {
    const result = await documentSourceService.testPaths(actorOf(response), request.params.id);
    if (!result) {
      response.status(404).json({ message: "document source not found" });
      return;
    }
    response.json(result);
  });

  router.post("/:id/enable-monitoring", async (request, response) => {
    const updated = await documentSourceService.setMonitoring(ownerOf(response), request.params.id, true);
    if (!updated) {
      response.status(404).json({ message: "document source not found" });
      return;
    }
    response.json(updated);
  });

  router.post("/:id/disable-monitoring", async (request, response) => {
    const updated = await documentSourceService.setMonitoring(ownerOf(response), request.params.id, false);
    if (!updated) {
      response.status(404).json({ message: "document source not found" });
      return;
    }
    response.json(updated);
  });

  return router;
}
