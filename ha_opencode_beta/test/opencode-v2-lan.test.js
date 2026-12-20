const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { test } = require("node:test");

const root = "../rootfs/opt/opencode-v2-homeassistant/";
const password = "fixture-lan-password";
const backendPassword = "fixture-backend-password";
const authorization = `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`;
const origin = "https://code.example.test";
const baseHeaders = { host: "code.example.test", "x-forwarded-proto": "https", "x-forwarded-for": "192.0.2.10", authorization };

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

function request(port, { path = "/api/info", method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path, method, headers: { ...baseHeaders, ...headers } }, (res) => {
      const data = [];
      res.on("data", (chunk) => data.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(data).toString() }));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(body);
  });
}

async function fixture(t, settings = {}) {
  const calls = [];
  const upstream = http.createServer((req, res) => {
    calls.push(req);
    if (req.url === "/api/event") { res.writeHead(200, { "content-type": "text/event-stream" }); res.write("data: ready\n\n"); return; }
    if (req.url === "/auth/session") {
      res.writeHead(401, { "set-cookie": "oc_ui_session=; HttpOnly; Secure; SameSite=Lax", "content-type": "application/json" });
      res.end('{"authenticated":false}');
      return;
    }
    const data = [];
    req.on("data", (chunk) => data.push(chunk));
    req.on("end", () => res.writeHead(200, req.headers.origin ? { "access-control-allow-origin": req.headers.origin } : {}).end(JSON.stringify({ method: req.method, body: Buffer.concat(data).toString(),
      authenticated: req.headers.authorization === `Basic ${Buffer.from(`opencode:${backendPassword}`).toString("base64")}`,
      cookie: req.headers.cookie, origin: req.headers.origin, ingress: req.headers["x-ingress-path"],
      forwarded: req.headers.forwarded, proto: req.headers["x-forwarded-proto"], client: req.headers["x-forwarded-for"],
    })));
  });
  const upstreamPort = await listen(upstream);
  const { createLanProxy } = await import(`${root}lan-proxy.js`);
  const proxy = createLanProxy({ mode: "api", origin, proxies: ["127.0.0.1"], password, backendPassword,
    upstreamPort, corsOrigins: ["https://client.example.test"], ...settings });
  const port = await listen(proxy.server);
  t.after(async () => {
    await proxy.close();
    upstream.closeAllConnections();
    await new Promise((resolve) => upstream.close(resolve));
  });
  return { port, calls, proxy, upstream };
}

test("LAN options fail closed without logging values and allow a disabled legacy configuration", async () => {
  const { parseLanOptions } = await import(`${root}lan-config.js`);
  assert.deepEqual(parseLanOptions({ enable_server: false, cors_origins: ["legacy"] }), { apiEnabled: false, uiEnabled: false });
  const options = { enable_server: true, lan_password: password, lan_trusted_proxies: ["127.0.0.1"], server_public_url: origin };
  assert.equal(parseLanOptions(options).apiOrigin, origin);
  for (const override of [{ lan_password: "short" }, { lan_trusted_proxies: [] }, { lan_trusted_proxies: ["0.0.0.0/0"] },
    { server_public_url: "http://code.test" }, { server_public_url: "https://user:private@code.test" },
    { server_public_url: "https://code.test/path" }, { cors_origins: ["*"] },
    { enable_openchamber_lan: true, interface_mode: "terminal" }]) {
    assert.throws(() => parseLanOptions({ ...options, ...override }), (error) => !error.message.includes(password) && !error.message.includes("user:private"));
  }
});

