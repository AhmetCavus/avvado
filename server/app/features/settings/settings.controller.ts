import type { Request, Response } from "express";
import { asBadRequest } from "../../platform/http";
import { waitingAnalysisWorker } from "../ai-usage/waitingAnalysisWorker";
import { folderWatchService } from "../ingestion/folderWatchRegistry";
import { settingsService } from "./settings.service";

export async function get(_request: Request, response: Response) {
  response.json(await settingsService.getSettings());
}

export async function save(request: Request, response: Response) {
  const settings = await asBadRequest(() => settingsService.saveSettings(request.body), "Unable to save settings.");
  // Changed limits, or AI turned back on, may let waiting documents go on today.
  void waitingAnalysisWorker.trigger();
  response.json(settings);
}

export async function reset(request: Request, response: Response) {
  const confirmation = String(request.body?.confirmation ?? "").trim();
  const state = await asBadRequest(() => settingsService.resetSetup(confirmation), "Unable to reset onboarding state.");
  folderWatchService.stop();
  response.json(state);
}
