import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { preparePersistentLanAuth } from "../rootfs/opt/opencode-v2-homeassistant/lan-auth.js";
import { parseLanOptions } from "../rootfs/opt/opencode-v2-homeassistant/lan-config.js";

const script = path.resolve(import.meta.dirname, "../rootfs/opt/opencode-v2-homeassistant/lan-config.js");
const password = "fixture-lan-password-long";
const base = { enable_server: true, lan_password: password,
  lan_trusted_proxies: ["127.0.0.1"], server_public_url: "https://code.example.test" };
const authFiles = ["jwt-secret", "remote-clients.json", "client-pairing-sessions.json"];

function tempDirectory(t, prefix = "lan-auth-") {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test("LAN options parse and validate persist_lan_sessions", () => {
  assert.equal(parseLanOptions(base).persistSessions, false);
  assert.equal(parseLanOptions({ ...base, persist_lan_sessions: true }).persistSessions, true);
  assert.throws(() => parseLanOptions({ ...base, persist_lan_sessions: "yes" }), /persist_lan_sessions/);
  assert.deepEqual(parseLanOptions({ enable_server: false, persist_lan_sessions: true }), { apiEnabled: false, uiEnabled: false });
});

test("persistent auth state is reused, scoped per frontend and cleared on rotation or disable", t => {
  const root = tempDirectory(t);
  const directory = path.join(root, "auth");
  const prepare = overrides => preparePersistentLanAuth({ directory, apiEnabled: true, uiEnabled: true,
    persistSessions: true, password, ...overrides });

  assert.equal(prepare({}), directory);
  assert.equal(fs.statSync(directory).mode & 0o777, 0o700);
  const binding = fs.readFileSync(path.join(directory, "binding.json"));
  assert.equal(fs.statSync(path.join(directory, "binding.json")).mode & 0o777, 0o600);
  for (const name of [...authFiles, "lan-pairing.json"]) fs.writeFileSync(path.join(directory, name), name, { mode: 0o600 });

  assert.equal(prepare({}), directory);
  for (const name of [...authFiles, "lan-pairing.json"]) assert.ok(fs.existsSync(path.join(directory, name)));

  assert.equal(prepare({ uiEnabled: false }), directory);
  for (const name of authFiles) assert.equal(fs.existsSync(path.join(directory, name)), false);
  assert.ok(fs.existsSync(path.join(directory, "lan-pairing.json")));

  for (const name of authFiles) fs.writeFileSync(path.join(directory, name), name, { mode: 0o600 });
  assert.equal(prepare({ apiEnabled: false }), directory);
  assert.equal(fs.existsSync(path.join(directory, "lan-pairing.json")), false);
  for (const name of authFiles) assert.ok(fs.existsSync(path.join(directory, name)));

  for (const name of [...authFiles, "lan-pairing.json"]) fs.writeFileSync(path.join(directory, name), name, { mode: 0o600 });
  assert.equal(prepare({ password: "fixture-rotated-password" }), directory);
  for (const name of [...authFiles, "lan-pairing.json"]) assert.equal(fs.existsSync(path.join(directory, name)), false);
  assert.notDeepEqual(fs.readFileSync(path.join(directory, "binding.json")), binding);

  fs.writeFileSync(path.join(directory, "jwt-secret"), "stale", { mode: 0o600 });
  fs.writeFileSync(path.join(directory, "binding.json"), "{broken", { mode: 0o600 });
  assert.equal(prepare({}), directory);
  assert.equal(fs.existsSync(path.join(directory, "jwt-secret")), false);

  assert.equal(prepare({ persistSessions: false }), null);
  assert.equal(fs.existsSync(directory), false);
});

test("persistent auth refuses a symlinked state directory", t => {
  const root = tempDirectory(t);
  const outside = path.join(root, "outside");
  const link = path.join(root, "auth-link");
  fs.mkdirSync(outside, { mode: 0o700 });
  fs.symlinkSync(outside, link);
  assert.throws(() => preparePersistentLanAuth({ directory: link, apiEnabled: true, uiEnabled: false,
    persistSessions: true, password }), /Unsafe persistent LAN authentication directory/);
  assert.deepEqual(fs.readdirSync(outside), []);
});

test("LAN staging prepares or removes persistent auth state", t => {
  const root = tempDirectory(t);
  const input = path.join(root, "options.json");
  const authDir = path.join(root, "auth");
  const write = (options, output) => {
    fs.writeFileSync(input, JSON.stringify(options));
    execFileSync(process.execPath, [script, "--write", input, output, authDir]);
    return JSON.parse(fs.readFileSync(output, "utf8"));
  };
  const first = write({ ...base, persist_lan_sessions: true }, path.join(root, "lan-1.json"));
  assert.equal(first.persistSessions, true);
  const bindingPath = path.join(authDir, "binding.json");
  const binding = fs.readFileSync(bindingPath);
  assert.equal(fs.statSync(authDir).mode & 0o777, 0o700);
  assert.equal(fs.statSync(bindingPath).mode & 0o777, 0o600);

  write({ ...base, persist_lan_sessions: true }, path.join(root, "lan-2.json"));
  assert.deepEqual(fs.readFileSync(bindingPath), binding);

  const disabled = write({ ...base, persist_lan_sessions: false }, path.join(root, "lan-3.json"));
  assert.equal(disabled.persistSessions, false);
  assert.equal(fs.existsSync(authDir), false);
});
