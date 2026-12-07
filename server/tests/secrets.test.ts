import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, test } from "node:test";
import {
  MissingSecretKeyError,
  isSealed,
  nextStoredSecret,
  open,
  redactSecret,
  seal
} from "../app/platform/secrets";

const key = randomBytes(32).toString("base64");

describe("sealing SMB passwords", () => {
  test("opens what it sealed, and never stores the plain text", () => {
    const sealed = seal("geheim!", key);
    assert.ok(isSealed(sealed));
    assert.ok(!sealed.includes("geheim!"));
    assert.equal(open(sealed, key), "geheim!");
    assert.notEqual(seal("geheim!", key), sealed, "each seal uses a fresh nonce");
  });

  test("refuses a tampered value", () => {
    const sealed = seal("geheim!", key);
    const parts = sealed.split(":");
    const ciphertext = Buffer.from(parts[4]!, "base64");
    ciphertext[0] = ciphertext[0]! ^ 1;
    parts[4] = ciphertext.toString("base64");
    assert.throws(() => open(parts.join(":"), key));
  });

  test("refuses another key", () => {
    assert.throws(() => open(seal("geheim!", key), randomBytes(32).toString("base64")));
  });

  test("cannot seal without a key", () => {
    assert.throws(() => seal("geheim!", ""), MissingSecretKeyError);
  });

  test("rejects a key of the wrong length", () => {
    assert.throws(() => seal("geheim!", Buffer.from("short").toString("base64")), /32 bytes/);
  });

  test("passes a value from before sealing through", () => {
    assert.equal(open("plain-old", key), "plain-old");
  });
});

describe("a secret sent by a form", () => {
  test("missing keeps, empty removes, a value is sealed", () => {
    assert.equal(nextStoredSecret(undefined, "enc:v1:stored", key), "enc:v1:stored");
    assert.equal(nextStoredSecret("", "enc:v1:stored", key), undefined);
    const next = nextStoredSecret("neu", "enc:v1:stored", key)!;
    assert.equal(open(next, key), "neu");
  });

  test("a new value without a key is refused", () => {
    assert.throws(() => nextStoredSecret("neu", undefined, ""), MissingSecretKeyError);
  });
});

test("a password in a message is hidden", () => {
  assert.equal(
    redactSecret("session setup failed: user%pa55 NT_STATUS_LOGON_FAILURE pa55", "pa55"),
    "session setup failed: user%*** NT_STATUS_LOGON_FAILURE ***"
  );
  assert.equal(redactSecret("nothing to hide", undefined), "nothing to hide");
});
