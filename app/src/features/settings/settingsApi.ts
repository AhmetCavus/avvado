import type { OcrAiSettings } from "@avvado/shared";
import { requestJson, clientRoutes } from "@/integration/yappioClient";
import type { OnboardingStateResponse } from "@avvado/shared";

export type EditableSettingsPayload = OcrAiSettings;

export async function fetchSettings() {
  return requestJson<EditableSettingsPayload>(clientRoutes.settings);
}

export async function saveSettings(payload: EditableSettingsPayload) {
  return requestJson<EditableSettingsPayload>(clientRoutes.settings, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export async function resetSetup(confirmation: string) {
  return requestJson<OnboardingStateResponse>(`${clientRoutes.settings}/reset`, {
    method: "POST",
    body: JSON.stringify({ confirmation })
  });
}
