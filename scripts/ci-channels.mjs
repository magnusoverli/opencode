// Shared changes exercise both channels; channel-only changes stay isolated.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const all = [{ channel: 'beta', addon: 'ha_opencode_beta' }, { channel: 'stable', addon: 'ha_opencode' }];
export function selectChannels(files, manual, ref = '') {
  if (manual) {
    const channel = manual === 'auto'
      ? (ref.startsWith('refs/heads/beta/') || ref.startsWith('refs/tags/beta-v') ? 'beta' : 'both')
      : manual;
    const include = all.filter(row => channel === 'both' || row.channel === channel);
    if (!include.length) throw new Error(`Unknown CI channel: ${channel}`);
    return { include };
  }

  // Both ingress patchers run in the dependency-free shared job. Updating its
  // fixture alongside a channel does not require installing the other runtime.
  const paths = files?.filter(file => file !== 'scripts/openchamber-ingress-patch-tests.cjs');
  if (!paths?.length) return { include: all };
  const affected = new Set();
  for (const file of paths) {
    const owner = all.find(({ addon }) => file.startsWith(`${addon}/`));
    if (owner) affected.add(owner.channel);
    else if (/^\.github\/workflows\/(beta-image-checks|build-beta|release-beta)\.yaml$/.test(file)) affected.add('beta');
    else if (/^\.github\/workflows\/(stable-image-checks|build|release)\.yaml$/.test(file)) affected.add('stable');
    else return { include: all };
  }
  return { include: all.filter(row => affected.has(row.channel)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2];
  const files = !base || /^0+$/.test(base) ? null :
    execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', `${base}...HEAD`], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const manual = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? process.env.CHECK_CHANNEL || 'auto' : null;
  const matrix = JSON.stringify(selectChannels(files, manual, process.env.GITHUB_REF));
  console.log(matrix);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `matrix=${matrix}\n`);
}
