import { requestJson } from "@/integration/yappioClient";
import type { OnboardingDefaults, OnboardingSubmitRequest } from "@avvado/shared";
import type { TestPathEntry, TestPathsPayload, OnboardingStateResponse } from "@avvado/shared";
import { clientRoutes } from "@/integration/yappioClient";

const setupBase = clientRoutes?.setup ?? "";

interface OnboardingCompletionResponse {
  setup: {
    setupCompleted: boolean;
    completedAt?: string;
    version: number;
    ingestionEnabled: boolean;
    sourcesCount: number;
    pipelineEnabledSteps?: number;
  };
}

export async function fetchSetupState(): Promise<OnboardingStateResponse> {
  return requestJson<OnboardingStateResponse>(`${setupBase}/state`);
}

export async function fetchSetupDefaults(): Promise<OnboardingDefaults> {
  return requestJson<OnboardingDefaults>(`${setupBase}/defaults`);
}

export async function testSourcePaths(payload: TestPathsPayload): Promise<TestPathEntry[]> {
  return requestJson<TestPathEntry[]>(`${setupBase}/test-paths`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function completeSetup(payload: OnboardingSubmitRequest): Promise<OnboardingCompletionResponse> {
  return requestJson<OnboardingCompletionResponse>(`${setupBase}/complete`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
