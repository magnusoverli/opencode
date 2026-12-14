import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarize } from '../ci/build-summary.mjs';

test('BuildKit updates are counted once and simultaneous export/load time is not added twice', () => {
  const step = (digest, name, start, finish) => ({ digest, name,
    started: `2026-12-14T08:00:${start}Z`, completed: `2026-12-14T08:00:${finish}Z` });
  const cached = { ...step('a', '[openchamber-server 1/2] RUN private-command', 10, 11), cached: true };
  const raw = [
    { vertexes: [cached, step('b', 'exporting to docker image format', 11, 21)] },
    { vertexes: [cached, step('c', 'importing to docker', 16, 25), step('d', 'exporting to GitHub Actions Cache', 25, 45)] },
    { logs: [{ data: 'private-output' }] },
  ].map(event => JSON.stringify(event)).join('\n');
  const table = summarize(raw);
  assert.match(table, /OpenChamber server \| 1\.0 s \| 1\/1/);
  assert.match(table, /Image export and load \| 14\.0 s/);
  assert.match(table, /GitHub cache export \| 20\.0 s/);
  assert.doesNotMatch(table, /private/);
});
