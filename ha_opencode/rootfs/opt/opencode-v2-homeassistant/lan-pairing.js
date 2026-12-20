/** LAN-only authority. Backend password-signed sessions lack individual
 * revocation, so never distribute or accept them at this boundary. Native
 * OpenCode expects POST /api/pair and GET /auth/connect/{code} -> {token}, then
 * Basic opencode:<token>. Browser cookies terminate here, not at the backend.
 */
import { createHash, randomBytes } from "node:crypto";
import { readPrivateJsonFile, writePrivateJsonFile } from "./lan-auth.js";

const digest = value => createHash("sha256").update(value).digest("hex");
export const LAN_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 1000;
const MAX_STORE_BYTES = 1024 * 1024;
const ID_PATTERN = /^[a-f0-9]{24}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DIGEST_PATTERN = /^[a-f0-9]{64}$/;

function parseStoredSessions(value) {
  if (!value || typeof value !== "object" || value.version !== 1
    || !Array.isArray(value.sessions) || value.sessions.length > MAX_SESSIONS) return null;
  const ids = new Set();
  const digests = new Set();
  const entries = [];
  for (const entry of value.sessions) {
    if (!entry || typeof entry !== "object" || !ID_PATTERN.test(entry.id) || !DIGEST_PATTERN.test(entry.digest)
      || typeof entry.origin !== "string" || entry.origin.length > 512
      || !Number.isSafeInteger(entry.created) || !Number.isSafeInteger(entry.expires)
      || entry.expires <= entry.created || ids.has(entry.id) || digests.has(entry.digest)) return null;
    let origin;
    try { origin = new URL(entry.origin).origin; } catch { return null; }
    if (origin !== entry.origin) return null;
    ids.add(entry.id);
    digests.add(entry.digest);
    entries.push({ id: entry.id, origin: entry.origin, digest: entry.digest, created: entry.created, expires: entry.expires });
  }
  return entries;
}

function serializeSessions(sessions) {
  return {
    version: 1,
    sessions: [...sessions.values()].map(({ id, origin, digest, created, expires }) => ({ id, origin, digest, created, expires })),
  };
}

export function createLanPairing({ now = Date.now, onRevoke = () => {}, file = null } = {}) {
  const codes = new Map();
  const sessions = new Map();
  const tokens = new Map();

  function persist() {
    if (!file) return;
    writePrivateJsonFile(file, serializeSessions(sessions));
  }

  function forget(id) {
    const session = sessions.get(id);
    if (!session) return null;
    clearTimeout(session.timer);
    tokens.delete(session.digest);
    sessions.delete(id);
    return session;
  }

  function revoke(id) {
    const session = forget(id);
    if (!session) return false;
    onRevoke(id);
    persist();
    return true;
  }

  function prune() {
    const current = now();
    for (const [code, entry] of codes) if (entry.expires <= current) codes.delete(code);
    let changed = false;
    for (const [id, session] of [...sessions]) {
      if (session.expires > current) continue;
      forget(id);
      onRevoke(id);
      changed = true;
    }
    if (changed) {
      // Expiry is stored with the session, so the next startup can prune again.
      try { persist(); } catch { /* Keep rejecting the expired in-memory token. */ }
    }
  }

  function expire(session) {
    forget(session.id);
    onRevoke(session.id);
    try { persist(); } catch { /* Expiry is encoded in persisted entries. */ }
  }

  function schedule(session) {
    const remaining = session.expires - now();
    if (remaining <= 0) {
      expire(session);
      return;
    }
    session.timer = setTimeout(() => {
      if (!sessions.has(session.id)) return;
      if (session.expires > now()) schedule(session);
      else expire(session);
    }, Math.min(remaining, 2147483647));
    session.timer.unref?.();
  }

  if (file) {
    const stored = readPrivateJsonFile(file, MAX_STORE_BYTES);
    if (!stored.exists) {
      writePrivateJsonFile(file, { version: 1, sessions: [] });
    } else {
      const parsed = stored.corrupt ? null : parseStoredSessions(stored.value);
      if (!parsed) {
        // Never partially trust malformed or corrupt device state.
        writePrivateJsonFile(file, { version: 1, sessions: [] });
      } else {
        let pruned = false;
        const current = now();
        for (const entry of parsed) {
          if (entry.expires <= current) { pruned = true; continue; }
          const session = { ...entry, timer: null };
          sessions.set(session.id, session);
          tokens.set(session.digest, session.id);
          schedule(session);
        }
        if (pruned) persist();
      }
    }
  }

  function issue(origin) {
    prune();
    if (codes.size >= 100 || sessions.size >= MAX_SESSIONS) return null;
    const code = randomBytes(16).toString("base64url");
    codes.set(digest(code), { origin, expires: now() + 300000 });
    return { code, expires_in: 300 };
  }

  function consume(code, origin) {
    prune();
    if (typeof code !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(code)) return null;
    const key = digest(code);
    const entry = codes.get(key);
    if (!entry || entry.origin !== origin) return null;
    codes.delete(key);
    if (entry.expires <= now() || sessions.size >= MAX_SESSIONS) return null;
    const token = randomBytes(32).toString("base64url");
    const session = { id: randomBytes(12).toString("hex"), origin, digest: digest(token), created: now(),
      expires: now() + LAN_SESSION_TTL_MS, timer: null };
    sessions.set(session.id, session);
    tokens.set(session.digest, session.id);
    schedule(session);
    if (file) {
      try { persist(); }
      catch { forget(session.id); return null; }
    }
    return { token, id: session.id };
  }

  function authenticate(token, cookieOrigin) {
    prune();
    if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return null;
    const id = tokens.get(digest(token));
    if (!id) return null;
    const session = sessions.get(id);
    if (cookieOrigin !== undefined && session?.origin !== cookieOrigin) return null;
    return id ?? null;
  }

  function close() {
    for (const session of sessions.values()) clearTimeout(session.timer);
    codes.clear();
    sessions.clear();
    tokens.clear();
  }

  return { issue, consume, authenticate, revoke, close,
    list() { prune(); return [...sessions.values()].map(({ id, created, expires }) => ({ id, created, expires })); },
    get persistent() { return Boolean(file); },
  };
}