test("aliases are optional, bounded, canonical and scoped to the enabled frontend", async () => {
  const { parseLanOptions } = await import(`${root}lan-config.js`);
  const options = { enable_server: true, lan_password: password, lan_trusted_proxies: ["127.0.0.1"], server_public_url: origin };
  const alias = "https://ALIAS.test:443/";
  assert.deepEqual(parseLanOptions({ ...options, server_public_url_aliases: [alias] }).apiAliases, ["https://alias.test"]);
  for (const values of [alias, [alias, "https://alias.test"], [origin], Array(8).fill(alias),
    ["http://alias.test"], [null], ["https://*.test"], ["https://alias.test/path/.."], ["https://alias.test?"]]) {
    assert.throws(() => parseLanOptions({ ...options, server_public_url_aliases: values }), /server_public_url_aliases/);
  }
  const direct = { ...options, server_public_url: "http://192.168.5.33:4096", server_direct_subnet: "192.168.5.0/24",
    server_desktop_app: true, enable_openchamber_lan: true, interface_mode: "openchamber",
    openchamber_public_url: origin, openchamber_public_url_aliases: [alias] };
  assert.deepEqual(parseLanOptions(direct).uiAliases, ["https://alias.test"]);
  assert.throws(() => parseLanOptions({ ...direct, server_public_url_aliases: [alias] }), /requires reverse-proxy/);
});

test("each HTTPS alias routes to its own authority without granting cross-origin credentials", async t => {
  const alias = "https://tail.example.test:4097";
  for (const mode of ["api", "ui"]) {
    const { port, calls } = await fixture(t, { mode, aliases: [alias] });
    for (const [here, other] of [[alias, origin], [origin, alias]]) {
      const host = new URL(here).host;
      const headers = { host, "x-forwarded-host": host, origin: here };
      assert.equal((await request(port, { method: "POST", headers })).status, 200);
      assert.equal(calls.at(-1).headers.host, host);
      assert.equal(calls.at(-1).headers["x-forwarded-host"], host);
      const before = calls.length;
      for (const method of ["GET", "OPTIONS", "POST"]) {
        const res = await request(port, { method, headers: { ...headers, origin: other, "access-control-request-method": "POST" } });
        assert.equal(res.status, 403);
        assert.equal(res.headers["access-control-allow-origin"], undefined);
      }
      assert.equal((await request(port, { headers: { ...headers, "x-forwarded-host": new URL(other).host } })).status, 403);
      assert.equal(calls.length, before);
    }
    if (mode === "api") {
      const atAlias = { host: new URL(alias).host, origin: alias };
      const issued = await request(port, { path: "/api/pair", method: "POST", headers: atAlias });
      const path = `/auth/connect/${JSON.parse(issued.text).code}`;
      assert.equal((await request(port, { path })).status, 401); // wrong address cannot consume the code
      const redeemed = await request(port, { path, headers: { ...atAlias, accept: "text/html" } });
      assert.equal(redeemed.status, 303);
      const cookie = redeemed.headers["set-cookie"][0].split(";")[0];
      assert.match(cookie, /^opencode_session_4097=/);
      assert.equal((await request(port, { headers: { ...atAlias, authorization: "", cookie } })).status, 200);
      assert.equal((await request(port, { headers: { authorization: "", cookie: cookie.replace("_4097=", "=") } })).status, 401);
      const cross = await request(port, { headers: { ...atAlias, origin: "https://client.example.test" } });
      assert.equal(cross.headers["access-control-allow-origin"], "https://client.example.test");
    }
  }
});

test("startup preflight reports all invalid LAN prerequisites together without disclosing saved values", (t) => {
  const fs = require("node:fs");
  const path = require("node:path");
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "opencode-lan-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "options.json");
  function check(options) {
    fs.writeFileSync(file, JSON.stringify(options));
    return require("node:child_process").spawnSync(process.execPath,
      [require.resolve(`${root}lan-config.js`), "--check", file], { encoding: "utf8" });
  }
  const invalid = check({ enable_server: true, lan_password: "short-private", lan_trusted_proxies: [],
    server_public_url: "", access_token: "private-test-token" });
  assert.equal(invalid.status, 1);
  for (const field of ["lan_password", "lan_trusted_proxies", "server_public_url"]) assert.match(invalid.stderr, new RegExp(field));
  assert.doesNotMatch(invalid.stderr, /short-private|private-test-token/);
  assert.equal(invalid.stdout, "");
  for (const options of [{ enable_server: false }, { enable_server: true, server_desktop_app: true,
    lan_password: password, lan_trusted_proxies: ["192.0.2.1"], server_public_url: origin }]) {
    const valid = check(options);
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(valid.stdout + valid.stderr, "");
  }
});

