import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectChannels } from './ci-channels.mjs';
const channels = (...args) => selectChannels(...args).include.map(row => row.channel);
test('channel changes do not select the other channel', () => {
  assert.deepEqual(channels(['ha_opencode_beta/Dockerfile']), ['beta']);
  assert.deepEqual(channels(['ha_opencode/rootfs/file.js']), ['stable']);
});
test('shared scripts, workflows and mixed changes exercise both channels', () => {
  for (const files of [['scripts/ci-checks.sh'], ['.github/workflows/pr-checks.yaml'],
    ['ha_opencode_beta/build.yaml', 'ha_opencode/build.yaml']]) {
    assert.deepEqual(channels(files), ['beta', 'stable']);
  }
});
test('beta upgrades with channel-specific security tests and the shared ingress fixture stay beta-only', () => {
  assert.deepEqual(channels(['ha_opencode_beta/Dockerfile', 'ha_opencode_beta/test/opencode-v2-dependency-security.test.js',
    'scripts/openchamber-ingress-patch-tests.cjs']), ['beta']);
  assert.deepEqual(channels(['scripts/openchamber-ingress-patch-tests.cjs', 'ha_opencode/rootfs/file.js']), ['stable']);
});
test('channel workflows follow their own releases', () => {
  for (const name of ['beta-image-checks', 'build-beta', 'release-beta']) {
    assert.deepEqual(channels([`.github/workflows/${name}.yaml`]), ['beta']);
  }
  for (const name of ['stable-image-checks', 'build', 'release']) {
    assert.deepEqual(channels([`.github/workflows/${name}.yaml`]), ['stable']);
  }
  assert.deepEqual(channels(['.github/workflows/build-beta.yaml', 'ha_opencode/Dockerfile']), ['beta', 'stable']);
});
test('manual beta qualification defaults to beta and accepts an explicit scope on main', () => {
  for (const ref of ['refs/heads/beta/3.6.0b1-runtime', 'refs/tags/beta-v3.6.0b1']) {
    assert.deepEqual(channels(null, 'auto', ref), ['beta']);
    assert.deepEqual(channels(null, 'both', ref), ['beta', 'stable']);
  }
  assert.deepEqual(channels(null, 'auto', 'refs/heads/main'), ['beta', 'stable']);
  assert.deepEqual(channels(null, 'beta', 'refs/heads/main'), ['beta']);
  assert.deepEqual(channels(null, 'stable', 'refs/heads/main'), ['stable']);
  assert.throws(() => channels(null, 'typo'), /Unknown CI channel/);
});
test('initial and empty diffs produce a valid full matrix', () => {
  assert.deepEqual(channels(null), ['beta', 'stable']);
  assert.deepEqual(channels([]), ['beta', 'stable']);
});
