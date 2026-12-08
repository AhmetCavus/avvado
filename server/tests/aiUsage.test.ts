import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { aiUsageService, berlinDay, nextBerlinMidnight } from "../app/features/ai-usage/aiUsage.service";
import aiUsageModel from "../app/models/aiUsage.model";
import appSettingModel from "../app/models/appSetting.model";
import capabilityGrantModel from "../app/models/capabilityGrant.model";
import documentModel from "../app/models/document.model";
import { settingsService } from "../app/features/settings/settings.service";
import { FakeModel, useFake } from "./support/fakeModel";

const person = { ownerId: "person-1", isOperator: false };
const operator = { ownerId: "op-1", isOperator: true };

let usage: FakeModel;
let settings: FakeModel;
let grants: FakeModel;

beforeEach(() => {
  usage = useFake(aiUsageModel, new FakeModel([["ownerId", "day"]]));
  settings = useFake(appSettingModel);
  grants = useFake(capabilityGrantModel, new FakeModel([["ownerId", "capability"]]));
  useFake(documentModel);
});

const setLimits = (aiDailyLimit: number, aiRaisedDailyLimit: number) =>
  settings.create({ key: "ocr-ai", ocrBridgeUrl: "x", ocrLanguages: ["deu"], aiProvider: "agent", aiDailyLimit, aiRaisedDailyLimit });

describe("the Berlin day", () => {
  test("changes at midnight Berlin time, not UTC", () => {
    // 22:59 UTC in winter is 23:59 in Berlin; 23:00 UTC is already the next day.
    assert.equal(berlinDay(new Date("2026-12-07T22:59:00Z")), "2026-12-07");
    assert.equal(berlinDay(new Date("2026-12-07T23:00:00Z")), "2026-12-08");
    // In summer Berlin is two hours ahead.
    assert.equal(berlinDay(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
    assert.equal(berlinDay(new Date("2026-07-01T22:00:00Z")), "2026-07-02");
  });

  test("the next reset is the coming Berlin midnight, across daylight saving changes", () => {
    assert.equal(nextBerlinMidnight(new Date("2026-12-07T10:00:00Z")).toISOString(), "2026-12-07T23:00:00.000Z");
    assert.equal(nextBerlinMidnight(new Date("2026-07-01T10:00:00Z")).toISOString(), "2026-07-01T22:00:00.000Z");
    // Clocks go forward on 29 March 2026 and back on 25 October 2026.
    assert.equal(nextBerlinMidnight(new Date("2026-03-29T10:00:00Z")).toISOString(), "2026-03-29T22:00:00.000Z");
    assert.equal(nextBerlinMidnight(new Date("2026-03-28T12:00:00Z")).toISOString(), "2026-03-28T23:00:00.000Z");
    assert.equal(nextBerlinMidnight(new Date("2026-10-25T10:00:00Z")).toISOString(), "2026-10-25T23:00:00.000Z");
    assert.equal(nextBerlinMidnight(new Date("2026-10-24T12:00:00Z")).toISOString(), "2026-10-24T22:00:00.000Z");
    // Just before midnight, Berlin.
    assert.equal(nextBerlinMidnight(new Date("2026-12-07T22:59:59Z")).toISOString(), "2026-12-07T23:00:00.000Z");
  });
});

describe("reserving an analysis", () => {
  const at = new Date("2026-12-07T12:00:00Z");

  test("works up to the default limit of 20, then refuses", async () => {
    for (let index = 0; index < 20; index += 1) {
      assert.ok(await aiUsageService.reserve(person, at), `reservation ${index + 1}`);
    }
    assert.equal(await aiUsageService.reserve(person, at), false);
    assert.equal(await aiUsageService.usedToday(person.ownerId, at), 20);
  });

  test("starts again on the next Berlin day", async () => {
    await setLimits(1, 1);
    assert.ok(await aiUsageService.reserve(person, new Date("2026-12-07T22:50:00Z")));
    assert.equal(await aiUsageService.reserve(person, new Date("2026-12-07T22:59:00Z")), false);
    assert.ok(await aiUsageService.reserve(person, new Date("2026-12-07T23:00:00Z")));
  });

  test("concurrent reservations get exactly the limit", async () => {
    await setLimits(5, 50);
    const results = await Promise.all(Array.from({ length: 12 }, () => aiUsageService.reserve(person, at)));
    assert.equal(results.filter(Boolean).length, 5);
    assert.equal(usage.docs.length, 1);
    assert.equal(usage.docs[0]!.count, 5);
  });

  test("ai.raised uses the raised limit", async () => {
    await setLimits(1, 3);
    await grants.create({ ownerId: person.ownerId, capability: "ai.raised", grantedBy: "op-1", grantedAt: "x" });
    const results = [];
    for (let index = 0; index < 4; index += 1) results.push(await aiUsageService.reserve(person, at));
    assert.deepEqual(results, [true, true, true, false]);
  });

  test("a limit of 0 allows nothing", async () => {
    await setLimits(0, 0);
    assert.equal(await aiUsageService.reserve(person, at), false);
    assert.equal(usage.docs.length, 0);
  });

  test("operators are neither limited nor counted", async () => {
    await setLimits(0, 0);
    assert.ok(await aiUsageService.reserve(operator, at));
    assert.equal(usage.docs.length, 0);
  });

  test("counts are per account", async () => {
    await setLimits(1, 1);
    assert.ok(await aiUsageService.reserve(person, at));
    assert.ok(await aiUsageService.reserve({ ownerId: "person-2", isOperator: false }, at));
  });
});

test("usage shows limit, used, waiting and the next reset", async () => {
  const at = new Date("2026-12-07T12:00:00Z");
  await aiUsageService.reserve(person, at);
  await aiUsageService.reserve(person, at);
  const documents = useFake(documentModel);
  await documents.create({ ownerId: person.ownerId, status: "waiting_ai" });
  await documents.create({ ownerId: person.ownerId, status: "imported" });
  await documents.create({ ownerId: "someone-else", status: "waiting_ai" });
  assert.deepEqual(await aiUsageService.usage(person, at), {
    limit: 20,
    used: 2,
    waiting: 1,
    resetsAt: "2026-12-07T23:00:00.000Z"
  });
  assert.equal((await aiUsageService.usage(operator, at)).limit, null);
});

describe("the limits in the settings", () => {
  const input = { ocrBridgeUrl: "http://ocr:8090", ocrLanguages: ["deu"], aiProvider: "agent" as const };

  test("default to 20 and 200", async () => {
    const current = await settingsService.getSettings();
    assert.equal(current.aiDailyLimit, 20);
    assert.equal(current.aiRaisedDailyLimit, 200);
  });

  test("an operator's change applies to the next reservation", async () => {
    await settingsService.saveSettings({ ...input, aiDailyLimit: 1 });
    const at = new Date("2026-12-07T12:00:00Z");
    assert.ok(await aiUsageService.reserve(person, at));
    assert.equal(await aiUsageService.reserve(person, at), false);
    assert.equal((await settingsService.saveSettings(input)).aiDailyLimit, 1, "kept when left out");
  });

  test("must be whole numbers from 0", async () => {
    for (const bad of [-1, 2.5, Number.NaN, 100_001]) {
      await assert.rejects(() => settingsService.saveSettings({ ...input, aiDailyLimit: bad }), /whole number/);
    }
    await assert.rejects(
      () => settingsService.saveSettings({ ...input, aiRaisedDailyLimit: "50" as unknown as number }),
      /whole number/
    );
  });
});
