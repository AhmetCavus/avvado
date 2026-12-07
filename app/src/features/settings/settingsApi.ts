import type { OcrAiSettings, OcrAiSettingsInput } from "@avvado/shared";
import { requestJson, clientRoutes } from "@/integration/yappioClient";
import type { OnboardingStateResponse } from "@avvado/shared";

export async function fetchSettings() {
  return requestJson<OcrAiSettings>(clientRoutes.settings);
}

/** `smbPassword`: leave it out to keep the stored one, "" removes it. */
export async function saveSettings(payload: OcrAiSettingsInput) {
  return requestJson<OcrAiSettings>(clientRoutes.settings, {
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
