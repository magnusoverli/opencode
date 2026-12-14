import assert from "node:assert/strict";
import { test } from "node:test";
import { constants } from "node:fs";
import { createContextSetup, CONTEXT_MARKER, readContextSource } from "../rootfs/opt/opencode-v2-homeassistant/context.js";
import { buildManagedConfig, DEFAULT_CONTEXT_PACKAGE } from "../rootfs/opt/opencode-v2-homeassistant/managed-config.js";

const local = "/homeassistant/AGENTS.local.md";
const failure = code => Object.assign(new Error("private details"), { code });

test("transient context opens retry without disabling link or FIFO protection", async () => {
  let attempts = 0;
  const text = await readContextSource(local, async (path, flags) => {
    assert.equal(path, local);
    assert.ok(flags & constants.O_NOFOLLOW);
    assert.ok(flags & constants.O_NONBLOCK);
    if (++attempts === 1) throw failure("EAGAIN");
    return {
      stat: async () => ({ isFile: () => true }),
      read: async buffer => ({ bytesRead: buffer.write("standing rules") }),
      close: async () => {},
    };
  });
  assert.equal(attempts, 2);
  assert.equal(text, "standing rules");
});

test("missing optional context files are skipped silently", async t => {
  const warn = t.mock.method(console, "warn", () => {});
  const missing = async () => { throw failure("ENOENT"); };
  for (const path of [local, "/data/context/decision-notes.md", "/data/context/home-briefing.md"]) {
    assert.equal(await readContextSource(path, missing), "");
  }
  assert.equal(warn.mock.callCount(), 0);
});

test("unreadable rules and missing required sources fail closed", async () => {
  const missing = async () => { throw failure("ENOENT"); };
  await assert.rejects(readContextSource("/opt/opencode-v2-homeassistant/WORKSPACE.md", missing), /WORKSPACE.md \(ENOENT\)$/);
  let attempts = 0;
  await assert.rejects(readContextSource(local, async () => {
    attempts++;
    throw failure("EAGAIN");
  }), { message: `Home Assistant context source unavailable: ${local} (EAGAIN)` });
  assert.equal(attempts, 3);
  await assert.rejects(readContextSource(local, async () => { throw failure("ELOOP"); }), /AGENTS.local.md \(ELOOP\)$/);
});

test("unreadable generated context warns without leaking raw errors or aborting", async t => {
  const warn = t.mock.method(console, "warn", () => {});
  for (const path of ["/data/context/decision-notes.md", "/data/context/home-briefing.md"]) {
    assert.equal(await readContextSource(path, async () => { throw failure("private details"); }), "");
    assert.deepEqual(warn.mock.calls.at(-1).arguments, [`Home Assistant context source unavailable: ${path} (UNKNOWN)`]);
  }
});

test("context reaches initial and continuation requests with MCP disabled, updates, and never accumulates", async () => {
  const config = buildManagedConfig({ pluginEnabled: false });
  const options = config.plugins.find((plugin) => plugin.package === DEFAULT_CONTEXT_PACKAGE).options;
  const hooks = new Map();
  const disposed = [];
  let briefing = "fixture-home-context";
  const dispose = await createContextSetup({
    readSource: async (path) => path.endsWith("home-briefing.md") ? briefing : "",
  })({ options, session: { async hook(name, fn) {
    hooks.set(name, fn);
    return { async dispose() { disposed.push(name); } };
  } } });
  const event = { agent: "build", system: [{ type: "text", text: "upstream-provider-identity" }], messages: [] };
  await hooks.get("context")(event);
  assert.match(event.system[1].text, /fixture-home-context/);
  briefing = "updated-after-tool-call";
  await hooks.get("context")(event);
  assert.equal(event.system.length, 2);
  assert.match(event.system[1].text, /updated-after-tool-call/);
  assert.doesNotMatch(event.system[1].text, /fixture-home-context/);
  assert.equal(event.system[0].text, "upstream-provider-identity");
  assert.deepEqual(event.messages, []);
  for (const kind of ["compaction", "generate"]) {
    await hooks.get(kind)(event);
    assert.equal(event.system.filter((part) => part.text.startsWith(CONTEXT_MARKER)).length, 1);
  }
  await dispose();
  assert.deepEqual(disposed.sort(), ["compaction", "context", "generate"]);
});

test("context rejects arbitrary files before reading them", async () => {
  let read = false;
  await assert.rejects(createContextSetup({ readSource: async () => { read = true; } })({
    options: { files: ["/data/options.json"] },
  }), /allowlisted/);
  assert.equal(read, false);
});

test("native-only configuration loads its bounded instructions without requiring bundled capabilities", async () => {
  const config = buildManagedConfig({ nativeMcpEnabled: true });
  const options = config.plugins.find((plugin) => plugin.package === DEFAULT_CONTEXT_PACKAGE).options;
  const hooks = new Map();
  const dispose = await createContextSetup({
    readSource: async (path) => path.endsWith("MCP_NATIVE_INSTRUCTIONS.md") ? "fixture-native-routing" : "",
  })({ options, session: { async hook(kind, fn) { hooks.set(kind, fn); return { async dispose() {} }; } } });
  const event = { system: [], messages: [] };
  await hooks.get("context")(event);
  assert.match(event.system[0].text, /fixture-native-routing/);
  await dispose();
});