test("API frontend authenticates separately and forwards bodies without credential or header leakage", async (t) => {
  const { port } = await fixture(t);
  const res = await request(port, { method: "POST", headers: { "content-type": "application/json", cookie: "ambient-cookie", forwarded: "spoofed", "x-ingress-path": "/spoofed" }, body: '{"fixture":true}' });
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.text), { method: "POST", body: '{"fixture":true}', authenticated: true, proto: "https", client: "192.0.2.10" });
  assert.ok(!res.text.includes(password) && !res.text.includes(backendPassword));
});

test("LAN pairing terminates device auth locally, revokes independently and never forwards tokens", async t => {
  const { port, calls } = await fixture(t);
  const issue = async () => JSON.parse((await request(port, { path: "/api/pair", method: "POST" })).text).code;
  const code = await issue();
  const redeemed = await request(port, { path: `/auth/connect/${code}`, headers: { authorization: "" } });
  assert.equal(redeemed.status, 200);
  const token = JSON.parse(redeemed.text).token;
  const deviceAuthorization = `Basic ${Buffer.from(`opencode:${token}`).toString("base64")}`;
  assert.equal((await request(port, { path: `/auth/connect/${code}`, headers: { authorization: "" } })).status, 401);
  assert.equal(calls.length, 0);
  const authenticated = await request(port, { headers: { authorization: deviceAuthorization } });
  assert.equal(authenticated.status, 200);
  assert.equal(JSON.parse(authenticated.text).authenticated, true);
  assert.ok(!calls[0].headers.authorization.includes(token));
  assert.equal((await request(port, { path: "/api/pair", method: "POST", headers: { authorization: deviceAuthorization } })).status, 403);
  assert.equal((await request(port, { path: "/api/lan/devices", headers: { authorization: deviceAuthorization } })).status, 403);
  const devices = JSON.parse((await request(port, { path: "/api/lan/devices" })).text).devices;
  assert.equal(devices.length, 1);
  assert.ok(!JSON.stringify(devices).includes(token));
  const other = JSON.parse((await request(port, { path: `/auth/connect/${await issue()}`, headers: { authorization: "" } })).text).token;
  assert.equal((await request(port, { path: `/api/lan/devices/${devices[0].id}`, method: "DELETE" })).status, 200);
  assert.equal((await request(port, { headers: { authorization: deviceAuthorization } })).status, 401);
  assert.equal((await request(port, { headers: { authorization: `Basic ${Buffer.from(`opencode:${other}`).toString("base64")}` } })).status, 200);
});

test("file-backed LAN device pairing survives frontend restart and reports persistence", async t => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-lan-pairing-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.chmodSync(directory, 0o700);
  const pairingFile = path.join(directory, "lan-pairing.json");
  const first = await fixture(t, { pairingFile });
  const code = JSON.parse((await request(first.port, { path: "/api/pair", method: "POST" })).text).code;
  const token = JSON.parse((await request(first.port, { path: `/auth/connect/${code}`, headers: { authorization: "" } })).text).token;
  const authorization = `Basic ${Buffer.from(`opencode:${token}`).toString("base64")}`;
  const devices = JSON.parse((await request(first.port, { path: "/api/lan/devices" })).text);
  assert.equal(devices.restart_revokes_all, false);
  assert.ok(!JSON.stringify(devices).includes(token));
  assert.ok(!fs.readFileSync(pairingFile, "utf8").includes(token));

  const second = await fixture(t, { pairingFile });
  assert.equal((await request(second.port, { headers: { authorization } })).status, 200);
  assert.equal(JSON.parse((await request(second.port, { path: "/api/lan/devices" })).text).devices.length, 1);
});

