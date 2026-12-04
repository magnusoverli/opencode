import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { createSafeConfigWriter } from "./safe-config-store.js";
import { applyConfigTextPatch } from "./config-text-patch.js";

const digest = /^[a-f0-9]{64}$/;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const safeParts = path => typeof path === "string" && path.split("/").every(
  part => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part) && !/^secrets\.ya?ml$/i.test(part)
    && !/^(?:deps|tts|__pycache__)$/i.test(part));
const fail = reason => { throw new Error(reason); };

export function createConfigPatchBatch({ root, apply, validate }) {
  const store = createSafeConfigWriter({ root });
  const directory = join(root, ".opencode-config-batches");
  const recovery = join(root, ".opencode-safe-write-backups");
  const writerLock = join(root, ".opencode-safe-write.lock");
  const active = new Map();
  const file = sha => join(directory, `${sha}.json`);
  function syncDirectory(path) {
    const dir = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
    try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
  }

  function privateDirectory(path, create) {
    if (create) {
      try { fs.mkdirSync(path, { mode: 0o700 }); syncDirectory(root); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    }
    const info = fs.lstatSync(path, { throwIfNoEntry: false });
    if (!info) return false;
    if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o777) !== 0o700) {
      fail("unsafe_work_directory");
    }
    return true;
  }

  function checkpoint(sha, state) {
    const temporary = join(directory, `${randomUUID()}.tmp`);
    const fd = fs.openSync(temporary, "wx", 0o600);
    try {
      try {
        fs.writeFileSync(fd, JSON.stringify(state) + "\n");
        fs.fsyncSync(fd);
      } finally { fs.closeSync(fd); }
      fs.renameSync(temporary, file(sha));
      syncDirectory(directory);
    } finally {
      try { fs.unlinkSync(temporary); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }

  function savedEvidence(entry) {
    if (!privateDirectory(recovery, false)) return false;
    const names = fs.readdirSync(recovery);
    if (names.length > 256) fail("writer_inventory_needs_review");
    return names.some(name => {
      if (!/^[a-f0-9-]{36}\.json$/.test(name)) return false;
      const record = store.snapshot(join(recovery, name));
      if (!record.bytes || record.info.uid !== process.getuid() || (record.info.mode & 0o777) !== 0o600) {
        fail("unsafe_writer_journal");
      }
      const data = JSON.parse(record.bytes);
      if (data.format !== "ha-safe-write/v1" || data.status !== "saved" ||
          data.path !== entry.file_path || data.before !== entry.expected_revision ||
          data.after !== entry.expected_candidate) return false;
      const backup = name.replace(/\.json$/, ".bak");
      if (data.backup !== `.opencode-safe-write-backups/${backup}`) fail("invalid_writer_backup");
      const copy = store.snapshot(join(recovery, backup));
      if (copy.revision !== data.before || copy.info.uid !== process.getuid() ||
          (copy.info.mode & 0o777) !== 0o600) fail("invalid_writer_backup");
      return true;
    });
  }

  function load(sha) {
    if (!privateDirectory(directory, false)) return null;
    const item = store.snapshot(file(sha));
    if (!item.bytes) return null;
    if (item.info.uid !== process.getuid() || (item.info.mode & 0o777) !== 0o600) fail("unsafe_checkpoint");
    const state = JSON.parse(item.bytes);
    if (state.format !== 1 || state.queue_sha256 !== sha || !Array.isArray(state.completed) ||
        !Number.isSafeInteger(state.total) || state.total < 1 || state.total > 128 ||
        state.completed.length > state.total ||
        (state.in_flight !== undefined && (state.in_flight !== state.completed.length ||
          state.in_flight >= state.total))) fail("invalid_checkpoint");
    return state;
  }

  function status(sha) {
    if (typeof sha !== "string" || !digest.test(sha)) fail("invalid_queue_digest");
    const state = load(sha);
    return {
      queue_sha256: sha,
      status: active.get(sha) ?? (!state ? "not_started" :
        state.completed.length === state.total ? "complete" : "resume_required"),
      completed: state?.completed.length ?? 0,
      total: state?.total ?? null,
      ...(state?.reason && { reason: state.reason }),
      ...(state && { checkpoint: file(sha) }),
    };
  }

  function start(sha, path) {
    if (typeof sha !== "string" || !digest.test(sha)) fail("invalid_queue_digest");
    if (!safeParts(path) || !path.startsWith("backups/") || !path.endsWith(".json")) fail("invalid_queue_path");
    const { bytes } = store.snapshot(join(root, path));
    if (!bytes || bytes.length > 1024 * 1024 || hash(bytes) !== sha) fail("queue_digest_mismatch");
    const parsed = JSON.parse(bytes);
    if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 128) fail("invalid_queue_size");
    const paths = new Set();
    const queue = parsed.map(item => {
      if (!item || Object.keys(item).some(key =>
        !["route", "file_path", "edits", "expected_revision", "expected_candidate"].includes(key)) ||
        !safeParts(item.file_path) || !/\.ya?ml$/i.test(item.file_path) || paths.has(item.file_path) ||
        typeof item.expected_revision !== "string" || !digest.test(item.expected_revision) ||
        typeof item.expected_candidate !== "string" || !digest.test(item.expected_candidate) ||
        item.expected_revision === item.expected_candidate) fail("invalid_queue_entry");
      paths.add(item.file_path);
      const { route, ...request } = item;
      return request;
    });
    privateDirectory(directory, true);
    const fd = fs.openSync(join(directory, "lock"),
      fs.constants.O_CREAT | fs.constants.O_RDWR | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK, 0o600);
    try {
      const info = fs.fstatSync(fd);
      if (!info.isFile() || info.nlink !== 1 || info.uid !== process.getuid() || (info.mode & 0o777) !== 0o600) {
        fail("unsafe_batch_lock");
      }
      // flock acts on the open file description inherited as fd 3. Our fd
      // keeps it locked after flock exits and releases it on process death.
      const lock = spawnSync("/usr/bin/flock", ["-n", "-E", "75", "3"], {
        stdio: ["ignore", "ignore", "ignore", fd], timeout: 5000, env: {},
      });
      if (lock.status !== 0) fail(lock.status === 75 ? "batch_busy" : "batch_lock_unavailable");

      const state = load(sha) ?? { format: 1, queue_sha256: sha, total: queue.length, completed: [] };
      if (state.total !== queue.length) fail("invalid_checkpoint");
      for (const [index, entry] of queue.entries()) {
        const revision = store.revision(join(root, entry.file_path));
        if (index < state.completed.length) {
          if (state.completed[index] !== entry.expected_candidate || revision !== entry.expected_candidate) {
            fail("completed_entry_drift");
          }
        } else if (revision === entry.expected_revision) {
          // Check the complete outstanding plan before the first mutation;
          // the writer independently repeats both guards at execution time.
          const source = store.snapshot(join(root, entry.file_path)).bytes;
          if (!source || hash(source) !== revision || !Buffer.from(source.toString("utf8")).equals(source) ||
              hash(applyConfigTextPatch(source.toString("utf8"), entry.edits)) !== entry.expected_candidate) {
            fail("candidate_revision_mismatch");
          }
        } else if (revision !== entry.expected_candidate) fail("source_drift");
        else if (!savedEvidence(entry)) fail("candidate_without_verified_recovery");
      }
      if (state.completed.length === queue.length) {
        const result = status(sha);
        fs.closeSync(fd);
        return result;
      }
      delete state.reason;
      checkpoint(sha, state);
      active.set(sha, "running");
      setImmediate(async () => {
        let reason = "execution_stopped";
        try {
          while (state.completed.length < queue.length) {
            const entry = queue[state.completed.length];
            const target = join(root, entry.file_path);
            reason = "writer_lock_needs_review";
            if (fs.lstatSync(writerLock, { throwIfNoEntry: false })) fail(reason);
            const revision = store.revision(target);
            if (revision === entry.expected_candidate) {
              reason = "candidate_without_verified_recovery";
              if (!savedEvidence(entry) || !await validate() ||
                  fs.lstatSync(writerLock, { throwIfNoEntry: false }) ||
                  store.revision(target) !== revision) fail(reason);
            } else {
              reason = "source_drift";
              if (revision !== entry.expected_revision ||
                  (state.in_flight !== undefined && savedEvidence(entry))) fail(reason);
              reason = "checkpoint_persistence_failed";
              state.in_flight = state.completed.length;
              checkpoint(sha, state);
              reason = "guarded_writer_stopped";
              if (!await apply(entry) || store.revision(target) !== entry.expected_candidate) fail(reason);
            }
            reason = "checkpoint_persistence_failed";
            const next = { ...state, completed: [...state.completed, entry.expected_candidate] };
            delete next.in_flight;
            checkpoint(sha, next);
            state.completed = next.completed;
            delete state.in_flight;
          }
        } catch {
          // Report stable codes only, never raw filesystem or HA exceptions.
          try { checkpoint(sha, { ...state, reason }); } catch { /* Old checkpoint stays authoritative. */ }
        } finally {
          fs.closeSync(fd);
          active.delete(sha);
        }
      });
      return { status: "started", queue_sha256: sha, completed: state.completed.length, total: state.total };
    } catch (error) {
      fs.closeSync(fd);
      throw error;
    }
  }
  return { start, status };
}
