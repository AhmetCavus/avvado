import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, test } from "node:test";
import { documentSourceService } from "../app/features/document-sources/documentSource.service";
import appSettingModel from "../app/models/appSetting.model";
import documentSourceModel from "../app/models/documentSource.model";
import { seal } from "../app/platform/secrets";
import {
  checkSmbPath,
  listSmbPdfFiles,
  sanitizeSmbClientPath,
  smbAllowlistSource,
  smbClient
} from "../app/services/smbPath.service";
import { FakeModel, useFake } from "./support/fakeModel";

test("an SMB path cannot add commands for smbclient", () => {
  assert.equal(sanitizeSmbClientPath("scans/2026 Haushalt"), "scans/2026 Haushalt");
  for (const path of ['a"; !id; "', "a;ls", "a\n!id"]) {
    assert.throws(() => sanitizeSmbClientPath(path));
  }
});

// --- The SMB checkpoint: allowlist, credentials and secrets ---------------------------------------------------

const person = { ownerId: "person-1", isOperator: false };
const operator = { ownerId: "op-1", isOperator: true };
const creds = { smbUsername: "anna", smbPassword: "pa55" };

let allowed: string[];
let calls: { host: string; username?: string; password?: string }[];
let answer: { ok: true; stdout: string } | { ok: false; reason: string };
const realRun = smbClient.run;
const realLoad = smbAllowlistSource.load;

beforeEach(() => {
  allowed = ["nas.local"];
  calls = [];
  answer = { ok: true, stdout: "" };
  smbAllowlistSource.load = async () => allowed;
  smbClient.run = async (host, _share, username, password) => {
    calls.push({ host, username, password });
    return answer;
  };
});

afterEach(() => {
  smbClient.run = realRun;
  smbAllowlistSource.load = realLoad;
});

describe("SMB hosts for accounts that are not operators", () => {
  test("a host outside the allowlist is refused before any connection", async () => {
    const entry = await checkSmbPath(person, "nas", "inputPath", "//192.168.1.1/admin", creds);
    assert.equal(entry.result, "failed");
    assert.match(entry.message!, /"192.168.1.1" is not allowed/);
    assert.equal(calls.length, 0);
  });

  test("an empty allowlist is named as the reason", async () => {
    allowed = [];
    const entry = await checkSmbPath(person, "nas", "inputPath", "//nas.local/scans", creds);
    assert.match(entry.message!, /No SMB hosts are allowed yet/);
    assert.equal(calls.length, 0);
  });

  test("a host on the allowlist is reached, ignoring case", async () => {
    const entry = await checkSmbPath(person, "nas", "inputPath", "//NAS.local/scans", creds);
    assert.equal(entry.result, "success");
    assert.deepEqual(calls.map((call) => call.host), ["NAS.local"]);
  });

  test("listing files obeys the allowlist too", async () => {
    await assert.rejects(() => listSmbPdfFiles(person, "//evil.example/c$", creds), /not allowed/);
    assert.equal(calls.length, 0);
  });

  test("operators are not bound by the allowlist", async () => {
    allowed = [];
    const entry = await checkSmbPath(operator, "nas", "inputPath", "//192.168.1.1/admin", creds);
    assert.equal(entry.result, "success");
    assert.equal(calls.length, 1);
  });
});

describe("whose SMB credentials a source uses", () => {
  const KEY = randomBytes(32).toString("base64");
  let sources: FakeModel;

  beforeEach(async () => {
    process.env.AVVADO_SECRET_KEY = KEY;
    sources = useFake(documentSourceModel);
    const settings = useFake(appSettingModel);
    await settings.create({ key: "ocr-ai", smbHost: "nas.local", smbUsername: "shared", smbPassword: seal("shared!", KEY) });
  });

  const addSource = (ownerId: string, extra: Record<string, unknown> = {}) =>
    sources.create({
      ownerId,
      key: `src-${ownerId}`,
      label: "NAS",
      inputPath: "//nas.local/scans",
      exportPath: "//nas.local/out",
      pathMode: "smb",
      baseTags: [],
      ...extra
    });

  test("an account that is not an operator never gets the shared credentials", async () => {
    const source = await addSource(person.ownerId);
    const result = await documentSourceService.testPaths(person, source._id);
    assert.match(result!.inputPath.message, /SMB credentials missing/);
    assert.equal(calls.length, 0);
  });

  test("its own credentials are used", async () => {
    const source = await addSource(person.ownerId, { smbUsername: "anna", smbPassword: seal("own!", KEY) });
    await documentSourceService.testPaths(person, source._id);
    assert.ok(calls.length > 0);
    assert.ok(calls.every((call) => call.username === "anna" && call.password === "own!"));
  });

  test("an operator's source falls back to the shared credentials", async () => {
    const source = await addSource(operator.ownerId);
    await documentSourceService.testPaths(operator, source._id);
    assert.ok(calls.length > 0);
    assert.ok(calls.every((call) => call.username === "shared" && call.password === "shared!"));
  });
});

test("a password echoed by smbclient appears in neither the answer nor the log", async () => {
  answer = { ok: false, reason: "session setup failed: anna%pa55 NT_STATUS_LOGON_FAILURE" };
  const logged: string[] = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  const capture = (...parts: unknown[]) => void logged.push(parts.map(String).join(" "));
  console.log = console.warn = console.error = capture;
  try {
    const entry = await checkSmbPath(person, "nas", "inputPath", "//nas.local/scans", creds);
    assert.equal(entry.result, "failed");
    assert.match(entry.message!, /NT_STATUS_LOGON_FAILURE/);
    assert.ok(!entry.message!.includes("pa55"));
    await assert.rejects(() => listSmbPdfFiles(person, "//nas.local/scans", creds), (error: Error) => !error.message.includes("pa55"));
  } finally {
    Object.assign(console, original);
  }
  assert.ok(logged.every((line) => !line.includes("pa55")), logged.join("\n"));
});