test("browser pairing uses a secure local cookie and same-origin mutation checks", async t => {
  const { port } = await fixture(t);
  const code = JSON.parse((await request(port, { path: "/api/pair", method: "POST" })).text).code;
  const redemption = await request(port, { path: `/auth/connect/${code}`, headers: { authorization: "", accept: "text/html" } });
  assert.equal(redemption.status, 303);
  const cookie = redemption.headers["set-cookie"][0];
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  const headers = { authorization: "", cookie: cookie.split(";")[0] };
  assert.equal((await request(port, { headers })).status, 200);
  assert.equal((await request(port, { method: "POST", headers })).status, 403);
  assert.equal((await request(port, { method: "POST", headers: { ...headers, origin } })).status, 200);
});

test("revoking a LAN device closes its active SSE and WebSocket connections", async t => {
  const { port, upstream } = await fixture(t);
  const code = JSON.parse((await request(port, { path: "/api/pair", method: "POST" })).text).code;
  const token = JSON.parse((await request(port, { path: `/auth/connect/${code}`, headers: { authorization: "" } })).text).token;
  const auth = `Basic ${Buffer.from(`opencode:${token}`).toString("base64")}`;
  const devices = JSON.parse((await request(port, { path: "/api/lan/devices" })).text).devices;
  const stream = await new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/event", headers: { ...baseHeaders, authorization: auth } }, resolve);
    req.on("error", reject);
  });
  stream.resume();
  const streamClosed = new Promise(resolve => { stream.once("close", resolve); stream.on("error", () => {}); });
  upstream.on("upgrade", (req, socket) => {
    assert.equal(req.headers.authorization, `Basic ${Buffer.from(`opencode:${backendPassword}`).toString("base64")}`);
    socket.write("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n");
    socket.on("error", () => {}); socket.on("end", () => socket.end());
  });
  const socket = await new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/api/pty/fixture/connect", headers: {
      ...baseHeaders, authorization: auth, connection: "Upgrade", upgrade: "websocket",
    } });
    req.on("error", reject); req.on("upgrade", (_res, socket) => resolve(socket));
    req.on("response", res => { res.resume(); reject(new Error("Device WebSocket was rejected")); }); req.end();
  });
  const socketClosed = new Promise(resolve => { socket.once("close", resolve); socket.on("error", () => {}); });
  socket.resume();
  assert.equal((await request(port, { path: `/api/lan/devices/${devices[0].id}`, method: "DELETE" })).status, 200);
  await Promise.all([streamClosed, socketClosed]);
  assert.equal((await request(port, { headers: { authorization: auth } })).status, 401);
});

test("rejects wrong LAN credentials, direct HTTP, spoofed authority/origin and internal routes before upstream", async (t) => {
  const { port, calls } = await fixture(t);
  for (const [headers, status] of [
    [{ authorization: "" }, 401], [{ authorization: `Basic ${Buffer.from(`opencode:${backendPassword}`).toString("base64")}` }, 401],
    [{ "x-forwarded-proto": "http" }, 403], [{ "x-forwarded-proto": "https,http" }, 403],
    [{ host: "evil.test" }, 403], [{ "x-forwarded-host": "evil.test" }, 403],
    [{ origin: "null" }, 403], [{ origin: "https://evil.test" }, 403],
    [{ "x-forwarded-for": "192.0.2.10, 192.0.2.11" }, 403],
  ]) assert.equal((await request(port, { headers })).status, status);
  for (const path of ["/api/ha-editor-lsp/diagnostics", "/api/%68a-editor-lsp/diagnostics", "/api/hassio_ingress/test", "/__ha_openchamber_update_check"]) {
    assert.equal((await request(port, { path })).status, 403);
  }
  assert.equal(calls.length, 0);
});

