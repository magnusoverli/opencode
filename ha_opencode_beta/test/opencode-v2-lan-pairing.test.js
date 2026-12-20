import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createLanPairing, LAN_SESSION_TTL_MS } from "../rootfs/opt/opencode-v2-homeassistant/lan-pairing.js";

test("pairing codes are single-use and devices expire and revoke independently", () => {
  let now = 1;
  const revoked = [];
  const pairing = createLanPairing({ now: () => now, onRevoke: id => revoked.push(id) });
  try {
    const code = pairing.issue();
    const first = pairing.consume(code.code);
    assert.equal(pairing.consume(code.code), null);
    const second = pairing.consume(pairing.issue().code);
    assert.notEqual(first.token, second.token);
    assert.equal(pairing.authenticate(first.token), first.id);
    assert.ok(!JSON.stringify(pairing.list()).includes(first.token));
    pairing.revoke(first.id);
    assert.equal(pairing.authenticate(first.token), null);
    assert.equal(pairing.authenticate(second.token), second.id);
    now += LAN_SESSION_TTL_MS;
    assert.equal(pairing.authenticate(second.token), null);
    assert.deepEqual(revoked, [first.id, second.id]);
  } finally { pairing.close(); }
});

test("expired codes, malformed tokens and capacity overflow fail closed", () => {
  let now = 1;
  const pairing = createLanPairing({ now: () => now });
  try {
    const first = pairing.issue(); now += 300000;
    assert.equal(pairing.consume(first.code), null);
    assert.equal(pairing.authenticate("untrusted"), null);
    for (let i = 0; i < 100; i++) assert.ok(pairing.issue());
    assert.equal(pairing.issue(), null);
  } finally { pairing.close(); }
});

test("file-backed pairing survives restart, persists only digests and still expires and revokes", t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "lan-pairing-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.chmodSync(directory, 0o700);
  const file = path.join(directory, "lan-pairing.json");
  const origin = "https://code.example.test";
  let now = 1_000_000;
  const open = () => createLanPairing({ now: () => now, file });
  const first = open();
  const created = first.consume(first.issue(origin).code, origin);
  first.close();
  const raw = fs.readFileSync(file, "utf8");
  assert.ok(!raw.includes(created.token));
  assert.match(raw, /"digest":"[a-f0-9]{64}"/);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);

  const second = open();
  try {
    assert.equal(second.persistent, true);
    assert.equal(second.authenticate(created.token), created.id);
    assert.equal(second.list().length, 1);
    assert.equal(second.revoke(created.id), true);
  } finally { second.close(); }

  const third = open();
  let next;
  try {
    assert.equal(third.authenticate(created.token), null);
    assert.deepEqual(third.list(), []);
    next = third.consume(third.issue(origin).code, origin);
  } finally { third.close(); }
  now += LAN_SESSION_TTL_MS;
  const expired = open();
  try {
    assert.equal(expired.authenticate(next.token), null);
    assert.deepEqual(expired.list(), []);
  } finally { expired.close(); }
});

test("invalid persistent pairing state is discarded and unsafe files are rejected", t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "lan-pairing-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.chmodSync(directory, 0o700);
  const file = path.join(directory, "lan-pairing.json");
  fs.writeFileSync(file, "{not-json", { mode: 0o600 });
  const recovered = createLanPairing({ file });
  try {
    assert.deepEqual(recovered.list(), []);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { version: 1, sessions: [] });
  } finally { recovered.close(); }
  fs.chmodSync(file, 0o644);
  assert.throws(() => createLanPairing({ file }), /Unsafe persistent LAN authentication state/);
});
