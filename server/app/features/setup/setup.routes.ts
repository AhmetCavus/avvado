import { Router } from "express";
import { actorOf, ownerOf } from "../../platform/access";
import { setupService } from "./setup.service";
import { AiProvider, DocumentPathMode, OnboardingSubmitRequest } from "@avvado/shared";
import { isSmbPath, normalizeSmbPath } from "../../services/smbPath.service";

const isValidAiProvider = (value: unknown): value is AiProvider => value === "agent" || value === "mock";
const isValidPathMode = (value: unknown): value is DocumentPathMode => value === "local" || value === "smb";

function validatePayload(payload: unknown): payload is OnboardingSubmitRequest {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  const candidate = payload as OnboardingSubmitRequest;
  if (!Array.isArray(candidate.sources) || candidate.sources.length === 0) {
    throw new Error("At least one document source is required.");
  }

  for (const source of candidate.sources) {
    if (!source.inputPath?.trim() || !source.exportPath?.trim()) {
      throw new Error("Each source requires inputPath and exportPath.");
    }

    if (source.pathMode !== undefined && !isValidPathMode(source.pathMode)) {
      throw new Error("Invalid path mode. Use local or smb.");
    }

    const smbHost = candidate.settings?.smbHost;
    const hasSmbInputPath = isSmbPath(source.inputPath) || Boolean(normalizeSmbPath(source.inputPath, smbHost));
    const hasSmbExportPath = isSmbPath(source.exportPath) || Boolean(normalizeSmbPath(source.exportPath, smbHost));

    if ((hasSmbInputPath || hasSmbExportPath) && source.pathMode !== "smb") {
      throw new Error("SMB-style paths require SMB mode so they can be validated. Ingestion uses mounted local paths.");
    }

    if (source.pathMode === "smb") {
      if (!hasSmbInputPath || !hasSmbExportPath) {
        throw new Error(
          "SMB mode requires inputPath and exportPath in SMB format. You can use relative paths if SMB host is configured."
        );
      }

      const hasSourceCredentials = Boolean(source.smbUsername?.trim() && source.smbPassword?.trim());
      const hasGlobalCredentials = Boolean(candidate.settings?.smbUsername?.trim() && candidate.settings?.smbPassword?.trim());
      if (!hasSourceCredentials && !hasGlobalCredentials) {
        throw new Error("SMB sources require username and password in the shared SMB settings.");
      }
    }
  }

  if (!candidate.pipeline?.steps) {
    throw new Error("Pipeline profile is required.");
  }

  if (!candidate.settings?.ocrBridgeUrl?.trim()) {
    throw new Error("OCR Bridge URL is required.");
  }

  const confidence = candidate.pipeline.settings?.confidenceThreshold;
  if (typeof confidence !== "number" || confidence < 0 || confidence > 1) {
    throw new Error("Confidence threshold must be between 0 and 1.");
  }

  if (!isValidAiProvider(candidate.settings.aiProvider)) {
    throw new Error("AI provider must be agent or mock.");
  }

  return true;
}

export function createSetupRoutes() {
  const router = Router();

  router.get("/state", async (_, response) => {
    response.json(await setupService.getState());
  });

  router.get("/defaults", (_, response) => {
    response.json(setupService.defaults());
  });

  router.post("/test-paths", async (request, response) => {
    const payload = request.body;
    if (!payload || !Array.isArray(payload.sources)) {
      response.status(400).json({ message: "Invalid source payload." });
      return;
    }
    const result = await setupService.testPaths(actorOf(response), payload);
    response.json(result);
  });

  router.post("/complete", async (request, response) => {
    try {
      const payload = request.body as OnboardingSubmitRequest;
      validatePayload(payload);
      const result = await setupService.complete(ownerOf(response), payload);
      response.status(201).json(result);
    } catch (error) {
      if (error instanceof Error && error.message.includes("already completed")) {
        response.status(409).json({
          message: error.message
        });
        return;
      }

      response.status(400).json({
        message: error instanceof Error ? error.message : "Invalid onboarding payload."
      });
    }
  });

  return router;
}
