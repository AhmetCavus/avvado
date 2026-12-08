import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { Router } from "express";
import { createAccountRoutes } from "../app/features/access/account.routes";
import { createAdminRoutes } from "../app/features/access/admin.routes";
import { holdsCapability, requireCapability } from "../app/features/access/capability.middleware";
import { grantEvents, grantService } from "../app/features/access/grant.service";
import aiUsageModel from "../app/models/aiUsage.model";
import appSettingModel from "../app/models/appSetting.model";
import capabilityGrantModel from "../app/models/capabilityGrant.model";
import capabilityRequestModel from "../app/models/capabilityRequest.model";
import documentModel from "../app/models/document.model";
import knownAccountModel from "../app/models/knownAccount.model";
import { OWNED_COLLECTIONS, deleteOwnedRecords } from "../app/platform/owned";
import { FakeModel, useFake } from "./support/fakeModel";
import { serve, whoFromHeader } from "./support/testApp";

const anna = { sub: "anna", name: "Anna", email: "anna@example.com", role: "user" };
const ben = { sub: "ben", name: "Ben", email: "ben@example.com", role: "user" };
const admin = { sub: "admin-1", name: "Ada Admin", email: "ada@example.com", role: "admin" };

let known: FakeModel;
let grants: FakeModel;
let requests: FakeModel;
let aiUsage: FakeModel;
let documents: FakeModel;

beforeEach(() => {
  known = useFake(knownAccountModel, new FakeModel([["ownerId"]]));
  grants = useFake(capabilityGrantModel, new FakeModel([["ownerId", "capability"]]));
  requests = useFake(capabilityRequestModel, new FakeModel([{ keys: ["ownerId", "capability"], where: { status: "open" } }]));
  aiUsage = useFake(aiUsageModel, new FakeModel([["ownerId", "day"]]));
  useFake(appSettingModel);
  documents = useFake(documentModel);
});

// A stand-in for a feature behind `smb.sources`.
const smbFeature = Router().get("/", requireCapability("smb.sources", whoFromHeader), (_request, response) => {
  response.json({ ok: true });
});

let app: Awaited<ReturnType<typeof serve>>;
before(async () => {
  app = await serve({
    "/api/account": createAccountRoutes(whoFromHeader),
    "/api/admin": createAdminRoutes(whoFromHeader),
    "/api/smb-feature": smbFeature
  });
});
after(() => app.close());

const signIn = (account: typeof anna) => app.call(account, "GET", "/api/account");

describe("account information", () => {
  test("a first sign-in records the account and lists no capabilities", async () => {
    const { status, body } = await signIn(anna);
    assert.equal(status, 200);
    assert.deepEqual(body.capabilities, []);
    assert.equal(body.isOperator, false);
    assert.equal(known.docs.length, 1);
    assert.equal(known.docs[0]!.email, "anna@example.com");
  });

  test("an account with a grant sees it", async () => {
    await signIn(anna);
    await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/smb.sources");
    assert.deepEqual((await signIn(anna)).body.capabilities, ["smb.sources"]);
  });

  test("shows the day's AI usage: limit, used, waiting and the next reset", async () => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
    await aiUsage.create({ ownerId: "anna", day, count: 12, createdAt: new Date() });
    await documents.create({ ownerId: "anna", status: "waiting_ai" });
    await documents.create({ ownerId: "anna", status: "waiting_ai" });
    await documents.create({ ownerId: "anna", status: "waiting_ai" });
    const { aiUsage: usage } = (await signIn(anna)).body;
    assert.equal(usage.limit, 20);
    assert.equal(usage.used, 12);
    assert.equal(usage.waiting, 3);
    assert.ok(Date.parse(usage.resetsAt) > Date.now());
    assert.ok(Date.parse(usage.resetsAt) - Date.now() <= 25 * 60 * 60 * 1000);
    assert.equal((await signIn(admin)).body.aiUsage.limit, null);
  });

  test("an operator holds every capability", async () => {
    assert.deepEqual((await signIn(admin)).body.capabilities, ["smb.sources", "ai.raised"]);
  });

  test("the last-seen time is written at most hourly, but a changed role at once", async () => {
    const start = new Date("2026-12-07T10:00:00Z");
    await grantService.recordSignIn(anna, start);
    await grantService.recordSignIn(anna, new Date("2026-12-07T10:30:00Z"));
    assert.equal(known.docs[0]!.lastSeenAt, start.toISOString());
    await grantService.recordSignIn({ ...anna, role: "admin" }, new Date("2026-12-07T10:31:00Z"));
    assert.equal(known.docs[0]!.role, "admin");
    await grantService.recordSignIn({ ...anna, role: "admin" }, new Date("2026-12-07T11:31:00Z"));
    assert.equal(known.docs[0]!.lastSeenAt, "2026-12-07T11:31:00.000Z");
  });
});

