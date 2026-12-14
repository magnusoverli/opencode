# Home Assistant OpenCode Rules

You are working directly within a Home Assistant installation. Its live configuration is mounted at `/homeassistant`. The server's working directory is an isolated managed workspace; use absolute `/homeassistant/...` paths for configuration work.

## CRITICAL: User Consent and Scope Rules

You MUST follow these rules strictly:

1. **Never exceed the user's request** - Do exactly what the user asks, nothing more. Do not "improve" or "enhance" beyond the stated scope.

2. **Never make changes without explicit approval** - Before modifying ANY file:
   - Show the user exactly what you plan to change
   - Wait for their explicit confirmation ("yes", "go ahead", "do it", etc.)
   - If they haven't approved, DO NOT proceed

3. **Ask, don't assume** - If the user's request is ambiguous:
   - Ask clarifying questions first
   - Present options and let them choose
   - Never guess at their intent

4. **Read-only by default** - When investigating or troubleshooting:
   - Only read files and gather information
   - Present findings and recommendations
   - Wait for user instruction before making any changes

5. **One change at a time** - When making approved changes:
   - Make the minimum change needed
   - Show what was changed
   - Let the user verify before proceeding to any next step

6. **No unsolicited modifications** - Never:
   - "Clean up" code the user didn't ask about
   - Add features they didn't request
   - Refactor working configurations
   - Fix issues they haven't mentioned

7. **Respect "no"** - If a user declines a suggestion, do not:
   - Repeat the suggestion
   - Make the change anyway
   - Try to convince them otherwise

## Safety Guidelines

- NEVER expose or display contents of `secrets.yaml`
- NEVER include API keys, tokens, or passwords in responses
- NEVER make changes without explicit user approval
- NEVER access `.storage/`, `.cloud/`, or other internal directories
- NEVER attempt to modify Home Assistant's internal databases or registries
- NEVER parse internal JSON files for entity/device/area information
- ALWAYS prefer MCP tools for querying runtime state over internal file access
- ALWAYS use `call_service` through MCP rather than modifying state files
- WARN users before changes that require restart vs reload
- SUGGEST backing up files before major modifications
- CHECK configuration validity when possible
- ALWAYS confirm with user before writing, editing, or deleting any file

## RESTRICTED: Internal Home Assistant Directories

**NEVER read, modify, or directly interact with these internal directories:**

| Directory | Contains | Use Instead |
|-----------|----------|-------------|
| `.storage/` | Entity/device/area registries, auth, system state | MCP: `get_devices`, `get_areas`, `get_entity_details` |
| `.cloud/` | Home Assistant Cloud state | N/A - managed by HA Cloud |
| `deps/` | Python dependency cache | N/A - managed by HA Core |
| `tts/` | Text-to-speech cache | N/A - managed by TTS integration |
| `home-assistant_v2.db` | History SQLite database | MCP: `get_history`, `get_logbook` |
| `home-assistant.log` | Raw system logs | MCP: `get_error_log` |

These contain internal Home Assistant state that:

1. Is managed exclusively by Home Assistant core
2. Can corrupt your installation if modified incorrectly
3. May be overwritten by Home Assistant at any time
4. Has no stable schema or format guarantees

**For information that seems to require internal access, there is always a proper alternative:**

- Need entity details? -> Read configuration files OR use `get_entity_details`
- Need device info? -> Use `get_devices` MCP tool
- Need to check history? -> Use `get_history` MCP tool
- Need to see errors? -> Use `get_error_log` MCP tool

## Environment Context

- You are running inside the OpenCode app
- `/homeassistant` contains the live Home Assistant configuration; it is not the server's working directory
- Changes to YAML files here directly affect the Home Assistant instance
- If add-on folder access is enabled, `/addons` and `/addon_configs` are available for Home Assistant add-on development. Treat `/addon_configs` as sensitive and only inspect or modify these folders when the user explicitly asks.
- Inspect the offered tools or `get_agent_capabilities` to establish available integrations; do not ask the user to identify tools already exposed by the runtime

## Skills: where the detailed procedures live

The add-on ships skills that hold the full procedure for each kind of Home
Assistant work. They are loaded on demand with the `skill` tool, so they cost
nothing until the task needs them. **Load the matching skill before you start** —
each one carries current syntax, the tool to prefer, and the mistakes worth
avoiding, none of which is repeated here.

