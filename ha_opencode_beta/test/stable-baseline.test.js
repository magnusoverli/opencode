// Shared implementation matches stable 3.6.0 except reviewed channel
// substitutions and pinned beta changes.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { test } = require("node:test");

const repo = resolve(__dirname, "../..");
const beta = file => readFileSync(join(repo, "ha_opencode_beta", file), "utf8").replace(/\r\n/g, "\n");
const stable = file => readFileSync(join(repo, "ha_opencode", file), "utf8").replace(/\r\n/g, "\n");
const patternChannel = source => source.replace("/main/ha_opencode/rootfs/", "/main/ha_opencode_beta/rootfs/");
// #258: HA catalog search, scoped aliases, exposed-entity prompts and bounded validation errors.
const pinnedDeltas = new Map([
  ["rootfs/opt/opencode-v2-homeassistant/assist-rpc.js", [
    "22a2acedc9374dea710ab31c9468ca941139bf82d5abebec70c85ed62b895c9c",
    "66188295698735302b7ee97627b298a0bc63d65c40cbf1ca9490b5962839a407"]],
  ["rootfs/opt/opencode-v2-homeassistant/assist-runtime.js", [
    "9e26b2066c67a2a8bc17bb399d3faec86336a64fa4dd832198475466a0944477",
    "f9406191c8ea4a241910a2846e9df73360745e88653eb5f742681f8e5c0ccb01"]],
  ["rootfs/opt/opencode-v2-homeassistant/assist-service.js", [
    "f646f8c08a8d1dd980dd193b22151c55ee0101ceffeddce83f89f13407b4fc9d",
    "5d949ea18d61f7913f98b797710fa285afa82258c47750b1fe1f79801f2e2f03"]],
  ["rootfs/opt/opencode-assist/custom_components/opencode_assist/client.py", [
    "cd24c2e6f7b3abfce4243f3065d1aff305ef5cf841c70b9cf086606b09136185",
    "fe2fec39d5fb38d65227a50744654a79c6787ac374b3a0f01c4a362788d0b460"]],
  ["rootfs/opt/opencode-assist/custom_components/opencode_assist/README.md", [
    "cb27f858a9dc26983d0fe0520e15fa50df7ba460f41723cee84a88038081f3fd",
    "b607e3f38cc22ec3ca505376ea358201a1ce1fdfa27317ce59e8c7d9a5cacaa0"]],
]);
const reviewed = new Map([
  ["rootfs/etc/s6-overlay/s6-rc.d/ha-opencode-v2-mcp-sidecar/run", source => source
    .replace("ADDON_CHANNEL=stable", "ADDON_CHANNEL=beta")
    .replace("OPENCODE_DECISION_NOTES_DIR:-/homeassistant/opencode}", "OPENCODE_DECISION_NOTES_DIR:-/homeassistant/opencode_beta}")],
  ["rootfs/opt/ha-lsp-server/server.js", patternChannel],
  ["rootfs/opt/ha-mcp-server/index.js", patternChannel],
  ["rootfs/opt/opencode-assist/install.py", source => source.replace('OWNER = "ha_opencode"', 'OWNER = "ha_opencode_beta"')],
  ["rootfs/opt/opencode-assist/custom_components/opencode_assist/manifest.json", source => source.replace("0.1.0b8", "0.1.0b9")],
  ["rootfs/opt/opencode-v2-homeassistant/mcp-startup.js", source => source
    .replace('state.channel !== "stable"', 'state.channel !== "beta"')
    .replaceAll('channel: "stable"', 'channel: "beta"')],
]);

test("beta carries every shared stable runtime/build file except reviewed divergences", () => {
  const files = execFileSync("git", ["ls-files", "-z", "--",
    "ha_opencode/rootfs", "ha_opencode/compat", "ha_opencode/Dockerfile", "ha_opencode/.dockerignore",
  ], { cwd: repo, encoding: "utf8" }).split("\0").filter(Boolean);
  assert.ok(files.length > 100, "the baseline inventory must not silently be empty");
  for (const file of files) {
    const relative = file.slice("ha_opencode/".length);
    const current = beta(relative); // Missing files fail, even for reviewed paths.
    if (pinnedDeltas.has(relative)) {
      assert.deepEqual([stable(relative), current].map(text => createHash("sha256").update(text).digest("hex")),
        pinnedDeltas.get(relative), `Review the pinned changes in ${relative}`);
      continue;
    }
    const expected = reviewed.has(relative) ? reviewed.get(relative)(stable(relative)) : stable(relative);
    assert.equal(current, expected, `Unreviewed stable/beta divergence: ${relative}`);
  }
  for (const file of [...reviewed.keys(), ...pinnedDeltas.keys()]) {
    assert.ok(files.includes(`ha_opencode/${file}`), `Remove stale divergence entry: ${file}`);
    assert.notEqual(beta(file), stable(file), `Reconciled file no longer needs an exception: ${file}`);
  }
});

test("beta preserves stable project-upgrade repair and HAB cache integration", () => {
  const migration = "rootfs/usr/local/bin/opencode-v2-migrate.py";
  assert.equal(beta(migration), stable(migration));
  const server = "rootfs/opt/ha-mcp-server/index.js";
  const normalized = patternChannel(stable(server));
  assert.equal(beta(server), normalized);
  assert.match(beta(server), /await withHabRegistryInvalidation\(request,[\s\S]+?runCancellableExecFile\("\/usr\/local\/bin\/hab"/);
  for (const file of ["test/fixtures/opencode-v2-project-upgrade.py", "test/hab-cli-fixture.mjs"]) {
    assert.equal(beta(file), stable(file), `${file} must retain the stable behavioral coverage`);
  }
});

test("beta build overrides match the reviewed image pins", () => {
  for (const key of ["HAB_VERSION", "HAB_REVISION", "OPENCODE_V2_VERSION", "OPENCHAMBER_VERSION", "OPENCHAMBER_REVISION"]) {
    const pin = beta("Dockerfile").match(new RegExp(`^ARG ${key}=(\\S+)$`, "m"))[1];
    assert.ok(beta("build.yaml").includes(`  ${key}: "${pin}"`), `${key} override differs from Dockerfile`);
  }
});

test("reconciled beta keeps its channel identity and default-off experiments", () => {
  const config = beta("config.yaml");
  assert.match(config, /^slug: "ha_opencode_beta"$/m);
  assert.match(config, /^image: "ghcr.io\/magnusoverli\/ha_opencode_beta"$/m);
  assert.match(config, /^  mcp_code_mode: false$/m);
  assert.match(beta("rootfs/opt/opencode-assist/install.py"), /^OWNER = "ha_opencode_beta"$/m);
  assert.match(beta("rootfs/opt/opencode-v2-homeassistant/mcp-startup.js"), /state\.channel !== "beta"/);
  assert.match(beta("rootfs/etc/s6-overlay/s6-rc.d/ha-opencode-v2-mcp-sidecar/run"), /^\s+ADDON_CHANNEL=beta \\$/m);
});
