// Shared implementation matches stable 3.5.4. Only exact, reviewed channel
// substitutions are permitted; new feature differences need explicit review.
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
// Pin both sides of reviewed changes until the next stable promotion.
const pinnedDeltas = new Map(Object.entries({
  // #45 reporting
  "ha-native-mcp-proxy.js": ["5ba01a5c0c78c7b9c5a05bfca15698ecc57ca3b126bd0d6d505151ded3d18f51", "5dee586d95a3b31c187c054cdb0c261b2ade4f9da56c9dd0eb625bdd20ef6db9"],
  "lib/agent-capabilities.js": ["d6953e68b0aa457924e3351b21fea519422c073386937103e6531ab6a9b8ae83", "e88697a86dc443c52eb630dc1751ebdd0ba6b310f42a8d0522a2f24618aec41f"],
  "lib/ha-native-mcp.js": ["fd1b402f2901bf4c102eda05e051cf5d5b13cfeac9dcc79592551209f5a8d959", "dc3dfec45a39d183f56b30d463d158de186cf59eb3ebd2f08285a2f200e2bb59"],
  "test/agent-capabilities.test.js": ["c2112f42136a9aa9026cc22ab777298cb131692fec4469d1fe871022b58cb0f4", "3899c24a9d11368140c5217f5158e42841be828611b22492287ad4701481006b"],
  // HAB 1.12.1: ingress routing, command discovery and single-save script guidance.
  "AGENTS.md": ["c3aeaee03a6dac34ed59dae49cf11b1e2200e44a61db9ee34a166cecbf87d5c9", "fe72e7348af5245cb74e0f2e2faaf3b9e3bf04d232aab5118fd59099a995cd22"],
  "INSTRUCTIONS.md": ["c43b6161c8df76b4f28fca010974df5b1defc4ebe6a1d6b2aece6de2d7c807b8", "11e33e94712508f18fe2ceaf0e799ad876edb32f059356a023341ba9322eebd8"],
  "MCP_PROFILE_FULL.md": ["d97ec98532e372fcad88e14afb3d9a655c4affff0afd9752d3de2f7f7d41f348", "6c8ee79177dbae34e22f2d258bf72f3b59edebae207471462ffa3535252b0bc5"],
  "index.js": ["3d61bfbae65273276165911dbe26b9f9711a31e3f9cbbc08201b966b9f700521", "56eaeb45a524d217e64a17a69746392261c9447397c10adfacae70ad3e646b13"],
  "lib/hab-cli.js": ["98a88f4968704ddd11b4ecf916c810c46d8c068f8bb22c2e4044bfdd767ab64a", "17db40bd1173ba31600d17dc0b604c8ad52da51f8d36265f2ec7f6d835341d2c"],
  "test/hab-cli.test.js": ["75f8b3cd873b44838997eed34b5af2536cef2d318203f6a853a7e15a200bf886", "e3472d59bb69b91f03392a48ab3889aa43298e16e4c20b158599ee6028c70776"],
  "skills/home-assistant-configuration/SKILL.md": ["90b5d80f2f036d111edb504ab6cbd85c4be6563d0cffb70a2eb2b0d935e17072", "966e42862240c1be2387e26b90e67e4e69a37b35abba60c1e65384757991fc04"],
  "skills/home-assistant-development/SKILL.md": ["0c5e2d6a5c588cc3e3f90ed79feed4aeecb7e978f52887b6f5842f875f8731ba", "4816c2d40d9757163abf41370e133ec589ebaad89e6bc4f125042c858fa673f2"],
  "skills/home-assistant-troubleshooting/SKILL.md": ["e3d84a0858f36e5b4317c56a733ed87b3f646d354ddb4a5a5a411f2eba4ccbfd", "36fa3f1664c0fa0d76dbb9f2bc7756a1af9fb8ea46676b4bab1910c9539569b3"],
  "skills/home-assistant-zigbee-esphome/SKILL.md": ["bf157b774ba9459677cbb8ec3671db76d5df0a02ccbd770cab7fe7bfb26fb225", "3db89ae69f0e1be763fa0ef3e541d0083465a9f7884a1a2e4f7910e11150f261"],
}).map(([file, hashes]) => [`rootfs/opt/ha-mcp-server/${file}`, hashes]));
pinnedDeltas.set("test/hab-cli-fixture.mjs", [
  "cb036c26bbfa93d9a1d3af5eea0bea29d067a024300c8906eb4481d28d3075d4",
  "1901c2990170fe23ef16d81e3bbcc33097d06fbc3af0bc3b1f819483978e32d3",
]);
// #207: keep uv's interpreter and executable links outside protected state.
pinnedDeltas.set("rootfs/opt/opencode-v2-homeassistant/secure-launcher.c", [
  "1a2f6719a9f9bdaa7edc942f6011a9744a67fa7165e2252137e17436208f9aaf",
  "2ab0c073fd51d2ad80155dc92f7799f09429b33a876253ac7d58b8ee0d173355",
]);
pinnedDeltas.set("rootfs/opt/opencode-v2-homeassistant/tui-launcher.c", [
  "2d6a54a85bd26ba5b653f55c3d0d03fcfae378bd7826aa419f5bc2376b18b424",
  "1d2345518733704bfae382aa7c3d79bbcc12952727b8ca8d6e747dd37a675ddf",
]);
// #244: bounded retries and diagnostics for context reads.
pinnedDeltas.set("rootfs/opt/opencode-v2-homeassistant/context.js", [
  "0fcbf4b414de81eaeea3fb75a5d9a733952cb3be066193dd6c848d4d4d69d3c4",
  "7b6d81f2cb2587e5dd7854d12328dff51786878815f0a39705500691d581b0c0",
]);
// #250: bounded Assist readiness and sanitized companion diagnostics.
pinnedDeltas.set("rootfs/opt/opencode-v2-homeassistant/assist-service.js", [
  "ebacd4911b25adc3fe6a460ce2f3edac59211d9fa5e9bd583de9216f7d0092d2",
  "f646f8c08a8d1dd980dd193b22151c55ee0101ceffeddce83f89f13407b4fc9d",
]);
pinnedDeltas.set("rootfs/opt/opencode-assist/custom_components/opencode_assist/client.py", [
  "c8c499d251cc5f2f3daa5f0bba71d1a1e36cfd342d29f440854aa26c8de9d851",
  "cd24c2e6f7b3abfce4243f3065d1aff305ef5cf841c70b9cf086606b09136185",
]);
// #249: distinguish stale HA ingress from the OpenChamber login prompt.
pinnedDeltas.set("rootfs/opt/openchamber/patch-workspace-recovery.cjs", [
  "5ab8fa8c932b97f4502929c1474b06fad991f8011d8fb9c2d6581c3e1682bd31",
  "2a65ea98ab654b4140818b25c4376259b3f4980409f2d80870e3cb395349b5ca",
]);
pinnedDeltas.set("rootfs/opt/openchamber/workspace-recovery/workspaceRecovery.ts", [
  "7abfde82e97cbd64bc1eb5685a56f53a43ac260c1afef0dea53aee2ea52d0356",
  "e66b27be0634c5a76ea659af18a5db8c83dcb95092fa0d6c203e2162789d1093",
]);
// #242: expose only bounded, declared port mappings through inspection.
pinnedDeltas.set("rootfs/opt/ha-mcp-server/lib/supervisor-app-management.js", [
  "15a57cd6e50333e8c94a7273e44272a2f960d56580905d10e8328df5fada8ca5",
  "99d5de2f905b2bf0800d48654cb3396536b97fb44cc25761156fc0bab843df4c",
]);
pinnedDeltas.set("rootfs/opt/ha-mcp-server/test/supervisor-app-management.test.js", [
  "900d8b94564aaf54a59205b9ca41b363010b4f0326b84a44d6a78093a45bd0fc",
  "8db1d834e1f298a789010d30b2a26bfeba98e9ef7f50fd2936904cb0f5a8d551",
]);
// Production audit refresh: lock the reviewed package trees, not just ranges.
for (const [file, stableHash, betaHash] of [
  ["ha-mcp-server/package-lock.json", "b6356b2c6615d2e7d977adca511303837bcc276628553b80098fcc8e299481c4", "384ac32cedbedaa8a91821224e92dd54f1ef2599c8bf1731574dd168e7e78c62"],
  ["ppq-private-runtime/package-lock.json", "93119143e0299d084336a64c6c454db6927d5ba6fe2d4e82579dc370f5c096f9", "ac9e2d39abede96d396a93111ddb57014f1cabb124965c02d93cdcfd52a6f6db"],
  ["openchamber/security-overrides.json", "e8f8a4376607f37f465e6345d1c7219699bc225978daaaadfa4b407a1311b0b9", "65c5987d829ee347dc3e387ca7bd8e01a7500d3bf27da61e4e76f0b560cd9efa"],
  ["openchamber/security.bun.lock", "99bce795f2e15c5dffae7a56eb1e3d2898eaafb246a9c1e7a54c35dccfadb11b", "9e9aab1cf7d7a5b8a0105fdbea6bf3277be2d027a96e1835282416ccdf502808"],
  ["opencode-v2-homeassistant/package.json", "3ebc328ee6b73d43b661320cc5abfc532e688fbb284c6c847a89101273e36104", "ddb211313412fc363cf109a8107fcd4cfe291b1e05261eed1341f3e48e0b0a08"],
  ["opencode-v2-homeassistant/package-lock.json", "1b9bb566b6dd395068aacecceb87bdd05b88a0d82f0dd93bfe0991cd3d24f222", "964793ffeb80c84cc9f4062db9206b3c594de00c1de664233af62d6ff82bc984"],
]) pinnedDeltas.set(`rootfs/opt/${file}`, [stableHash, betaHash]);
const reviewed = new Map([
  ["rootfs/etc/s6-overlay/s6-rc.d/ha-opencode-v2-mcp-sidecar/run", source => source
    .replace("ADDON_CHANNEL=stable", "ADDON_CHANNEL=beta")
    .replace("OPENCODE_DECISION_NOTES_DIR:-/homeassistant/opencode}", "OPENCODE_DECISION_NOTES_DIR:-/homeassistant/opencode_beta}")],
  ["rootfs/opt/ha-lsp-server/server.js", patternChannel],
  ["Dockerfile", source => source
    .replace("ARG HAB_VERSION=1.10.0", "ARG HAB_VERSION=1.12.1")
    .replace("ARG HAB_REVISION=7c2883b7cca0d57db87eea82ed7e8dfefcbcceb2", "ARG HAB_REVISION=822acf9f8fedbc6bd00957132feabfb1988d24a1")],
  ["rootfs/opt/opencode-assist/install.py", source => source.replace('OWNER = "ha_opencode"', 'OWNER = "ha_opencode_beta"')],
  ["rootfs/opt/opencode-v2-homeassistant/mcp-startup.js", source => source
    .replace('state.channel !== "stable"', 'state.channel !== "beta"')
    .replaceAll('channel: "stable"', 'channel: "beta"')],
]);

