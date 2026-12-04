import assert from "node:assert/strict";
import { test } from "node:test";
import { sanitizeSmbClientPath } from "../app/services/smbPath.service";

test("an SMB path cannot add commands for smbclient", () => {
  assert.equal(sanitizeSmbClientPath("scans/2026 Haushalt"), "scans/2026 Haushalt");
  for (const path of ['a"; !id; "', "a;ls", "a\n!id"]) {
    assert.throws(() => sanitizeSmbClientPath(path));
  }
});