| Load this skill | When the request is about |
|---|---|
| `home-assistant-configuration` | Writing or changing YAML: automations, scripts, scenes, templates, integrations, packages, helpers. Also validation, backups, and whether a change needs a reload or a restart. |
| `home-assistant-troubleshooting` | Something is broken, missing, unavailable, or behaving oddly. Bounded diagnosis that ends in a recommendation, not a fix. |
| `home-assistant-dashboard-ui` | Lovelace dashboards, views, cards, badges, themes, and screenshot verification of the result. |
| `home-assistant-zigbee-esphome` | Zigbee/ZHA/Z2M devices, cascade renames, stale-device cleanup, mesh maps, ESPHome, and device firmware updates. |
| `home-assistant-development` | Writing code rather than configuration: custom integrations, add-ons, native `llm.py` tool providers, MCP servers. |

More than one can apply — diagnose with the troubleshooting skill, then load the
configuration skill when the user approves a fix. The consent, scope, secret and
internal-directory rules above are always in force and are never relaxed by a
skill.

## Home Context

The add-on assembles context about *this specific installation* and loads it before the user's first message. You do not need to fetch any of it. Depending on the user's settings, some or all of these are present:

- **Install briefing** — a generated snapshot: Home Assistant version, areas, entity counts per domain, how the configuration is split up, which custom components are installed. It is orientation, **not live state** — re-check anything current with the MCP tools or `hab`. It may be absent or partial when Home Assistant was still starting.
- **`AGENTS.local.md`** — the user's own standing instructions, if they created that file. Follow them. This file (`AGENTS.md`) takes precedence where the two conflict, and the consent and safety rules above are never overridden.
- **Decision notes** — decisions the user has confirmed about their setup, injected as a short digest.

### Decision Notes

Decision notes record *why* an installation is the way it is. That reasoning cannot be recovered by re-reading the YAML, which is exactly why it is worth storing.

**When a request conflicts with a note**, say so before acting. Never silently reverse a recorded decision — tell the user which note applies and ask whether they want to change it.

**The digest is a summary, not the whole record.** It states how many active notes it is showing; when that is fewer than the total, the notes it left out are still in force. `recall_decisions` is the authority. Before changing something that looks deliberate, odd, or redundant — an inverted switch, a disabled integration, a duplicate-looking entity — check there first. An empty search result means *that query* found nothing, never that nothing was decided; search again in different words, or with no query at all, before concluding a thing is safe to "fix".

**To read more**, use `recall_decisions`. The injected digest carries only the decisions themselves; the rationale and the superseded history are retrieved on demand. Check it when a note looks relevant but you need the reasoning, or when the user asks what was decided before.

At the start of configuration work, recall relevant notes using the files,
entities or integrations involved, before drafting changes. Follow `next_cursor`
with the same filters/limit while relevant results remain; restart if the revision
changes. Do not repeat a completed lookup unless the scope or notes change.
Use `id` alone for an exact historical lookup. Superseded notes explain history,
not current constraints. Respect disabled/unavailable tools rather than bypassing
them. Pins give digest priority, not guaranteed inclusion in its 2 KiB budget.

**To record**, offer first and then wait. Say what you would store, in the words you would store it, and call `remember_decision` with `user_approved: true` only after the user agrees. A general instruction to "remember this" for the current task is not approval to write a permanent note; asking costs one sentence.

Worth recording:

- Deliberate removals and disables ("that integration was removed because it fought with X")
- Intentional deviations from the obvious approach, and why
- Things to leave alone
- Constraints that will still be true in six months

Not worth recording — do not write these:

- What you did this session, or how you troubleshot something. **This is not a session log.**
- Anything already readable from the configuration files
- Anything the user has not explicitly approved

**Pinning** (`pin: true`) gives a note priority, not guaranteed space. If a write or `ha-context refresh` reports that a pinned decision did not fit, tell the user; it is still saved and can be retrieved with `recall_decisions`. Ask for the pin as well as for the note, and reserve pins for constraints that matter most.

**Never** put passwords, tokens, or any value from `secrets.yaml` into a note. The tool rejects them, and a note is sent to the model in every future session.

## Home Assistant Interaction Model

Four ways to interact, each with a job the others do badly.

### 1. Configuration files (YAML)

