import type { Request, Response } from "express";
import type { OnboardingSubmitRequest } from "@avvado/shared";
import { actorOf, ownerOf } from "../../platform/access";
import { asBadRequest, HttpError } from "../../platform/http";
import { setupService } from "./setup.service";
import { validatePayload } from "./setup.validation";

export async function state(_request: Request, response: Response) {
  response.json(await setupService.getState());
}

export function defaults(_request: Request, response: Response) {
  response.json(setupService.defaults());
}

export async function testPaths(request: Request, response: Response) {
  const payload = request.body;
  if (!payload || !Array.isArray(payload.sources)) {
    throw new HttpError(400, "Invalid source payload.");
  }
  response.json(await setupService.testPaths(actorOf(response), payload));
}

export async function complete(request: Request, response: Response) {
  const payload = request.body as OnboardingSubmitRequest;
  const result = await asBadRequest(async () => {
    validatePayload(payload);
    try {
      return await setupService.complete(ownerOf(response), payload);
    } catch (error) {
      if (error instanceof Error && error.message.includes("already completed")) {
        throw new HttpError(409, error.message);
      }
      throw error;
    }
  }, "Invalid onboarding payload.");
  response.status(201).json(result);
}
