// Report only fixed labels and timings. BuildKit logs, arguments and metadata
// can contain sensitive values and must not be copied into the job summary.
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const phases = [
  ['OpenChamber dependencies and SDK', /\[openchamber-deps /],
  ['OpenChamber server', /\[openchamber-server /],
  ['Git and trust tests', /\[openchamber-git-tests /],
  ['Frontend and ingress', /\[openchamber-(ui|assets) /],
  ['UI tests', /\[openchamber-ui-tests /],
  ['Production install and security checks', /\[openchamber-builder /],
  ['HAB', /\[hab-builder /],
  ['Runtime', /\[runtime /],
  ['Browser and integration tests', /\[boundary-test /],
  ['Image export and load', /^(exporting to (image|docker|oci)|importing to docker)/i],
  ['GitHub cache export', /^exporting to GitHub Actions Cache/i],
];

// Image export and load can overlap; count their shared interval only once.
function elapsed(vertices) {
  let end = 0;
  let total = 0;
  for (const { start, finish } of vertices.sort((a, b) => a.start - b.start)) {
    total += Math.max(0, finish - Math.max(start, end));
    end = Math.max(end, finish);
  }
  return (total / 1000).toFixed(1);
}

export function summarize(raw) {
  const steps = new Map();
  for (const line of raw.split('\n')) {
    if (!line.startsWith('{')) continue;
    for (const v of JSON.parse(line).vertexes ?? []) {
      if (!v.digest || !v.completed || !v.started) continue;
      const start = Date.parse(v.started);
      const finish = Date.parse(v.completed);
      if (finish >= start) steps.set(v.digest, { name: v.name, start, finish, cached: v.cached });
    }
  }
  const rows = [];
  for (const [label, pattern] of phases) {
    const group = [...steps.values()].filter(v => pattern.test(v.name));
    if (group.length) rows.push(`| ${label} | ${elapsed(group)} s | ${group.filter(v => v.cached).length}/${group.length} |`);
  }
  if (!rows.length) throw new Error('No completed build phases');
  return ['| Phase | Active time | Cached steps |', '| --- | ---: | ---: |', ...rows,
    '', 'Phases can overlap. Cached steps can include time spent fetching layers.'].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const ref = process.env.BUILD_REF?.split('/').at(-1);
    // Each runner uses a dedicated builder. On failure the action may not
    // provide metadata, so use its latest record before starting another build.
    const result = spawnSync('docker', ['buildx', 'history', 'logs', '--progress', 'rawjson', ...(ref ? [ref] : [])],
      { encoding: 'utf8', timeout: 30_000, maxBuffer: 32 * 1024 * 1024 });
    if (result.status !== 0) throw new Error('Build history unavailable');
    const table = summarize(result.stderr + '\n' + result.stdout);
    console.log(table);
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Stable image · ${process.argv[2]}\n\n${table}\n`);
    }
  } catch {
    console.warn('::warning::Build phase timings unavailable. See the Buildx build record.');
  }
}
