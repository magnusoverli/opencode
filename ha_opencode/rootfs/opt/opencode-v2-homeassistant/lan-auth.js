import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { chmodSync, closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

export const PERSISTENT_LAN_AUTH_DIR = "/data/.config/opencode-lan-auth";
export const RUNTIME_LAN_AUTH_DIR = "/run/opencode-v2/openchamber-auth";
export const LAN_PAIRING_STATE_FILE = "lan-pairing.json";

const BINDING_FILE = "binding.json";
const BINDING_VERSION = 1;
const OPENCHAMBER_AUTH_FILES = ["jwt-secret", "remote-clients.json", "client-pairing-sessions.json"];
const currentUid = () => (typeof process.getuid === "function" ? process.getuid() : null);

function syncDirectory(directory) {
  const fd = openSync(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

function assertPrivateDirectory(directory) {
  let stat;
  try { stat = lstatSync(directory); }
  catch (error) { throw new Error("Unsafe persistent LAN authentication directory", { cause: error }); }
  if (!stat.isDirectory() || stat.isSymbolicLink() || (currentUid() !== null && stat.uid !== currentUid()) || (stat.mode & 0o077) !== 0) {
    throw new Error("Unsafe persistent LAN authentication directory");
  }
  return stat;
}

function readPrivateFile(path, maxBytes) {
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error("Unsafe persistent LAN authentication state", { cause: error });
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || (currentUid() !== null && stat.uid !== currentUid())
      || (stat.mode & 0o777) !== 0o600 || stat.size > maxBytes) {
      throw new Error("Unsafe persistent LAN authentication state");
    }
    return readFileSync(fd, "utf8");
  } catch (error) {
    if (error.message === "Unsafe persistent LAN authentication state") throw error;
    throw new Error("Unsafe persistent LAN authentication state", { cause: error });
  } finally { closeSync(fd); }
}

export function readPrivateJsonFile(path, maxBytes) {
  const raw = readPrivateFile(path, maxBytes);
  if (raw === null) return { exists: false, corrupt: false, value: null };
  try {
    return { exists: true, corrupt: false, value: JSON.parse(raw) };
  } catch {
    return { exists: true, corrupt: true, value: null };
  }
}

export function writePrivateJsonFile(path, value) {
  const text = JSON.stringify(value);
  const directory = dirname(path);
  const temp = join(directory, `.${basename(path)}.${randomBytes(12).toString("hex")}.tmp`);
  let fd;
  try {
    fd = openSync(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    writeFileSync(fd, text);
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(temp, path);
    syncDirectory(directory);
  } catch (error) {
    if (fd !== undefined) { try { closeSync(fd); } catch { /* Best effort */ } }
    try { unlinkSync(temp); } catch { /* Best effort */ }
    throw error;
  }
}

function createPasswordBinding(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return { version: BINDING_VERSION, salt: salt.toString("base64url"), hash: hash.toString("base64url") };
}

function parsePasswordBinding(value) {
  if (!value || typeof value !== "object" || value.version !== BINDING_VERSION
    || typeof value.salt !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(value.salt)
    || typeof value.hash !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value.hash)) return null;
  const salt = Buffer.from(value.salt, "base64url");
  const hash = Buffer.from(value.hash, "base64url");
  if (salt.length !== 16 || hash.length !== 32) return null;
  return { salt, hash };
}

function matchesPassword(binding, password) {
  const actual = scryptSync(password, binding.salt, 32);
  return actual.length === binding.hash.length && timingSafeEqual(actual, binding.hash);
}

function clearDirectory(directory) {
  for (const name of readdirSync(directory)) rmSync(join(directory, name), { recursive: true, force: true });
  syncDirectory(directory);
}

function removeFileIfPresent(directory, name) {
  try {
    unlinkSync(join(directory, name));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function removePersistentState(directory) {
  let stat;
  try { stat = lstatSync(directory); }
  catch (error) { if (error.code === "ENOENT") return; throw error; }
  if (!stat.isDirectory() || stat.isSymbolicLink() || (currentUid() !== null && stat.uid !== currentUid())) {
    throw new Error("Unsafe persistent LAN authentication directory");
  }
  rmSync(directory, { recursive: true, force: true });
}

// Prepare the optional persistent auth directory before LAN services start.
// When persistence is off (or no LAN frontend is enabled), remove any saved
// state so re-enabling later cannot revive old credentials. Password rotation
// clears this directory; OpenChamber then discards passkeys bound to the old JWT.
export function preparePersistentLanAuth({ directory = PERSISTENT_LAN_AUTH_DIR, apiEnabled, uiEnabled, persistSessions, password }) {
  if (typeof directory !== "string" || !directory.startsWith("/")) throw new Error("Invalid persistent LAN authentication directory");
  const resolved = resolve(directory);
  const enabled = apiEnabled === true || uiEnabled === true;
  if (!enabled || persistSessions !== true) {
    removePersistentState(resolved);
    return null;
  }
  mkdirSync(resolved, { recursive: true, mode: 0o700 });
  const directoryStat = assertPrivateDirectory(resolved);
  if ((directoryStat.mode & 0o777) !== 0o700) chmodSync(resolved, 0o700);
  const bindingPath = join(resolved, BINDING_FILE);
  let binding = null;
  let reset = false;
  const existing = readPrivateJsonFile(bindingPath, 1024);
  if (!existing.exists || existing.corrupt) reset = true;
  else {
    binding = parsePasswordBinding(existing.value);
    if (!binding || typeof password !== "string" || !matchesPassword(binding, password)) reset = true;
  }
  if (reset) {
    clearDirectory(resolved);
    const created = createPasswordBinding(password);
    writePrivateJsonFile(bindingPath, created);
  }
  let removed = false;
  if (uiEnabled !== true) {
    for (const name of OPENCHAMBER_AUTH_FILES) removed = removeFileIfPresent(resolved, name) || removed;
  }
  if (apiEnabled !== true) {
    removed = removeFileIfPresent(resolved, LAN_PAIRING_STATE_FILE) || removed;
  }
  if (removed) syncDirectory(resolved);
  return resolved;
}
