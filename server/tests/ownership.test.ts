import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { OPERATOR_ROLES } from "../app/platform/access";
import { RateLimiter } from "../app/platform/rateLimit";

const app = resolve(__dirname, "../app");

test("deleting an account covers every collection with an owner", () => {
  const list = readFileSync(resolve(app, "platform/owned.ts"), "utf8");
  const owned = readdirSync(resolve(app, "models")).filter((file) =>
    /^  ownerId:/m.test(readFileSync(resolve(app, "models", file), "utf8"))
  );
  assert.ok(owned.length >= 6);
  for (const file of owned) {
    assert.ok(list.includes(`models/${file.replace(/\.ts$/, "")}"`), `${file} is missing in OWNED_COLLECTIONS`);
  }
});

test("a registered person is no operator", () => {
  assert.ok(!(OPERATOR_ROLES as readonly string[]).includes("user"));
});

test("the limiter counts per person and starts again after its window", () => {
  const limiter = new RateLimiter(1, 1000);
  assert.ok(limiter.allow("a", 0));
  assert.ok(!limiter.allow("a", 1));
  assert.ok(limiter.allow("b", 1));
  assert.ok(limiter.allow("a", 1001));
});
