import { Router } from "express";
import { folderWatchService } from "../ingestion/folderWatchRegistry";
import { settingsService } from "./settings.service";
import { waitingAnalysisWorker } from "../ai-usage/waitingAnalysisWorker";

export function createSettingsRoutes() {
  const router = Router();

  router.get("/", async (_, response) => {
    const settings = await settingsService.getSettings();
    response.json(settings);
  });

  router.put("/", async (request, response) => {
    try {
      const payload = request.body;
      const settings = await settingsService.saveSettings(payload);
      // Changed limits may let waiting documents go on today.
      void waitingAnalysisWorker.trigger();
      response.json(settings);
    } catch (error) {
      response.status(400).json({
        message: error instanceof Error ? error.message : "Unable to save settings."
      });
    }
  });

  router.post("/reset", async (request, response) => {
    try {
      const payload = request.body;
      const confirmation = String(payload?.confirmation ?? "").trim();
      const state = await settingsService.resetSetup(confirmation);
      folderWatchService.stop();
      response.json(state);
    } catch (error) {
      response.status(400).json({
        message: error instanceof Error ? error.message : "Unable to reset onboarding state."
      });
    }
  });

  return router;
}