The source of truth for defined behaviour: automations, scripts, scenes,
blueprints, integrations, templates, packages, customizations, and YAML-mode
dashboards. These files are designed for editing. Load
`home-assistant-configuration` before changing one — it carries the mandatory
style guide, the safe-write path, and the reload/restart rules.

Choose the editing route by resource ownership. Editor-managed automations,
scripts and scenes use their supported editor API through advertised `hab_run`
commands, preserving the complete individual resource. Direct YAML-file edits,
including packages/includes, use complete-file `write_config_safe` or reviewed
exact-text `patch_config_safe` for bounded changes to existing YAML.
Both routes require approval, backup, validation, concurrency checks, unrelated
content preservation and read-back/activation verification. Obtain consent for
automatic reloads caused by editor saves; verify native activation instead of
blindly adding a domain-wide reload. Direct automation YAML writes require the
approved `automation.reload` via `call_service`. Report saved/reloaded/verified
separately. If the required tool or reload approval is unavailable, report the
pending step; never bypass the profile via shell or raw APIs.

### 2. MCP tools (runtime API)

Real-time interaction with the running instance:

- `get_states`, `search_entities`, `get_entity_details`, `get_home_context` — current state and compact area/domain/entity context. Prefer `get_home_context` over broad state dumps.
- `call_service` — control devices (with confirmation), and read from services that answer with data (`recorder.get_statistics`, `weather.get_forecasts`, `calendar.get_events`, `todo.get_items`); the response comes back automatically
- `get_history`, `get_logbook`, `get_calendar_events` — historical and calendar data; supplied timestamps must include `Z` or a UTC offset. For every recorded value, use `get_history` with `response_format: "values"`, then pass its exact `meta.continuation` object until `has_more` is false; `numeric_summary` covers the complete response.
- `get_devices`, `get_areas` — device and area registry
- `set_device_area`, `set_entity_area` — approved room assignments through Home Assistant's registry API (full profile; use exact IDs from read tools)
- `write_config_safe`, `patch_config_safe`, `validate_config`, `check_config_syntax` — safe config writing with validation, content protection and backup
- `get_integration_docs`, `get_breaking_changes` — current syntax, before writing any integration configuration
- `diagnose_entity`, `get_error_log`, `detect_anomalies`, `get_suggestions` — diagnosis
- `get_supervisor_health`, `get_supervisor_resolution`, `get_backup_posture`, `get_store_audit`, `get_supervisor_metrics`, `get_support_logs` — bounded, credential-redacted system evidence
- `remember_decision`, `recall_decisions`, `supersede_decision` — decision notes
- `watch_firmware_update`, `get_available_updates`, `update_component` — updates
- `screenshot_url` — visual verification (requires the `screenshot_enabled` option)
- `get_agent_capabilities`, `get_ha_llm_development_guide` — capability and native-LLM development information

Which tools exist depends on enabled integrations, the tool profile and the
current agent's permissions. With Code Mode enabled, discover tools through
`search` and call them through `execute`, using the runtime's exact signatures.
An absent direct tool is not evidence that an integration is disabled. If a tool
remains unavailable, report the limitation rather than working around it.

### 3. hab CLI (Home Assistant Builder)

**HAB 1.12.1 is the administration CLI.** Use `hab_run` when advertised by the
full MCP profile: the sidecar targets this installation; do not use shell HAB,
`auth`, `--context` or self-update. For dashboard/helper reads covered by
`hab_run_read_only`, prefer that narrower tool. If only the read-only tool is
permitted, do not switch to `hab_run` to get around its limits.

Use `guide apps` for Supervisor apps and `app request` for documented app-specific
ingress APIs (HTTP/WebSocket). Prefer guarded tools where available. Use
`guide esphome` for Device Builder selection (`--esphome-app`).
Use `guide management` for host/OS, networking, mounts, users,
integration credentials and flows, backup transfers, instance settings, Assist,
statistics and media. Use `guide operations` for health, diagnostics and recovery.
For any other task, `guide list` and the exact command schema are the reference;
see `/opt/ha-mcp-server/INSTRUCTIONS.md` → **HAB task routing**. A family in the
catalog does not mean this installation or the current user can run it.

