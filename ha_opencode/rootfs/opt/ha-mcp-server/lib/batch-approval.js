import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const MAX_AGE_MS = 60_000;
const MAX_PROOFS = 4096;

function mac(secret, digest, path, ticket) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(["guarded-batch-run-v1", digest, path, ticket]))
    .digest();
}

export function signBatchApproval(secret, digest, path) {
  const ticket = `${Date.now()}.${randomUUID()}`;
  return `${ticket}.${mac(secret, digest, path, ticket).toString("hex")}`;
}

export function createBatchApprovalVerifier({ now = Date.now } = {}) {
  const started = now();
  let time = started;
  const consumed = new Map();
  return (authorization, { queue_sha256, queue_path, approval_proof }) => {
    if (!/^Bearer [a-f0-9]{64}$/.test(authorization ?? "") ||
        typeof queue_sha256 !== "string" || !/^[a-f0-9]{64}$/.test(queue_sha256) ||
        typeof queue_path !== "string" ||
        typeof approval_proof !== "string" ||
        !/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(approval_proof)) return false;
    const [timestamp, nonce, signature] = approval_proof.split(".");
    const issued = Number(timestamp);
    time = Math.max(time, now());
    // A restarted sidecar must not accept pre-start proofs even with the same key.
    if (issued <= started || issued > time || time - issued > MAX_AGE_MS ||
        consumed.has(nonce)) return false;
    if (!timingSafeEqual(Buffer.from(signature, "hex"),
      mac(authorization.slice(7), queue_sha256, queue_path, `${timestamp}.${nonce}`))) return false;
    for (const [key, expires] of consumed) if (expires < time) consumed.delete(key);
    if (consumed.size >= MAX_PROOFS) return false;
    consumed.set(nonce, issued + MAX_AGE_MS);
    return true;
  };
}
