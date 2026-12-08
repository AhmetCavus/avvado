import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { beforeEach, describe, test } from "node:test";
import appSettingModel from "../app/models/appSetting.model";
import appSetupModel from "../app/models/appSetup.model";
import documentSourceModel from "../app/models/documentSource.model";
import pipelineProfileModel from "../app/models/pipelineProfile.model";
import { documentSourceService } from "../app/features/document-sources/documentSource.service";
import { settingsService } from "../app/features/settings/settings.service";
import { setupService } from "../app/features/setup/setup.service";
import { open } from "../app/platform/secrets";
import { loadSharedSmbCredentials } from "../app/services/smbCredentials.service";
import { FakeModel, useFake } from "./support/fakeModel";

const KEY = randomBytes(32).toString("base64");
const owner = "person-1";

let sources: FakeModel;
let settings: FakeModel;

beforeEach(() => {
  process.env.AVVADO_SECRET_KEY = KEY;
  sources = useFake(documentSourceModel);
  settings = useFake(appSettingModel);
  useFake(appSetupModel);
  useFake(pipelineProfileModel);
});

const smbSource = (extra: Record<string, unknown> = {}) => ({
  label: "NAS",
  inputPath: "//nas.local/scans/in",
  exportPath: "//nas.local/scans/out",
  pathMode: "smb" as const,
  smbUsername: "anna",
  ...extra
});

/** Walks a response and fails on any key named like a password. */
const assertNoPassword = (value: unknown) => {
  assert.ok(!JSON.stringify(value).includes("smbPassword"), `response contains a password field: ${JSON.stringify(value)}`);
};

describe("a source's SMB password", () => {
  test("is stored sealed and answered only as set", async () => {
    const created = await documentSourceService.create(owner, smbSource({ smbPassword: "pa55" }));
    assertNoPassword(created);
    assert.equal(created.hasSmbPassword, true);
    const stored = sources.docs[0]!.smbPassword as string;
    assert.ok(stored.startsWith("enc:v1:") && !stored.includes("pa55"));
    assert.equal(open(stored, KEY), "pa55");
  });

  test("is never in a list or a single source", async () => {
    const created = await documentSourceService.create(owner, smbSource({ smbPassword: "pa55" }));
    assertNoPassword(await documentSourceService.list(owner));
    assertNoPassword(await documentSourceService.getById(owner, created.id));
  });

  test("stays when an edit sends no password, and goes when it sends an empty one", async () => {
    const created = await documentSourceService.create(owner, smbSource({ smbPassword: "pa55" }));
    const renamed = await documentSourceService.update(owner, created.id, smbSource({ label: "NAS 2" }));
    assert.equal(renamed?.hasSmbPassword, true);
    assert.equal(open(sources.docs[0]!.smbPassword as string, KEY), "pa55");

    const cleared = await documentSourceService.update(owner, created.id, smbSource({ smbPassword: "" }));
    assert.equal(cleared?.hasSmbPassword, false);
    assert.ok(!("smbPassword" in sources.docs[0]!));
  });

  test("cannot be stored without a key, and nothing is saved", async () => {
    process.env.AVVADO_SECRET_KEY = "";
    await assert.rejects(() => documentSourceService.create(owner, smbSource({ smbPassword: "pa55" })), /cannot be stored/);
    assert.equal(sources.docs.length, 0);
  });
});

describe("the shared SMB password in the settings", () => {
  const input = { ocrBridgeUrl: "http://ocr:8090", ocrLanguages: ["deu"], aiProvider: "agent" as const, smbHost: "nas.local" };

  test("is stored sealed and answered only as set", async () => {
    const saved = await settingsService.saveSettings({ ...input, smbPassword: "shared!" });
    assertNoPassword(saved);
    assert.equal(saved.hasSmbPassword, true);
    assert.ok((settings.docs[0]!.smbPassword as string).startsWith("enc:v1:"));
    assertNoPassword(await settingsService.getSettings());
  });

  test("stays without a password field and goes with an empty one", async () => {
    await settingsService.saveSettings({ ...input, smbPassword: "shared!" });
    assert.equal((await settingsService.saveSettings(input)).hasSmbPassword, true);
    assert.equal((await settingsService.saveSettings({ ...input, smbPassword: "" })).hasSmbPassword, false);
    assert.ok(!("smbPassword" in settings.docs[0]!));
  });

  test("from the environment stays after the first save, until it is removed", async () => {
    process.env.AVVADO_SMB_PASSWORD = "from-env";
    try {
      assert.equal((await settingsService.getSettings()).hasSmbPassword, true);
      // Saving other settings unchanged must not drop the environment's password.
      assert.equal((await settingsService.saveSettings(input)).hasSmbPassword, true);
      assert.equal((await loadSharedSmbCredentials()).smbPassword, "from-env");
      assert.ok(!("smbPassword" in settings.docs[0]!), "the environment's password is never stored");

      // Removing it removes the environment's one as well, and later saves keep it removed.
      assert.equal((await settingsService.saveSettings({ ...input, smbPassword: "" })).hasSmbPassword, false);
      assert.equal((await settingsService.saveSettings(input)).hasSmbPassword, false);
      assert.equal((await loadSharedSmbCredentials()).smbPassword, undefined);

      // A new password applies again, and removing it later still works.
      await settingsService.saveSettings({ ...input, smbPassword: "typed" });
      assert.equal((await loadSharedSmbCredentials()).smbPassword, "typed");
      assert.ok(!("smbPasswordRemoved" in settings.docs[0]!));
    } finally {
      delete process.env.AVVADO_SMB_PASSWORD;
    }
  });

  test("cannot be stored without a key", async () => {
    process.env.AVVADO_SECRET_KEY = "";
    await assert.rejects(() => settingsService.saveSettings({ ...input, smbPassword: "shared!" }), /cannot be stored/);
    assert.equal(settings.docs.length, 0);
  });
});

test("finishing setup stores passwords sealed and answers without them", async () => {
  const result = await setupService.complete(owner, {
    sources: [smbSource({ smbPassword: "pa55" })],
    pipeline: {
      enabled: true,
      steps: {
        waitForStableFile: true,
        ocrScan: true,
        aiAnalysis: true,
        generateFilename: false,
        createTodos: true,
        saveOcrContent: false,
        exportFile: false
      },
      settings: { confidenceThreshold: 0.75, saveFullOcrText: false, overwriteExistingFiles: false }
    },
    settings: { ocrBridgeUrl: "http://ocr:8090", ocrLanguages: ["deu"], aiProvider: "agent", smbPassword: "shared!" },
    enableIngestionAfterSetup: false
  });
  assertNoPassword(result);
  assert.equal(result.sources[0]!.hasSmbPassword, true);
  assert.equal(result.settings.hasSmbPassword, true);
  assert.ok((sources.docs[0]!.smbPassword as string).startsWith("enc:v1:"));
  assert.ok((settings.docs[0]!.smbPassword as string).startsWith("enc:v1:"));
});