test("requires the actual socket peer to be trusted regardless of forwarding headers", async (t) => {
  const { port, calls } = await fixture(t, { proxies: ["192.0.2.2"] });
  assert.equal((await request(port)).status, 403);
  assert.equal(calls.length, 0);
});

test("CORS preflight is exact-origin and actual requests still require authentication", async (t) => {
  const { port, calls } = await fixture(t);
  const headers = { authorization: "", origin: "https://client.example.test", "access-control-request-method": "POST" };
  const preflight = await request(port, { method: "OPTIONS", headers });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers["access-control-allow-origin"], headers.origin);
  assert.equal((await request(port, { headers })).status, 401);
  assert.equal((await request(port, { method: "OPTIONS", headers: { ...headers, origin: "https://evil.test" } })).status, 403);
  assert.equal(calls.length, 0);
});

test("UI frontend retains native authentication, secure cookies and strict same-origin writes", async (t) => {
  const { port, calls } = await fixture(t, { mode: "ui" });
  assert.equal((await request(port, { path: "/auth/session", method: "POST" })).status, 403);
  assert.equal((await request(port, { path: "/auth/session", method: "POST", headers: { origin: "https://client.example.test" } })).status, 403);
  const res = await request(port, { path: "/auth/session", method: "POST", headers: { origin, authorization: "", "content-type": "application/json" }, body: '{"password":"incorrect"}' });
  assert.equal(res.status, 401);
  assert.ok(res.headers["set-cookie"][0].includes("Secure"));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.authorization, "");
});

test("OpenChamber native-app access is opt-in, UI-only and limited to packaged origins", async (t) => {
  const { parseLanOptions } = await import(`${root}lan-config.js`);
  const options = { enable_openchamber_lan: true, interface_mode: "openchamber", lan_password: password,
    lan_trusted_proxies: ["127.0.0.1"], openchamber_public_url: origin };
  assert.equal(parseLanOptions(options).nativeApps, false);
  assert.equal(parseLanOptions({ ...options, openchamber_lan_native_apps: true }).nativeApps, true);
  assert.equal(parseLanOptions({ ...options, enable_openchamber_lan: false, enable_server: true,
    server_public_url: origin, openchamber_lan_native_apps: true }).nativeApps, false);
  assert.throws(() => parseLanOptions({ ...options, openchamber_lan_native_apps: "yes" }), /openchamber_lan_native_apps/);

  const { port, calls } = await fixture(t, { mode: "ui", nativeApps: true });
  const login = { path: "/api/fixture", method: "POST", headers: { authorization: "" } };
  assert.equal((await request(port, login)).status, 200);
  const app = await request(port, { ...login, headers: { authorization: "", origin: "openchamber-ui://app" } });
  assert.equal(app.status, 200);
  assert.equal(app.headers["access-control-allow-origin"], "openchamber-ui://app");
  assert.equal((await request(port, { ...login, headers: { authorization: "", origin: "https://localhost" } })).status, 200);
  const own = await request(port, { ...login, headers: { authorization: "", origin } });
  assert.equal(own.headers["access-control-allow-origin"], undefined);
  const before = calls.length;
  for (const bad of ["null", "https://evil.test", "openchamber-ui://evil", "http://localhost"]) {
    assert.equal((await request(port, { ...login, headers: { authorization: "", origin: bad } })).status, 403);
  }
  assert.equal(calls.length, before);

  const off = await fixture(t, { mode: "ui" });
  assert.equal((await request(off.port, { ...login, headers: { authorization: "", origin: "openchamber-ui://app" } })).status, 403);
  assert.equal((await request(off.port, login)).status, 403);
  const api = await fixture(t, { nativeApps: true });
  assert.equal((await request(api.port, { headers: { origin: "openchamber-ui://app" } })).status, 403);
});

