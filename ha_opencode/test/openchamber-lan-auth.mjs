// Actual pinned native auth implementation, isolated from any user settings.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const source = process.env.OPENCHAMBER_TEST_SOURCE || "/opt/openchamber-preview";
const { createRemoteClientAuthRuntime } = await import(pathToFileURL(path.join(source, "packages/web/build/server/lib/client-auth/remote-clients.js")));
const authModule = pathToFileURL(path.join(source, "packages/web/build/server/lib/ui-auth/ui-auth.js")).href;
const passkeysModule = pathToFileURL(path.join(source, "packages/web/build/server/lib/ui-auth/ui-passkeys.js")).href;
const req = (body = {}, headers = {}) => ({ body, headers: { host: "code.example.test", "x-forwarded-proto": "https", ...headers }, secure: true, ip: "192.0.2.10", path: "/auth/session", method: "POST" });
function response() {
  return { statusCode: 200, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    json(value) { this.body = value; return this; },
    type() { return this; }, send(value) { this.body = value; return this; },
  };
}

test("native UI login and paired credentials expire at app activation without changing persistent settings", { timeout: 15000 }, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ha-native-lan-auth-"));
  const data = path.join(root, "persistent");
  const auth = path.join(root, "runtime-auth");
  await fs.mkdir(data);
  await fs.mkdir(auth, { mode: 0o700 });
  await fs.writeFile(path.join(data, "settings.json"), '{"fixture":"preserve"}');
  process.env.OPENCHAMBER_DATA_DIR = data;
  process.env.OPENCHAMBER_AUTH_DIR = auth;
  const controllers = [];
  try {
    const activate = async (generation, password) => {
      const { createUiAuth } = await import(`${authModule}?activation=${generation}`);
      const clients = createRemoteClientAuthRuntime({ fsPromises: fs, path, crypto, storePath: path.join(auth, "remote-clients.json") });
      const controller = createUiAuth({ password, clientAuthController: clients, readSettingsFromDiskMigrated: async () => ({}) });
      controllers.push(controller);
      return controller;
    };
    const first = await activate(1, "fixture-first-password");
    const wrong = response();
    await first.handleSessionCreate(req({ password: "wrong" }), wrong);
    assert.equal(wrong.statusCode, 401);
    const login = response();
    await first.handleSessionCreate(req({ password: "fixture-first-password", issueClientToken: true }), login);
    assert.equal(login.statusCode, 200);
    assert.equal(login.body.authenticated, true);
    const cookie = login.headers["set-cookie"];
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    const oldCookie = cookie.split(";")[0];
    const oldBearer = `Bearer ${login.body.clientToken}`;
    assert.ok(login.body.clientToken);
    for (const headers of [{ cookie: oldCookie }, { authorization: oldBearer }]) {
      const status = response();
      await first.handleSessionStatus(req({}, headers), status);
      assert.equal(status.body.authenticated, true);
    }
    await fs.access(path.join(auth, "jwt-secret"));
    await assert.rejects(fs.access(path.join(data, "jwt-secret")));
    first.dispose();
    await fs.rm(auth, { recursive: true });
    await fs.mkdir(auth, { mode: 0o700 });
    const second = await activate(2, "fixture-rotated-password");
    for (const headers of [{ cookie: oldCookie }, { authorization: oldBearer }]) {
      const status = response();
      await second.handleSessionStatus(req({}, headers), status);
      assert.equal(status.statusCode, 401);
      assert.equal(status.body.authenticated, false);
    }
    const oldLogin = response();
    await second.handleSessionCreate(req({ password: "fixture-first-password" }), oldLogin);
    assert.equal(oldLogin.statusCode, 401);
    const newLogin = response();
    await second.handleSessionCreate(req({ password: "fixture-rotated-password" }), newLogin);
    assert.equal(newLogin.body.authenticated, true);
    assert.equal(await fs.readFile(path.join(data, "settings.json"), "utf8"), '{"fixture":"preserve"}');
  } finally {
    for (const controller of controllers) controller.dispose();
    delete process.env.OPENCHAMBER_DATA_DIR;
    delete process.env.OPENCHAMBER_AUTH_DIR;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("persistent auth directory keeps UI credentials and passkey binding across activation; rotation clears both", { timeout: 20000 }, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ha-native-lan-auth-persistent-"));
  const data = path.join(root, "persistent");
  const auth = path.join(root, "persistent-auth");
  await fs.mkdir(data);
  await fs.mkdir(auth, { mode: 0o700 });
  process.env.OPENCHAMBER_DATA_DIR = data;
  process.env.OPENCHAMBER_AUTH_DIR = auth;
  const controllers = [];
  try {
    const activate = async (generation, password) => {
      const { createUiAuth } = await import(`${authModule}?activation=persistent-${generation}`);
      const clients = createRemoteClientAuthRuntime({ fsPromises: fs, path, crypto, storePath: path.join(auth, "remote-clients.json") });
      const controller = createUiAuth({ password, clientAuthController: clients, readSettingsFromDiskMigrated: async () => ({}) });
      controllers.push(controller);
      return controller;
    };
    const password = "fixture-persistent-password";
    const first = await activate(1, password);
    const login = response();
    await first.handleSessionCreate(req({ password, issueClientToken: true }), login);
    assert.equal(login.statusCode, 200);
    const cookie = login.headers["set-cookie"].split(";")[0];
    const bearer = `Bearer ${login.body.clientToken}`;
    const secret = (await fs.readFile(path.join(auth, "jwt-secret"), "utf8")).trim();
    const binding = crypto.createHmac("sha256", secret).update(password).digest("hex");
    const storeFile = path.join(data, "ui-passkeys.json");
    await fs.writeFile(storeFile, JSON.stringify({
      version: 1,
      userID: crypto.randomBytes(32).toString("base64url"),
      passwordBinding: binding,
      passkeys: [{
        id: "fixture-passkey", publicKey: crypto.randomBytes(32).toString("base64url"), counter: 0,
        transports: [], deviceType: "singleDevice", backedUp: false, createdAt: 1, lastUsedAt: null,
        label: "Fixture", rpID: "code.example.test", accountId: null, accessEpoch: null,
      }],
    }));
    const { createUiPasskeys } = await import(passkeysModule);
    const passkeyCount = passwordBinding => {
      const passkeys = createUiPasskeys({ passwordBinding, storeFile });
      try { return passkeys.getStatus(req()).passkeyCount; } finally { passkeys.dispose(); }
    };
    assert.equal(passkeyCount(binding), 1);
    first.dispose();

    const second = await activate(2, password);
    const secondSecret = (await fs.readFile(path.join(auth, "jwt-secret"), "utf8")).trim();
    assert.equal(secondSecret, secret);
    for (const headers of [{ cookie }, { authorization: bearer }]) {
      const status = response();
      await second.handleSessionStatus(req({}, headers), status);
      assert.equal(status.body.authenticated, true);
    }
    assert.equal(passkeyCount(crypto.createHmac("sha256", secondSecret).update(password).digest("hex")), 1);
    second.dispose();

    await fs.rm(auth, { recursive: true });
    await fs.mkdir(auth, { mode: 0o700 });
    const third = await activate(3, "fixture-rotated-password");
    const thirdSecret = (await fs.readFile(path.join(auth, "jwt-secret"), "utf8")).trim();
    assert.notEqual(thirdSecret, secret);
    for (const headers of [{ cookie }, { authorization: bearer }]) {
      const status = response();
      await third.handleSessionStatus(req({}, headers), status);
      assert.equal(status.body.authenticated, false);
    }
    assert.equal(passkeyCount(crypto.createHmac("sha256", thirdSecret).update("fixture-rotated-password").digest("hex")), 0);
  } finally {
    for (const controller of controllers) controller.dispose();
    delete process.env.OPENCHAMBER_DATA_DIR;
    delete process.env.OPENCHAMBER_AUTH_DIR;
    await fs.rm(root, { recursive: true, force: true });
  }
});
