import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("evicts regenerable pnpm caches before V2 generation validation", () => {
  const result = spawnSync("python3", ["-B", fileURLToPath(new URL("./fixtures/opencode-v2-pnpm-cache.py", import.meta.url))], {
    encoding: "utf8", timeout: 30000,
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