test("OpenCode desktop app access is opt-in, API-only and limited to its renderer origin", async (t) => {
  const { parseLanOptions } = await import(`${root}lan-config.js`);
  const options = { enable_server: true, lan_password: password, lan_trusted_proxies: ["127.0.0.1"], server_public_url: origin };
  assert.equal(parseLanOptions(options).desktopApps, false);
  assert.equal(parseLanOptions({ ...options, server_desktop_app: true }).desktopApps, true);
  assert.equal(parseLanOptions({ enable_openchamber_lan: true, interface_mode: "openchamber", lan_password: password,
    lan_trusted_proxies: ["127.0.0.1"], openchamber_public_url: origin, server_desktop_app: true }).desktopApps, false);
  assert.throws(() => parseLanOptions({ ...options, server_desktop_app: "yes" }), /server_desktop_app/);

  const app = "oc://renderer";
  const preflightHeaders = { authorization: "", origin: app, "access-control-request-method": "GET",
    "access-control-request-headers": "authorization, x-opencode-capabilities, x-opencode-directory" };
  const { port, calls } = await fixture(t, { desktopApps: true });
  const preflight = await request(port, { method: "OPTIONS", headers: preflightHeaders });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers["access-control-allow-origin"], app);
  for (const name of ["authorization", "x-opencode-capabilities", "x-opencode-directory"]) {
    assert.match(preflight.headers["access-control-allow-headers"], new RegExp(`\\b${name}\\b`));
  }
  assert.equal(calls.length, 0);
  assert.equal((await request(port, { headers: { authorization: "", origin: app } })).status, 401);
  const authorized = await request(port, { path: "/api/fixture", headers: { origin: app } });
  assert.equal(authorized.status, 200);
  assert.equal(authorized.headers["access-control-allow-origin"], app);
  assert.equal(JSON.parse(authorized.text).origin, undefined);
  for (const bad of ["oc://evil", "oc://renderer.evil", "null", "openchamber-ui://app"]) {
    assert.equal((await request(port, { method: "OPTIONS", headers: { ...preflightHeaders, origin: bad } })).status, 403);
  }

  const off = await fixture(t);
  assert.equal((await request(off.port, { method: "OPTIONS", headers: preflightHeaders })).status, 403);
  assert.equal((await request(off.port, { headers: { origin: app } })).status, 403);
  const ui = await fixture(t, { mode: "ui", desktopApps: true });
  assert.equal((await request(ui.port, { path: "/api/fixture", method: "POST", headers: { authorization: "", origin: app } })).status, 403);
});

test("closing a frontend terminates existing SSE streams for app-restart credential rotation", async (t) => {
  const { port, proxy } = await fixture(t);
  const response = await new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/event", headers: baseHeaders }, resolve);
    req.on("error", reject);
  });
  response.resume();
  const closed = new Promise((resolve) => { response.once("close", resolve); response.on("error", () => {}); });
  await proxy.close();
  await closed;
});

test("WebSocket upgrades require LAN authentication and are closed with their frontend", async (t) => {
  const { port, proxy, upstream } = await fixture(t);
  let upgraded = false;
  upstream.on("upgrade", (req, socket) => {
    upgraded = true;
    assert.equal(req.headers.authorization, `Basic ${Buffer.from(`opencode:${backendPassword}`).toString("base64")}`);
    socket.write("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n");
    socket.on("error", () => {});
    socket.on("end", () => socket.end());
  });
  const upgrade = (auth) => new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/api/pty/fixture/connect", headers: { ...baseHeaders, authorization: auth, connection: "Upgrade", upgrade: "websocket" } });
    req.on("error", reject);
    req.on("response", (res) => { res.resume(); resolve({ status: res.statusCode }); });
    req.on("upgrade", (res, socket) => resolve({ status: res.statusCode, socket }));
    req.end();
  });
  assert.equal((await upgrade("")).status, 401);
  assert.equal(upgraded, false);
  const result = await upgrade(authorization);
  assert.equal(result.status, 101);
  const closed = once(result.socket, "close");
  await proxy.close();
  result.socket.resume();
  await closed;
});
