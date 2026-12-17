import { expect, it } from "vitest";
import { createBatchApprovalVerifier, signBatchApproval } from "../lib/batch-approval.js";

it("expires unused approvals and rejects proofs issued before a sidecar restart", () => {
  const secret = "a".repeat(64);
  const authorization = `Bearer ${secret}`;
  const queue_sha256 = "b".repeat(64);
  const queue_path = "backups/queue.json";
  let time = Date.now() - 100;
  const verify = createBatchApprovalVerifier({ now: () => time });
  const proof = () => ({ queue_sha256, queue_path, approval_proof: signBatchApproval(secret, queue_sha256, queue_path) });
  const used = proof();
  const unused = proof();
  time = Date.now();
  expect(verify(authorization, used)).toBe(true);
  const restarted = createBatchApprovalVerifier({ now: () => time });
  time += 100;
  expect(restarted(authorization, used)).toBe(false);
  expect(restarted(authorization, unused)).toBe(false);
  time += 60_000;
  expect(verify(authorization, unused)).toBe(false);
});
