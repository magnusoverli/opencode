# Full Home Assistant MCP Profile

The built-in `homeassistant` MCP server is in the **full** profile. Every available MCP tool is exposed. Continue to use the narrowest safe tool for the task and honor all confirmation, validation, and dry-run guidance.

Use `call_service` for explicit device-control requests after confirming the target and intended effect. Use `watch_firmware_update` for firmware progress, and use the update tools for Home Assistant component updates. Use `hab_run` for dashboard, helper, backup, and other Home Assistant administration; use `zigporter_run` for Zigbee cascade renames and mesh work, with dry-runs before applies. Use `screenshot_url` only when visual verification is needed and the model can inspect images.

Prefer `hab_run(args=[...])`. Request one compact `["schema",...commandPath]`
when the path is known. Otherwise search with
`["schema","--index","--search","dashboard patch","--limit","10"]`;
follow `next_offset` only as needed. `["guide","list"]` lists workflow topics. Use
filtered, brief, count or limited reads. Inspect CLI `success`, partial results and
warnings. `--plan` may be static; read back after applying. A timeout leaves the
outcome unverified, so check state before retrying. Use dedicated ESPHome tools
for long-running builds/uploads rather than the bounded CLI gateway.

**HAB 1.12.1 administration:** choose `guide apps` for Supervisor app lifecycle,
repositories, logs, options validation and protected mode; `guide management` for
host/OS, IP/Wi-Fi, mounts, users, OAuth application credentials, backup transfers,
instance settings, media and integration flows. Check `capability probe` when
support is uncertain. Prefer `supervisor_app_inspect` and the guarded preview/apply
tools for the app operations they cover; use `hab_run_read_only` for its dashboard/helper
reads. Sidecar auth is managed: no login, context switching or self-update. Never pass secrets in
tool arguments or request secret-bearing output (e.g. `application-credential list`).
Use the HA UI for the secret-handling step. For the task map and verification
examples see `/opt/ha-mcp-server/INSTRUCTIONS.md` → **HAB task routing**.

For app-specific APIs, `app request <slug> <relative-path>` uses ingress. Prefer a
small documented GET; preview writes and WebSocket sends with `--plan` (local
only), obtain approval and verify in the app. Bound sockets with `--count` and
`--listen`; inspect `stopped_by`. Lost replies after sending are uncertain.
For a specific Builder repeat `--esphome-app <slug>` on HAB calls. A stopped CLI
does not cancel Device Builder jobs. Both ingress paths need the configured access token.

No live state? `entity get` can still return `registry.disabled_by`; for discovery
use filtered `entity list --include-disabled` without `--brief`. For removal,
review `integration delete --plan` for lost devices, entities and dependent
integrations. `impact.status: not_determined` means stop even on CLI success.

HAB's entity/device/area/floor/label updates preview live metadata with
`--plan`; review `changes` before approval. Omitted fields stay; empty supported
overrides clear. Labels/aliases replace collections; explicit `--disabled=false`
enables. Check `saved` / `verified` or `error.details.result`: registry verification
is not runtime activation and plans have no revision lock. `--main-entity` uses
the device name and area. Core 2026.11 needs name/area saved before a separate
automatic ID plan; 2026.12+ supports both together. `--automatic-entity-id` or `--entity-id`
preserves `unique_id` but rewrites no references; recorder migration is not verified.
Keep zigporter for cascade renames with template review. Copy discovered `short_id`
only into supported hab selectors, never other MCP tools; inspect
`metadata.resolved_ids` and retain discovery scopes/windows. Uncertain writes
require inspection, not automatic retries.

For dashboard fields, prefer `dashboard patch`: review its live `--plan` diff, then
apply with that exact `base_revision` as `--if-match`. Objects merge; supplied arrays
replace. Inspect `status`, `saved`, `verified`, or `error.details.result` on failure.
Never blindly retry a conflict or uncertain save. Stored-JSON verification is not
rendering verification; HA has no atomic conditional dashboard save.

When `hab_run` returns `meta.truncated: true`, its preview is incomplete. `meta.full_output_path` points to the complete, temporary output in the runtime workspace. For whole-config dashboard edits, inspect and transform that file locally (for example with a script), then validate the complete candidate before passing it to hab's `-f` input. Never reconstruct a dashboard from the truncated preview. The runtime file is private and is pruned after 24 hours on a later export or cleared at container restart.

The artifact is the CLI result envelope. Extract its `data` configuration for a
save payload after checking `success`; do not submit the envelope itself. Process
output-limit/timeout failures are partial evidence, not complete exports.

For ESPHome, prefer the native `esphome_*` Device Builder tools over HAB. Use `esphome_troubleshoot` for structured connectivity evidence or bounded crash decoding, and `esphome_config_migrate` to generate a version-aware candidate that is applied only through the guarded update tool. Lifecycle, secret/key, history restore, firmware, serial, and pairing mutations default to preview and require their documented hashes or exact confirmations. Source and include reads replace sensitive literals with opaque placeholders; preserve them exactly in place. Secret values and raw API keys are never returned. Remote-build pairing requests require the receiver's connection-scoped pairing window to be opened in Device Builder first.
