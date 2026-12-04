import { Router } from "express";
import { knownId, ownerOf } from "../../platform/access";
import { documentAnalysisService } from "./documentAnalysis.service";

export function createDocumentAnalysisRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/:id", async (request, response) => {
    const analysis = await documentAnalysisService.getById(ownerOf(response), request.params.id);
    if (!analysis) {
      response.status(404).json({ message: "document analysis not found" });
      return;
    }
    response.json(analysis);
  });

  return router;
}