test("beta carries every shared stable runtime/build file except reviewed divergences", () => {
  const files = execFileSync("git", ["ls-files", "-z", "--",
    "ha_opencode/rootfs", "ha_opencode/compat", "ha_opencode/Dockerfile", "ha_opencode/.dockerignore", "ha_opencode/test/hab-cli-fixture.mjs",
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
    let expected = reviewed.has(relative) ? reviewed.get(relative)(stable(relative)) : stable(relative);
    if (relative === "Dockerfile") {
      expected = expected.replace("COPY rootfs/opt/ha-mcp-server/package*.json",
        "COPY rootfs/opt/opencode-v2-homeassistant/scripts/patch-pacote.js /opt/opencode-v2-homeassistant/scripts/\nCOPY rootfs/opt/ha-mcp-server/package*.json");
    }
    assert.equal(current, expected, `Unreviewed stable/beta divergence: ${relative}`);
  }
  for (const file of reviewed.keys()) {
    assert.ok(files.includes(`ha_opencode/${file}`), `Remove stale divergence entry: ${file}`);
    assert.notEqual(beta(file), stable(file), `Reconciled file no longer needs an exception: ${file}`);
  }
});

test("beta preserves stable project-upgrade repair and HAB cache integration", () => {
  const migration = "rootfs/usr/local/bin/opencode-v2-migrate.py";
  assert.equal(beta(migration), stable(migration));
  const server = "rootfs/opt/ha-mcp-server/index.js";
  const fixture = "test/fixtures/opencode-v2-project-upgrade.py";
  assert.equal(beta(fixture), stable(fixture));
  const cacheHook = /await withHabRegistryInvalidation\(request,[\s\S]+?runCancellableExecFile\("\/usr\/local\/bin\/hab"/;
  assert.match(beta(server), cacheHook);
  assert.equal(beta(server).match(cacheHook)[0], stable(server).match(cacheHook)[0]);
});

test("beta HAB build overrides match the reviewed image pins", () => {
  for (const key of ["HAB_VERSION", "HAB_REVISION"]) {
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
