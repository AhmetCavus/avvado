import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createSettingsRoutes } from "../app/features/settings/settings.routes";
import { createSetupRoutes } from "../app/features/setup/setup.routes";
import appSettingModel from "../app/models/appSetting.model";
import { useFake } from "./support/fakeModel";
import { serve } from "./support/testApp";

// The controllers answer the same as the routes did before them: the service's message with 400, or the
// controller's own status. These routes run without an account, so a test can reach them.

const operator = { sub: "admin-1", role: "admin" };
let app: Awaited<ReturnType<typeof serve>>;

before(async () => {
  app = await serve({ "/api/settings": createSettingsRoutes(), "/api/setup": createSetupRoutes() });
});
after(() => app.close());
beforeEach(() => {
  useFake(appSettingModel);
});

test("a service's input error becomes a 400 with its message", async () => {
  const saved = await app.call(operator, "PUT", "/api/settings", { ocrLanguages: ["deu"], aiProvider: "agent" });
  assert.deepEqual(saved, { status: 400, body: { message: "OCR bridge URL is required." } });
  const reset = await app.call(operator, "POST", "/api/settings/reset", { confirmation: "yes" });
  assert.deepEqual(reset, { status: 400, body: { message: 'Confirmation text must be "reset".' } });
});

test("a controller's own check answers with its status and message", async () => {
  const paths = await app.call(operator, "POST", "/api/setup/test-paths", {});
  assert.deepEqual(paths, { status: 400, body: { message: "Invalid source payload." } });
  const complete = await app.call(operator, "POST", "/api/setup/complete", { sources: [] });
  assert.deepEqual(complete, { status: 400, body: { message: "At least one document source is required." } });
});

test("a malformed body gets the general answer, not the parser's message", async () => {
  const response = await fetch(`${app.base}/api/settings`, {
    method: "PUT",
    headers: { "content-type": "application/json", "x-test-account": JSON.stringify(operator) },
    body: "{not json"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: "Invalid request." });
});