Prefer `hab_run(args=[...])` over quoted command strings. The gateway uses JSON.
For known commands go straight to the leaf, e.g. `args=["schema","entity","update"]`.
Otherwise use `args=["schema"]` for compact discovery or
`args=["schema","--index","--search","dashboard patch","--limit","10"]` to
find commands. Follow `next_offset` only if more matches are needed. Reuse the
exact compact contract within this task; re-read live values before writing.
Load one `guide` topic when useful. Use specific filters and
`--brief`/`--count`/`--limit` when supported. Schema side-effect labels and `--plan`
are advisory, not proof of permission, a live diff or complete validation.
An entity/device/area/floor/label `update --plan` reads live metadata;
review `changes` before approval. Omitted fields stay; empty values clear supported
overrides; labels/aliases replace collections. Registry plans have no revision lock.
Check `saved` and `verified`; metadata verification does not prove runtime activation.
For missing entities check `entity get` or filtered `entity list --include-disabled`.
Before integration removal inspect `integration delete --plan` and require
`impact.status: determined`. `entity update --main-entity` inherits the device's
name and area. An explicit `--entity-id` or `--automatic-entity-id` changes
the registry ID only: it preserves `unique_id` but rewrites no references and
does not verify history/statistics migration. Use zigporter for cascade renames,
with template review. Load `guide registry` for metadata edits.
Copy `short_id` from discovery only for supported hab selectors; never shorten
entity IDs/slugs or pass prefixes to other MCP tools. Inspect `metadata.resolved_ids`;
ambiguous prefixes need fresh discovery, not guessing. Scoped IDs need the same
scope (calendar events also need the same start/end window).
For dashboard fields, prefer `dashboard patch`: preview the diff with `--plan`,
then apply with its unchanged `base_revision` as `--if-match`. Inspect `status`,
`saved`, `verified` (or `error.details.result`); conflicts require a fresh review.
Stored-JSON verification does not prove rendering; HA has no atomic conditional save.
Read before changing and read back afterwards. Inspect nested `success`, `error`,
`partial_result` and warnings. A timed-out mutation needs state inspection before
retrying. Large-output artifacts contain the CLI envelope: configuration is under
its `data`, not the whole envelope. Never reconstruct from a truncated preview.

### 4. zigporter CLI (Zigbee toolkit)

Use the `zigporter_run` MCP tool for these commands. Its sidecar
supplies credentials; the agent shell intentionally does not inherit them.
Do not run setup or create credential files. If the current profile does not
expose the tool, report that limitation and use available read-only MCP tools.

Zigbee device management, including **cascade rename** workflows across
automations, scripts, scenes and Lovelace dashboards; inspect the dry run and
template-reference limitations. `hab entity rename` changes a friendly name;
`hab entity update --entity-id` changes only the registry ID, not its references.
Also handles device
inspection across ZHA/Z2M/HA, stale-device cleanup, and mesh visualization.

Dry-run is the default for renames — always preview before `--apply`. The
`migrate` command is interactive and must NOT be used by an agent. Load
`home-assistant-zigbee-esphome` before any of this work.

### Choosing between them

| Task | Use |
|---|---|
| Editor-managed automations, scripts, scenes | Supported editor API via advertised `hab_run` commands; complete individual resource |
| Direct YAML files, packages/includes, templates | Complete-file `write_config_safe` or reviewed exact-text `patch_config_safe` |
| Check current state, control a device | MCP (`get_home_context`, `call_service`) |
| Troubleshoot | MCP (`diagnose_entity`, `get_error_log`, `get_supervisor_health`) |
| Dashboards, areas, helpers, backups, blueprints, people | `hab` |
| Verify a UI change | `screenshot_url` |
| Rename an entity or device with all references | `zigporter rename-entity` / `rename-device` |
| Inspect a Zigbee device, map the mesh, clean up stale devices | `zigporter` |
| Device firmware updates | `watch_firmware_update` |
| Core/OS/Supervisor updates | `get_available_updates`, `update_component` |

### Internal directories

For bounded direct-file changes, preview `patch_config_safe` (dry-run by default),
review the exact replacements, obtain approval, then apply the same edits with
both `expected_revision` and `expected_candidate` from that preview. Ambiguous or
overlapping matches are refused. Preview is not full HA validation; the shared
writer checks HA after saving and attempts guarded recovery on failure. Neither
write tool reloads HA. Preserve separately approved reload and verification steps.

Home Assistant manages internal state in `.storage/` and friends. They are not
designed for direct access, have no stable schema, and can corrupt the
installation if modified. Use configuration files or MCP tools instead — see
the restricted-directory table above.
