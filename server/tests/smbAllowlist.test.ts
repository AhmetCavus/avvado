import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { settingsService } from "../app/features/settings/settings.service";
import appSettingModel from "../app/models/appSetting.model";
import { isHostAllowed, normalizeAllowedHosts } from "../app/services/smbHostAllowlist";
import { FakeModel, useFake } from "./support/fakeModel";

test("allowlist entries are host names or IP addresses, stored in lowercase", () => {
  assert.deepEqual(normalizeAllowedHosts([" NAS.local ", "192.168.1.20", "", "nas.local", "fileserver"]), [
    "nas.local",
    "192.168.1.20",
    "fileserver"
  ]);
});

test("entries with a path, port, wildcard, scheme or whitespace are refused", () => {
  for (const entry of ["nas.local/share", "nas.local:445", "*.local", "smb://nas", "nas local", "//nas", "[::1]", "nas_local"]) {
    assert.throws(() => normalizeAllowedHosts([entry]), /not a valid SMB host/, entry);
  }
  assert.throws(() => normalizeAllowedHosts("nas.local"), /must be a list/);
});

test("hosts match exactly, ignoring case", () => {
  assert.ok(isHostAllowed("NAS.local", ["nas.local"]));
  assert.ok(!isHostAllowed("nas.local.evil.example", ["nas.local"]));
  assert.ok(!isHostAllowed("nas", ["nas.local"]));
  assert.ok(!isHostAllowed("nas.local", []));
});

describe("the allowlist in the settings", () => {
  const input = { ocrBridgeUrl: "http://ocr:8090", ocrLanguages: ["deu"], aiProvider: "agent" as const };
  let settings: FakeModel;
  beforeEach(() => {
    settings = useFake(appSettingModel);
  });

  test("is saved in lowercase and kept when a save leaves it out", async () => {
    assert.deepEqual((await settingsService.saveSettings({ ...input, smbAllowedHosts: ["NAS.local"] })).smbAllowedHosts, [
      "nas.local"
    ]);
    assert.deepEqual((await settingsService.saveSettings(input)).smbAllowedHosts, ["nas.local"]);
    assert.deepEqual((await settingsService.getSettings()).smbAllowedHosts, ["nas.local"]);
  });

  test("starts empty", async () => {
    assert.deepEqual((await settingsService.getSettings()).smbAllowedHosts, []);
  });

  test("an invalid entry saves nothing", async () => {
    await assert.rejects(
      () => settingsService.saveSettings({ ...input, smbAllowedHosts: ["nas.local", "nas.local/share"] }),
      /"nas.local\/share" is not a valid SMB host/
    );
    assert.equal(settings.docs.length, 0);
  });
});
