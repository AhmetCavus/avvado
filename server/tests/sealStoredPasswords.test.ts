import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { beforeEach, test } from "node:test";
import appSettingModel from "../app/models/appSetting.model";
import documentSourceModel from "../app/models/documentSource.model";
import { sealStoredSmbPasswords } from "../app/platform/sealStoredPasswords";
import { isSealed, open } from "../app/platform/secrets";
import { FakeModel, useFake } from "./support/fakeModel";

const KEY = randomBytes(32).toString("base64");
let sources: FakeModel;
let settings: FakeModel;

beforeEach(async () => {
  process.env.AVVADO_SECRET_KEY = KEY;
  sources = useFake(documentSourceModel);
  settings = useFake(appSettingModel);
  await sources.create({ ownerId: "a", label: "old", smbPassword: "plain-1" });
  await sources.create({ ownerId: "a", label: "none" });
  await settings.create({ key: "ocr-ai", smbPassword: "plain-2" });
});

test("plain passwords are sealed on start and still open to the same value", async () => {
  assert.deepEqual(await sealStoredSmbPasswords(), { sealed: 2, skipped: false });
  assert.ok(isSealed(sources.docs[0]!.smbPassword as string));
  assert.equal(open(sources.docs[0]!.smbPassword as string, KEY), "plain-1");
  assert.equal(open(settings.docs[0]!.smbPassword as string, KEY), "plain-2");
  assert.ok(!("smbPassword" in sources.docs[1]!));
});

test("a second run changes nothing", async () => {
  await sealStoredSmbPasswords();
  const before = JSON.stringify([sources.docs, settings.docs]);
  assert.deepEqual(await sealStoredSmbPasswords(), { sealed: 0, skipped: false });
  assert.equal(JSON.stringify([sources.docs, settings.docs]), before);
});

test("without a key, plain passwords stay as they are", async () => {
  process.env.AVVADO_SECRET_KEY = "";
  assert.deepEqual(await sealStoredSmbPasswords(), { sealed: 0, skipped: true });
  assert.equal(sources.docs[0]!.smbPassword, "plain-1");
});
