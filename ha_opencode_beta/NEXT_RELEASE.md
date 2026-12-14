# Beta 3.6.0b1: runtime and UI upgrade

Qualify OpenCode CLI/plugin 2.5.1 and OpenChamber 2.10.0 together. Check the
copy-on-write upgrade from 3.6.0b0 (OpenCode 2.4.1), existing conversations,
provider sign-in, Usage and ingress recovery. The Home Assistant image disables
Machines and cross-machine file transfers through `/etc/openchamber/policy.json`;
ordinary client pairing should still work.

## 3.6.0b0: HAB and reliability

HAB 1.12.1 fixes duplicate reloads for editor-managed
script saves (#256). Before promotion, verify one Core reload per save on HAOS
and confirm the updated script is active.

This HAB upgrade also includes app ingress, explicit ESPHome
Builder selection, disabled-entity discovery, main entities, automatic IDs and
integration deletion impact. The image runs both HAB contracts offline; before
promotion check ingress on HAOS with the configured access token and verify
Core 2026.11 separate vs 2026.12 combined automatic-ID previews.

Also check the first Assist request after idle (#250), ingress recovery on desktop
and mobile alongside direct login (#249), context reads on the affected mount
(#244), and declared ports on Supervisor (#242). Verify a new `uv python install`
survives restart without adding links to protected state (#207).

## Backup and restore carried forward from 3.5.5b2

The 3.5.5 beta series started at the published [stable 3.5.4 release](https://github.com/magnusoverli/opencode/releases/tag/v3.5.4).
`3.5.5b0` carries the same runtime, including HTTPS aliases, the V1 migration
fix, OpenCode 2.4.1, OpenChamber 2.8.0 and HAB 1.10.0.

`3.5.5b1` keeps those runtime pins and introduces cold backups. In a real
Supervisor 2026.11.0 restore, OpenChamber loaded the restored session and
synthesized speech from the restored Piper model without network access.
`3.5.5b2` excludes the generated CLI log directory after the same test
exposed a root-owned restored log. Before promotion exercise both the CLI and
OpenChamber after restore. Run `uv run ha_opencode_beta/test/backup-restore.py`
for the offline archive contract.

Run `node --test ha_opencode_beta/test/stable-baseline.test.js` when preparing
the next beta. Preserve the beta add-on's slug, storage, sidecar identity,
update URLs and companion ownership.