describe("checking a capability", () => {
  test("without the grant the feature is forbidden", async () => {
    assert.equal((await app.call(anna, "GET", "/api/smb-feature")).status, 403);
  });

  test("with the grant it opens, and a revoke closes it on the very next request", async () => {
    await signIn(anna);
    await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/smb.sources");
    assert.equal((await app.call(anna, "GET", "/api/smb-feature")).status, 200);
    await app.call(admin, "DELETE", "/api/admin/accounts/anna/grants/smb.sources");
    assert.equal((await app.call(anna, "GET", "/api/smb-feature")).status, 403);
  });

  test("operators pass without a stored grant", async () => {
    assert.equal((await app.call(admin, "GET", "/api/smb-feature")).status, 200);
  });

  test("background work decides by the role at the last sign-in", async () => {
    await grantService.recordSignIn(admin);
    await grantService.recordSignIn(anna);
    assert.ok(await holdsCapability("admin-1", "smb.sources"));
    assert.ok(!(await holdsCapability("anna", "smb.sources")));
    assert.ok(!(await holdsCapability("never-seen", "smb.sources")));
  });
});

describe("requests", () => {
  test("an account requests a capability with a note, and operators see it", async () => {
    await signIn(anna);
    const { status, body } = await app.call(anna, "POST", "/api/account/requests", {
      capability: "smb.sources",
      note: "Scans on my NAS"
    });
    assert.equal(status, 201);
    assert.equal(body.status, "open");
    const accounts = (await app.call(admin, "GET", "/api/admin/accounts")).body;
    assert.equal(accounts.items[0].openRequests[0].note, "Scans on my NAS");
  });

  test("a second request while one is open returns the open one", async () => {
    const first = (await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" })).body;
    const second = (await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" })).body;
    assert.equal(second.id, first.id);
    assert.equal(requests.docs.length, 1);
  });

  test("two requests at the same moment store one open request", async () => {
    // Both look before either is stored, so neither sees the other; the unique index lets only one through.
    const findOne = requests.findOne.bind(requests);
    let looks = 0;
    requests.findOne = ((filter: Record<string, unknown>) => findOne(looks++ < 2 ? { _id: "none" } : filter)) as never;
    try {
      const first = await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" });
      const second = await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" });
      assert.equal(first.status, 201);
      assert.equal(second.status, 201);
      assert.equal(second.body.id, first.body.id);
      assert.equal(requests.docs.length, 1);
    } finally {
      requests.findOne = findOne;
    }
  });

  test("notes over 500 characters, unknown capabilities and operator requests are refused", async () => {
    assert.equal((await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised", note: "x".repeat(501) })).status, 400);
    assert.equal((await app.call(anna, "POST", "/api/account/requests", { capability: "settings.write" })).status, 400);
    assert.equal((await app.call(admin, "POST", "/api/account/requests", { capability: "ai.raised" })).status, 400);
    assert.equal(requests.docs.length, 0);
  });

  test("an account lists its own requests only", async () => {
    await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" });
    await app.call(ben, "POST", "/api/account/requests", { capability: "ai.raised" });
    const mine = (await app.call(anna, "GET", "/api/account/requests")).body;
    assert.equal(mine.length, 1);
    assert.equal(mine[0].ownerId, "anna");
  });

  test("approving grants the capability and closes the request", async () => {
    await signIn(anna);
    const request = (await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" })).body;
    const resolved = await app.call(admin, "POST", `/api/admin/requests/${request.id}/approve`);
    assert.equal(resolved.status, 200);
    assert.equal(resolved.body.status, "approved");
    assert.equal(resolved.body.resolvedByName, "Ada Admin");
    assert.deepEqual((await signIn(anna)).body.capabilities, ["ai.raised"]);
    assert.equal((await app.call(admin, "POST", `/api/admin/requests/${request.id}/approve`)).status, 409);
  });

  test("declining grants nothing, and the account may ask again", async () => {
    await signIn(anna);
    const request = (await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" })).body;
    assert.equal((await app.call(admin, "POST", `/api/admin/requests/${request.id}/decline`)).body.status, "declined");
    assert.deepEqual((await signIn(anna)).body.capabilities, []);
    assert.equal((await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" })).status, 201);
  });
});

describe("granting", () => {
  test("records who granted and when, and is idempotent", async () => {
    await signIn(anna);
    const first = await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/smb.sources");
    assert.equal(first.status, 200);
    assert.equal(first.body.grantedBy, "admin-1");
    assert.equal(first.body.grantedByName, "Ada Admin");
    assert.ok(first.body.grantedAt);
    const again = await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/smb.sources");
    assert.equal(again.body.grantedAt, first.body.grantedAt);
    assert.equal(grants.docs.length, 1);
    const listed = (await app.call(admin, "GET", "/api/admin/accounts")).body.items[0];
    assert.equal(listed.grants[0].grantedByName, "Ada Admin");
  });

  test("an account that never signed in is not found", async () => {
    assert.equal((await app.call(admin, "PUT", "/api/admin/accounts/stranger/grants/smb.sources")).status, 404);
  });

  test("an unknown capability is refused", async () => {
    await signIn(anna);
    assert.equal((await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/settings.write")).status, 400);
    assert.equal(grants.docs.length, 0);
  });

  test("granting and revoking tell the waiting analyses", async () => {
    await signIn(anna);
    const changed: string[] = [];
    const listener = (ownerId: string) => changed.push(ownerId);
    grantEvents.on("changed", listener);
    try {
      await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/ai.raised");
      await app.call(admin, "DELETE", "/api/admin/accounts/anna/grants/ai.raised");
    } finally {
      grantEvents.off("changed", listener);
    }
    assert.deepEqual(changed, ["anna", "anna"]);
  });

  test("an account that is not an operator is refused everywhere in the admin routes", async () => {
    await signIn(anna);
    for (const [method, path] of [
      ["GET", "/api/admin/accounts"],
      ["PUT", "/api/admin/accounts/anna/grants/smb.sources"],
      ["DELETE", "/api/admin/accounts/anna/grants/smb.sources"],
      ["POST", "/api/admin/requests/aaaaaaaaaaaaaaaaaaaaaaaa/approve"]
    ] as const) {
      assert.equal((await app.call(anna, method, path)).status, 403, `${method} ${path}`);
    }
    assert.equal(grants.docs.length, 0);
  });
});

test("deleting an account removes its known-account record, grants and requests", async () => {
  OWNED_COLLECTIONS.forEach((collection) => useFake(collection as never));
  // Fakes again for the ones this test looks at, with unique keys.
  known = useFake(knownAccountModel, new FakeModel([["ownerId"]]));
  grants = useFake(capabilityGrantModel, new FakeModel([["ownerId", "capability"]]));
  requests = useFake(capabilityRequestModel);
  await signIn(anna);
  await signIn(ben);
  await app.call(admin, "PUT", "/api/admin/accounts/anna/grants/smb.sources");
  await app.call(anna, "POST", "/api/account/requests", { capability: "ai.raised" });
  await deleteOwnedRecords("anna");
  assert.deepEqual(known.docs.map((doc) => doc.ownerId), ["ben"]);
  assert.equal(grants.docs.length, 0);
  assert.equal(requests.docs.length, 0);
});
