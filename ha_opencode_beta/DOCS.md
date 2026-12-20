# OpenCode Beta

This is the **beta channel** for the OpenCode add-on. It contains experimental features and fixes that are being validated before inclusion in the stable release.

**Backups from 3.5.5b1:** Supervisor stops the beta app for its part of the backup and restarts it if it was running. Finish active requests first. Installed voices and speech models, user-installed npm packages, skills, app settings and conversation history travel with the backup. Temporary speech downloads and extraction directories do not. From **3.5.5b2**, the CLI recreates its diagnostic log after restore; its preferences are still backed up. To include files you set up under `/homeassistant`, include Home Assistant configuration in the backup as well.

If an update backup fails at `finishing_file`, the failure is while Supervisor closes the archive on its destination. Check free space and the **default backup storage** used by Supervisor for updates. If it is a network mount, try a local default with enough free space, keeping backup enabled, and keep a separate off-host copy. Preserving installed models means the archive can still be large. The first update **to** this version uses the previously installed version's backup policy.

Beta **3.6.0b0** builds on **3.5.5b2** with HAB 1.12.1, single-save script editing,
Assist startup checks and ingress session recovery. Existing beta users can update
in place. It retains [multiple reverse-proxy addresses](#multiple-reverse-proxy-addresses)
for the API and OpenChamber.
Beta **3.5.3b1** improved terminal reconnection, OpenChamber asset caching,
access to migrated conversations, and reporting when pinned decision notes do
not fit. It retains [direct desktop HTTP](#direct-desktop-http-no-proxy) and
HTTPS without a reverse proxy. LAN access is off by default.

Beta **3.5.4b2** fixes a V1 history migration that could stop with `message_projection_mismatch (fields: data.text)` when OpenCode generated a notice about a legacy `todowrite` call ([#230](https://github.com/magnusoverli/opencode/issues/230)). Keep the original history intact; the corrected validator checks it on startup.

This beta pins OpenCode `2.5.1`, OpenChamber `2.10.0`, and HAB `1.12.1`. The
add-on disables OpenChamber Machines and cross-machine file transfers. It retains
stable's desktop/mobile workspace recovery and live PPQ
private-model discovery. It now includes stable 3.5.0's Zigporter compatibility,
HAB registry-cache and project-upgrade fixes. Beta keeps its own app identity and persistent storage; installing
beta does not transfer stable conversations or sign-ins. HA 2026.10 integration includes native LLM API discovery, prompt/context
forwarding and an experimental native Assist/AI data-task adapter. The roadmap
is tracked in [#45](https://github.com/magnusoverli/opencode/issues/45).

Agent guidance covers all 48 HAB command families, including which operations use the add-on's guarded tools.
OpenChamber uses immutable commit
`1232eeb7bb6fdd94586e4e48bf7f669e33e10e0e`, built with Bun `1.4.5` and the reviewed
security lock. The app retains its Ingress asset/API/terminal-WebAssembly and
private-backend adaptations, rebases the editor/mobile recovery patches, and uses
upstream's Git 4 environment policy and streaming-proxy fix.
This version fixes blank OpenChamber Terminal panes through Home Assistant ingress
and direct access. It also keeps recovered workspaces selected after reload and
lets you retry failed selection saves without clearing conversation navigation.
It retains expanded 2 MiB decision-note storage, history backups
and coordinated writes, bounded paginated/exact recall, and small-digest refreshes
after approved changes. See [Decision notes](#home-context-beta)
for limits and recovery guidance. It retains the OpenAI browser/device sign-in
fixes, parser-based safe-write validation, guarded global Markdown agent imports
and the opt-in for remote TTS/STT servers. Installed Supervisor
upgrade/rollback, real Wyoming/Piper/Whisper speech, public relay pairing and
account-backed encrypted inference remain unverified. Stable remains unchanged.

## Stable baseline reconciliation in 3.5.1b4

Earlier 3.5.1 betas continued from the previous beta tree rather than the complete
stable 3.5.0 implementation. This release reconciles the shared code before the
next stable promotion. It adds stable's reviewed Zigporter 1.4.2 compatibility
overlay, HAB registry/state-cache invalidation and upgrade preservation of project
placement/archive metadata, including the previous stable OpenCode 2.1.4 runtime.
Stable's OpenChamber trust tests and HAB fixtures are included in beta qualification.

All b0–b3 changes remain, including default-off Code Mode, native policies,
instruction cleanup, guarded cache reclamation and browser channel isolation.
Beta retains its own app identity, native MCP provenance, companion ownership,
pattern-update URLs, workspace selections and decision-note directory.

Before stable promotion, verify the installed beta upgrade: retained conversations,
sign-ins, custom agents/skills and terminal preferences; stable/beta switching;
and a read-only preview followed by the normal approved Build workflow.
Automated fixtures do not establish installed upgrade/rollback acceptance.
Back up the beta app before updating; rollback requires that matching backup.

## Stable/beta workspace isolation in 3.5.1b2

Home Assistant Ingress serves both apps on the same browser origin. Earlier
versions stripped `ADDON_CHANNEL` when launching the proxy, so beta incorrectly
used stable's browser-storage namespace. Switching instances could restore a
private chat directory that exists only in the other app and immediately show
**Workspace unavailable**.

Beta now preserves its channel identity through that restricted launch
environment and uses `ha-opencode-beta`; stable continues using
`ha-opencode-stable`. Existing browser entries and conversation history are
preserved, not copied or deleted. Beta may initialize fresh browser preferences
instead of inheriting the shared namespace.

If a bad selection was already persisted in beta's server settings, select
**Open /homeassistant** once on the recovery screen. This starts a new draft;
historical conversations retain their recorded directories. Reopening a
conversation whose original workspace is genuinely missing can still show the
recovery screen.

## V2 consolidation in 3.5.1b0

### Experimental MCP Code Mode

Enable **MCP Code Mode** (`mcp_code_mode`) to use V2's `search`/`execute` discovery
and JavaScript execution for bundled and native HA tools. It is **off by default**:
small/local models may perform better with direct tools. The tool profile still
limits the catalogue, and every operation remains subject to runtime permissions.
Changing an app option requires an app restart.

`get_agent_capabilities` and `supervisor_app_apply` stay direct. The pinned V2
per-tool hooks do not observe nested Code Mode calls; preserving these direct
paths keeps capability provenance and the reviewed apply/approval flow intact.
In a Code Mode Build session, the capability result reports its complete agent
catalogue as **unknown**, with separately observed direct-tool names. It does
not mistake the smaller direct list for all available tools. The managed
read-only agent denies `execute`; V2 exposes its permitted MCP tools directly
instead, and still excludes apply and native HA tools.

External MCP definitions accept their own `"codemode": true` or `false`
(default `false`) and native `"disabled": true` or `false`. The old `enabled`
spelling remains accepted; contradictory pairs are rejected. LSP and the private
Assist adapter keep direct tools and their existing contracts.

An automated fixture compares serialized initial requests against the real full
bundled catalogue and exercises read-only preview → Build → native approval in
both modes. This is **not** a real-model accuracy, latency or token-cost benchmark.
Use the qualification record for measured evidence and installed checks still due.

### Instruction ownership

The packaged `/opt/ha-mcp-server/AGENTS.md` is copied to the managed global
`/run/opencode-v2/config/opencode/AGENTS.md`. It is the single app-owned source
loaded by the server. Dynamic briefing/decision context and user
`/homeassistant/AGENTS.local.md` remain bounded and refreshed by the V2 context
plugin. The actual server working directory is an isolated workspace; file work
uses absolute `/homeassistant/...` paths.

Startup no longer deploys a second `/data/context/AGENTS.md` or injects complete
HAB/Zigporter help listings. Use the authenticated gateways' bounded discovery
when needed. An old private beta copy is removed only when it matches its exact
recorded ownership hash. Edited/unverifiable copies remain in place with review
guidance; move wanted custom rules into `AGENTS.local.md`. Beta does not remove
or rewrite `/homeassistant/AGENTS.md`, which may belong to stable or the user.

### Native policies and managed boundaries

The complete generated configuration passes the pinned native V2 schema,
including `update: "disable"` rather than its old `autoupdate` alias. The exact
old app-owned client document is converted without touching `cli.json`.
Sensitive-read denials also use native `tool.use` policies, which cannot be
overridden by an agent's allow or saved approval.

The adapter review retains these boundaries deliberately:

| Boundary | Reason retained |
| --- | --- |
| Approval-rule compilation for custom agents | Native policies only allow/deny; they cannot preserve mandatory ask behavior or client revision/readiness checks. |
| Private workspace and disabled project discovery | Native policies do not sandbox plugin code or replace the app's credential/process isolation. |
| External MCP launch/credential adapter | It supplies bounded secret resolution and unprivileged local processes. Native settings alone do not supply those guarantees. |
| External OAuth | Not exposed by this app adapter; a complete durable sign-in/callback/recovery flow needs separate qualification. Do not assume upstream `/mcps` setup writes the app's persisted settings. |
| HA LSP adapter | V2 does not execute native LSP servers; the app supplies authenticated HA diagnostics. |

Native managed `/etc/opencode` configuration was reviewed, but moving all
configuration roots is not required for native policies and would change
discovery/precedence without eliminating the above adapters. The app continues
to own its private generated configuration. Trusted custom plugins remain
root-level code, not sandboxed by tool policies.

### Retained legacy data

From the **app's root shell**, inspect metadata without reading user file contents:

```sh
opencode legacy-data inspect
```

The report separates original history/accounts, old client state, active
skills/agents/MCP assets, user-installed packages and disposable V1 cache.
Only the app-owned generation marker is read to identify active V2 state.
Sizes are bounded inventories; an unsafe or oversized tree is **unverified**,
not zero bytes. The report never prints individual filenames or credentials.

Only `/data/.cache/opencode` is eligible for explicit quarantine:

```sh
opencode legacy-data quarantine-cache --review <cache-revision-from-inspect>
```

Quarantine requires Linux app-root access, a validated active-generation marker
and an existing V2 database (not a live database-health check), the
migration lock, unchanged reviewed metadata and no observed process using the cache.
Links, special files, nested mounts, incomplete inventories and inaccessible
process evidence block quarantine. It may require a maintenance environment where
process usage can be inspected. The directory is always preserved at
`/data/.cache/.opencode-retired-<revision>` for manual inspection, including when
post-quarantine checks fail. Do not retry by deleting unknown directories.

**3.5.1b1 removes live deletion.** The old `clean-cache` command is a
compatibility alias for quarantine only. Neither live command reclaims disk space;
success reports `status: "quarantined"`, `quarantine_path` and `bytes_reclaimed: 0`.
Inventory reports `quarantine_supported` separately and keeps
`cleanup_supported: false`.

Process scans and metadata snapshots cannot freeze concurrent writers. A second
snapshot detects the reported transient writer during the process scan, but even
a write after the final check is preserved because the live command has no deletion step.
Quarantine is not proof that the directory is idle or immutable.

#### Seven-day startup reclamation

Successfully quarantined cache receives a private, root-owned receipt under
`/data/.opencode-legacy-quarantines`. After **seven days**, it is eligible for
automatic expiry on the next **cold app startup**. No restart is scheduled solely
for cleanup. The grace period starts when quarantine is recorded, not at a file's
last-modified date.

Expiry runs synchronously from the container's PID-1 entrypoint, before s6,
plugins, hooks or client services launch. The helper verifies that entrypoint is
its PID-1 parent and that no other processes exist in the container. Calling the
helper from a running app is refused. This relies on the app's private data
volume; concurrent host/admin modifications to that volume are outside this
startup boundary.

Only recorded directories matching their reviewed metadata can be removed.
Future timestamps, changed data (including file change-time differences),
unsafe receipts, links, nested mounts, missing active-state evidence or an
unverified startup phase cause preservation. Pre-existing quarantines without
receipts are never adopted for automatic deletion. An interrupted removal
disarms its receipt and leaves any remainder for manual review.

Startup logs identify removed directories, total logical bytes removed and
reasons for skipped candidates. Filesystem space actually recovered can differ
from logical byte counts. Work is bounded; cleanup failure does not prevent
ordinary app startup. Inventory's `cleanup_supported: false` means there is no
live cleanup command; its `quarantine_retention_days: 7` describes startup expiry.

This command **never deletes original conversation history or account files,
the shared `/homeassistant` tree, `/data/.config/opencode`, `/data/.npm-global`,
active V2 generations or terminal preferences**. Those are not disposable cache.
Historical runtime test fixtures and late-upgrade conversion remain necessary;
the production image still ships just one OpenCode runtime. Rollback means
restoring a matching app backup, not selecting V1.

### Experimental native Assist and AI data tasks

The beta can act as a model backend for HA through the optional
[OpenCode Assist companion](rootfs/opt/opencode-assist/custom_components/opencode_assist/README.md).
**3.2.0b2:** the Supervisor-only setup below replaces the experimental manual
pairing used in **3.2.0b1**. Enable `ha_assist_enabled` and
restart the app to install it into HA's `custom_components` directory. It is off
by default. **Restart Home Assistant (Core) after installation or an update**;
restarting only the app cannot load the new code. A Core restart interrupts HA
and Assist temporarily; it is never triggered automatically.

**3.2.0b3:** setup includes a brief description beneath each
entity choice and explains that both types can be added, one at a time. After a
companion install/update, an HA notification provides the version and Core-restart
instructions. The app retries delivery if HA is unavailable and avoids repeating
delivered notices on app restarts. HA clears the notification on Core restart;
dismiss a delayed reminder if you already restarted after its installation time.

After restarting Core, open **Settings → Devices & services** and configure
the discovered **OpenCode Assist** app. Choose whether to create a conversation
agent or AI data task and confirm the connection; HA then opens model/API selection
automatically. **No URL or key needs copying.** Starting from **Add integration →
OpenCode Assist** uses the same Supervisor discovery flow.

**3.2.0b6** removes the redundant Assist setup header from both Ingress interfaces.
Use Home Assistant's discovered integration or **Add integration** for setup.
Companion **0.1.0b9** reports AI tool and request limits in the Core log.
From **3.6.1b0**, select up to 512 tools across APIs within the 512 KiB request
limit. Up to 128 tools go directly to the model. For larger selections such as
Spook plus Device control, the model first searches the selected catalog for
matching functions. This can add a model round trip. HA still checks permissions
and executes the calls. If you see `too_many_tools`, select fewer APIs or tools.
Start a new conversation after changing exposure. **Restart Home Assistant Core**
after the app updates the companion.

API choices come from HA's current registry and default to none; select Assist
explicitly for home control. Select the resulting conversation entity in your
Assist pipeline, or the AI task entity for `ai_task.generate_data`. To add the
other type, open **Settings → Devices & services → OpenCode Assist** and use its
add-entity buttons (also in the existing app connection's overflow menu). Both
share the current pairing, with independent model settings. Starting **Add
integration** again attempts a second app connection. This is independent of the
app's outgoing native-MCP option.

**Voice needs separate speech engines.** OpenCode supplies the conversation
agent, not speech-to-text or text-to-speech. Empty speech selectors mean HA has
no suitable speech engines configured. Use Home Assistant Cloud, or install and
start **Whisper** and **Piper**, then add their discovered **Wyoming Protocol**
integrations in **Settings → Devices & services**. Select them alongside the
OpenCode conversation agent in **Settings → Voice assistants**. Whisper supports
open-ended conversations; Speech-to-Phrase is intended for a limited set of home
control commands. Assist text chat works without speech engines. See
[HA's local voice setup](https://www.home-assistant.io/voice_control/voice_remote_local_assistant/).

**3.2.0b4:** the integration page now labels these buttons **Add
conversation agent** and **Add AI data task**; 3.2.0b3 omitted their translation
keys, leaving the add-entity controls unlabeled. Repeat setup now explains the
correct path and links to the existing integration. Once paired, the app's setup
page opens that integration directly instead of starting another connection flow.

**3.2.0b5:** each app connection allows one conversation agent and one AI data
task. Use **Configure** to edit an existing service. HA 2026.10 keeps the Add buttons
visible because the same type declaration also enables Configure; trying to add
an existing type shows guidance and creates no duplicate. Removing a service
allows it to be added again. Existing duplicates from earlier versions are retained.

The installer atomically installs or updates only an unmodified app-managed
copy. A manual installation (including the 3.2.0b0 ZIP) or edited files produce a
clear conflict in the app log and prevent Assist from starting. Back up and move
the conflicting directory out of `custom_components` before opting into app
management, then restart the app and Core. Disabling the option withdraws discovery
and stops the adapter, keeping installed files, pairing and HA configuration.
Code is bundled in the image, not downloaded at startup; the separate release ZIP
contains the same companion sources.

If setup reports an installation conflict, back up
`/homeassistant/custom_components/opencode_assist` (often shown as
`/config/custom_components/opencode_assist` in other HA tools), then move the
whole folder outside `custom_components`, for example into a backup folder in
the HA configuration directory. Remove any old manually paired OpenCode Assist
entry in HA; those experimental entries are not migrated. Restart the app with
`ha_assist_enabled` enabled, confirm successful installation in its log, then
restart Core and configure the discovered app. Review any local code changes
before reapplying them to an app-managed installation.

Supervisor discovery exchanges an expiring, single-use bootstrap token; HA creates
and stores its scoped pairing key, while the app persists only its digest. Ordinary
restarts and rediscovery preserve the pairing. Renew it through HA's reauthentication
or Reconfigure flow. Removing the integration revokes it when the app is reachable;
if removed while offline, the next confirmed setup replaces the old key. If no app
is discovered, check that Assist is enabled and its installation succeeded, restart
Core after companion updates, and retry when Supervisor and OpenCode are ready.

HA owns the ChatLog, caller context and selected tool execution. The adapter
streams model text and returns structured calls to HA in isolated disposable
sessions. Pairing is revocable and separate from inbound read-only MCP access.
Text and schema-validated JSON tasks are supported; images and attachments are
not advertised. Internal ports 8768/8769 must remain unpublished. The companion
README covers provider usage, pairing replacement, removal and data handling.

Contract tests use OpenCode 2.0.22 and actual HA 2026.10.0b0 ChatLog/config-flow
classes in the official HA image. Full supervised installation and Assist-pipeline
acceptance remain pending, as does crash-recovery retention qualification. A
worker/runtime crash can leave a temporary session behind.

**You can install this alongside the stable OpenCode add-on.** Both appear in the sidebar (as "OpenCode" and "OpenCode Beta").

What is separate: each add-on has its own storage, so sessions, credentials, the OpenCode binary and generated context never mix. Decision notes are separate too — beta keeps its at `/config/opencode_beta/decisions.yaml`, and copies your existing notes there once on first start so nothing is lost. Anything you record while testing beta stays out of your stable sessions.

Beta keeps its managed instructions inside the app and its decision notes in its own directory. It does not deploy or remove the shared `AGENTS.md`. User-approved configuration edits still affect the shared Home Assistant configuration. Only exact app-owned private beta instruction copies are retired; see [Instruction ownership](#instruction-ownership).

What is shared, because it is your Home Assistant configuration directory and both add-ons work in it: your actual configuration files, and `AGENTS.local.md` — your own instructions, which neither add-on ever writes and both always load.

The `4096`/`4097` ports listed under Network are *container* ports and do not clash between the two add-ons. If you expose both add-ons' LAN ports, give each a different host port.

## Upstream Attribution

This independent Home Assistant add-on redistributes and integrates
[OpenCode](https://github.com/anomalyco/opencode), copyright (c) 2025 opencode, under the
MIT License. It is not made by, affiliated with, or endorsed by the OpenCode
team or Anomaly. The complete OpenCode notice is included in the add-on image
at `/usr/share/doc/ha-opencode/NOTICE` and in this repository's
[`THIRD-PARTY-LICENSES.md`](../THIRD-PARTY-LICENSES.md).

## Current Beta Changes

- **3.2.1b1 qualification**: Pins OpenCode CLI/plugin `2.0.26`, OpenChamber `2.2.0` and Puppeteer `25.13.0`. Upgrade tests include existing `2.0.22` generations. Qualification checks the versioned image installed through Supervisor, its actual image ID, production npm audits, `/data` temporary-directory regressions, and Chromium screenshots.
- **3.2.1b0 recovery qualification**: Validate the OpenCode 2.0.22 legacy-tool notice, repair migrated `/homeassistant` placement before first-startup activation, and recover an older generation's missing converter home. Recovery uses validated private copies; existing V1 data is retained. Beta and stable have separate storage, so installing beta does not import or repair stable history. Keep a Home Assistant app/data backup before testing an upgrade.
- **Opt-in relay reconnection**: `openchamber_relay_host` restores passive reconnection with LAN web UI disabled. LAN-enabled clients still expire at restart; see [OpenChamber Relay Hosting](#openchamber-relay-hosting).
- **Stable 3.1.0 baseline**: Includes stable's complete large-HAB-output exports, runtime-aware template validation, 32 GiB history-migration preflight and startup progress messages.
- **Native LLM API discovery**: `get_agent_capabilities` and `ha://agent/capabilities` query `llm/api/list` on each check, show registered IDs/names, and diagnose the configured selection without changing it. The development guide targets HA `2026.10.0b0`.
- **OpenChamber session creation fix**: Beta `3.0.0b19` fixes HTTP 400 errors when creating sessions or sending JSON requests through Home Assistant Ingress. A first message and free-model reply have been verified through the actual browser UI and Core Ingress.
- **Official V2 runtime**: Beta `3.2.0b6` pins the CLI and plugin to OpenCode `2.0.22` using the official `@opencode` packages.
- **Forward state upgrades**: Earlier V2 data upgrades through a validated private copy, preserving conversations, sign-ins and permissions. Successful upgrades remove obsolete generations; failed conversion preserves its input and reports an error. There is no application runtime fallback or rollback selector.
- **V2-only runtime**: Beta `3.0.0b18` runs one pinned OpenCode V2 server. V1 and the runtime selector have been removed. The server runs as root for Home Assistant filesystem compatibility; its attached terminal runs as UID `60001`.
- **Managed CLI**: `opencode` and `opencode2` address the same V2 server. `opencode status`, `opencode service status`, and `opencode api GET /api/info` inspect the existing server without starting another daemon.
- **YAML language assistance**: The `ha_yaml_*` tools provide credentialed HA diagnostics, completion, hover and definitions through a supervised language-server worker. Whole-file YAML formatting is opt-in.
- **Fresh V2 provider sign-in**: V1 sessions migrate into V2, but V1 provider credentials do not. Authenticate providers once with `/connect` in V2; the retained V1 credential remains untouched.
- **Native Home Assistant MCP in V2**: Enabling the optional native bridge adds `homeassistant_native` alongside `homeassistant`. The sidecar keeps the Supervisor token out of inherited V2 environment, managed config, logs, and model context. Because allowed V2 shell commands run as container root, they remain trusted code rather than an OS-isolated boundary.
- **Complete entity history**: `get_history` can page through every recorded state change as compact value/timestamp pairs and reports complete-window numeric summaries while preserving the bounded newest-200 default.
- **ESPHome 2026.8 support**: Device Builder migrations can be previewed as validated, hash-guarded candidates; structured DNS/mDNS/ICMP troubleshooting and bounded crash decoding are available; naturally completed log and job streams now finish immediately.
- **Startup hooks**: Your own `.sh` scripts, kept in your configuration directory, run once every time the add-on starts — the supported way to add a bridge or a small service without editing files inside the container, which never survives a restart. Off by default. See [Startup Hooks (Beta)](#startup-hooks-beta).
- **Home context**: Sessions now start knowing your installation. A generated **Install briefing** describes your setup (version, areas, entity counts, configuration layout, integrations), **decision notes** carry lasting decisions between sessions once you approve them, and `AGENTS.local.md` holds your own instructions where add-on updates cannot overwrite them. Both options default on and switch off independently. See [Home Context (Beta)](#home-context-beta).
- **OpenChamber V2**: The web interface is built from pinned release `2.1.0` source and its dependency lock. It attaches to the same app-owned V2 backend as the terminal, with independently supervised UI lifecycle and Ingress-adapted assets.
- **Home Assistant native tools**: Independently enabled on new installations, using HA's configured `/api/mcp` catalogue; upgrades preserve effective enabled/disabled state and migrate legacy Assist selections once.
- **Compact Home Assistant context**: New `get_home_context` MCP tool gives agents focused area/domain/entity context with area and device metadata instead of broad state dumps.
- **Native LLM provider development guide**: New `get_ha_llm_development_guide` MCP tool helps custom integration authors build `<integration>/llm.py` tool providers aligned with Home Assistant's upstream architecture.
- **Serial device access**: Selected host UART/serial devices can be mapped into the add-on for USB flashing and adapter inspection workflows. Full Supervisor `uart` and `udev` manifest flags remain disabled by default because they are static permissions, not runtime user options.
- **LAN and PPQ compatibility**: LAN frontends require a trusted HTTPS reverse proxy and separate LAN password. PPQ registers native private models when enabled with a key; select a private model explicitly. Actual upstream encryption/private-inference acceptance remains pending.
- **Web terminal clipboard fixes**: Copying inside OpenCode now reaches the browser clipboard, plain `Ctrl+V` paste works, and macOS users can use `Option+drag` to select text while full-screen terminal apps capture the mouse.
- **Touch scrolling**: One-finger vertical drag gestures inside the terminal now scroll full-screen apps such as OpenCode on phones and tablets.
- **Certified OpenCode runtime**: The app ships one pinned V2 build. Runtime upgrades arrive through app images. See [OpenCode Updates](#opencode-updates).
- **Home Assistant skills**: The detailed procedures — YAML work, troubleshooting, dashboards, Zigbee/ESPHome, development — now ship as OpenCode skills that are loaded only when the task needs them, instead of being pushed into every request. `AGENTS.md` keeps the consent and safety rules, which are always in force. See [Home Assistant Skills](#home-assistant-skills).
- **Read-only session**: Run `ha-readonly` for a session that can inspect and diagnose your installation but cannot change it — no file edits, no shell, no service calls, no configuration writes. Requires a provider/model that accepts the custom read-only agent; the default free-tier model rejects it. See [Read-Only Session](#read-only-session).
- **Sensitive file protection**: New **Restrict access to sensitive files** option (default on) denies the AI read access to `secrets.yaml`, `.storage/`, `.cloud/`, `ssl/`, and `*.key`/`*.pem` files so their contents can't reach the model. Set it to `false` to restore fully unrestricted file access. See [Sensitive File Protection](#sensitive-file-protection).
- **Focus-friendly responses**: Optional action-first, concise, progress-aware response guidance for users who find long or unstructured responses difficult to act on. Disabled by default and available in both terminal and OpenChamber modes.
- **Provider sign-in**: Real provider/OAuth flows in the new V2 preview still need qualification. See [Connecting a provider with browser sign-in](#connecting-a-provider-with-browser-sign-in).

## Startup and history troubleshooting

**Terminal reconnect (3.5.3b1):** If Ingress drops an active terminal, the
page tries to reattach to the same tmux session. If you deliberately exit
or detach, **Enter** opens the terminal again. If the page says to reopen
the terminal in Home Assistant, use the sidebar or **Open Web UI** to renew
Ingress access. Reload any terminal tab left open across the add-on upgrade.

**OpenChamber: older conversations missing from the sidebar (3.5.3b1).** Open
**Add Project → From OpenCode**, select **Home Assistant conversation history**,
then **Add selected**. Expand the `workspace` project in the sidebar. This adds
the existing project directory to OpenChamber; the conversations keep their
original IDs and messages. Archived conversations stay in Archive.

The option appears when the backend lists a root conversation in
`/run/opencode-v2/workspace`, that directory is available, and it has not
already been added. If it is already registered, expand its existing project.
A message-search hit alone does not establish that the backend can open the
conversation. Stable and beta have separate history: use the channel where the
conversation was created.

| Symptom | What to check |
| --- | --- |
| Custom configuration could not be prepared; sidecar inactive | Read the first `opencode_config` or `external_mcp_config` error. Correct that option and restart; the sidecar waits for successful configuration staging. Reinstalling is not required. |
| `opencode-container-init` rejects `/homeassistant` | The failure is before migration. The log now identifies a missing mount, a symlink/file, or the observed versus required numeric UID/GID. Include that metadata and your installation type in the report; do not recursively change configuration ownership. |
| `event_sequence_mismatch` on V1 conversion | Beta 3.2.1b0 accounts for the compatibility notice added by OpenCode 2.0.22. Let startup finish; if validation still fails, report the error and structural counts without sharing databases or credentials. Do not reset the database. |
| An older activated generation lacks `home` | Beta 3.2.1b0 reconstructs this converter directory in a validated private copy. Missing required state/database instead produces `missing_generation_state` or `missing_generation_database`; retain the data and report the error rather than creating an empty database. |
| Migrated sessions appear missing | Beta 3.2.1b0 places exact `/homeassistant` sessions in the managed UI project, including existing V2 upgrades. Other locations remain separate. Ctrl+A switches to all projects in the picker; Ctrl+O can search across locations. The pinned picker still lists at most 50 root sessions and does not paginate or list child sessions. |

### Custom agents

OpenChamber **Settings > Agents** saves global user agents persistently under
`/data/.config/opencode/agents/`. Saves and deletes succeed only after the managed
backend confirms activation. Existing Markdown definitions in `agents/`, `agent/`,
`modes/` and `mode/` are imported at startup; nested names such as `team/reviewer`
are supported. Manual file edits require an add-on restart; UI edits activate live.
Deleting a built-in agent override restores its native defaults.

Use native V2 frontmatter (`description`, `model`, `mode`, `hidden`, `disabled`,
`color`, `steps`, `request`, `permissions`) and put the system prompt in the
Markdown body. Limits: 64 agents, 64 KiB per file, 1 MiB total, four name segments.
Files must be regular, single-link files owned by root, with no group/other write
access; symlinks, YAML aliases/tags and file/environment substitutions are refused.
Invalid files are not imported, and a live refresh retains the last validated
definition rather than applying malformed content. If activation fails, the UI
attempts to restore the previous saved file without replacing a newer edit and
reports whether backend rollback was verified.

Managed Home Assistant and maintenance agents cannot be overridden. Sensitive-file
denials and required confirmations cannot be relaxed; stricter user denials remain
effective. Global JSON configuration/plugins and project `.opencode/agents` are
not imported, and project-scoped UI saves fail explicitly. This does not enable
OpenChamber's separate callback/tool integration. Use **Home Assistant Read Only**
for the add-on's supported audit policy.

## Home Context (Beta)

Four files decide what OpenCode knows about your installation before you type anything. Run `ha-context show` in the terminal to read every one of them, and `ha-context status` to see what each costs.

| File | What it is | Who writes it |
|------|-----------|---------------|
| `/run/opencode-v2/config/opencode/AGENTS.md` | The app's packaged global instructions | Regenerated from the image at startup |
| `/config/AGENTS.local.md` | **Your** standing instructions | You; the add-on never touches it |
| `/data/context/home-briefing.md` | Generated summary of your setup | The add-on, rebuilt on every start |
| `/config/opencode_beta/decisions.yaml` | Lasting decisions you approved | OpenCode, only when you say yes |

**Your own instructions.** Create `/config/AGENTS.local.md` for standing preferences — "all Zigbee goes through Zigbee2MQTT", "new config goes in `packages/`", "always show me the diff first". A commented example lands at `/config/AGENTS.local.md.example` on first install. Add-on updates never overwrite it, `AGENTS.md` still wins on conflict, and deleting the file turns it off.

The context reader retries short-lived filesystem errors. It silently skips
missing optional files. If an existing `AGENTS.local.md` still cannot be read, the request
stops with the path and a reason code rather than running without your rules.
Check that it is a readable regular file, not a link, at most 32 KiB. If a generated
briefing or decision digest exists but cannot be read, OpenCode warns and skips it.

Older releases maintained additional AGENTS copies. Beta now uses the packaged global source and preserves edited legacy files for review. Custom rules belong in `AGENTS.local.md`; the app never overwrites that file.

For long dashboard projects, keep a short project checkpoint: the last verified
revision, what must stay identical, one next change and the visible acceptance
checks. Refer to it by path after compaction or a model switch. A summary may
omit details. For example, when adding cards 11–14, compare cards 1–10 against
the baseline and verify the new entity bindings in the rendered dashboard.
Ask for separate **configuration checked** and **UI verified** results; if no
browser or screenshot is available, the second result is **not verified**.

**Install briefing** (option, default on). Regenerated at every start: Home Assistant version and installation type, how your configuration is split up (including whether `automations.yaml` is UI-managed), your areas and floors by name, entity counts per domain, integrations and device stacks, and your custom components. It is rebuilt rather than appended to and capped at roughly 500 tokens, so it cannot grow. It is produced by the add-on, not the AI, and never contains `secrets.yaml` values, tokens, or your coordinates.

**Decision notes** (option, default on). Configuration records *what*; notes record
*why*. OpenCode proposes a lasting note and writes or retires it only after you
approve. Beta keeps the plain, hand-editable v1 YAML record in
`/config/opencode_beta/decisions.yaml`, separate from stable's notes.

**Storage is not prompt size.** The beta accepts up to **2 MiB**, with no active-
or total-note count cap. Existing IDs, metadata and replacement links are preserved;
replaced notes remain as superseded history. New note text/reference limits still
apply. Oversized, unsupported-version or malformed files are not overwritten or
automatically pruned. A readable subset of a partially damaged file can still be
recalled, explicitly marked incomplete.

**Standing context stays small:** the digest remains capped at **2 KiB** including
its warnings (roughly 500 English tokens, not an exact tokenizer measurement).
It includes whole active decisions in priority order and states how many did not
fit. `pin: true` gives priority, **not guaranteed inclusion**; up to ten notes can
be pinned. Rationale and superseded history are retrieved only when needed.
Notes are screened for credential-shaped content before reaching the model.

Approved tool writes refresh the digest automatically. Unchanged digest content
is not rewritten. The managed V2 backend uses changes on subsequent requests in
both existing and new conversations; this can reduce prompt-cache reuse after a
note changes. If saving succeeds but refresh fails, the tool reports **saved;
context refresh failed**. The note is still retrievable; correct the reported
filesystem problem and run `ha-context refresh`. Manual file edits are picked up
at app startup or with that command, not merely by opening another conversation.

### Recalling decisions

`recall_decisions` returns at most **8 KiB per response**, including warnings and
pagination information. The `limit` option (default 20, maximum 100) is an upper
bound, not a guarantee that that many notes fit.

- Use `id` alone for exact lookup, including superseded notes and their replacement
  link. Historical notes explain prior choices; they are not current constraints.
- Search with `query`, or exact `file`, `entity` and `integration` references.
  Multiple reference filters are combined with AND. Files use the stored relative
  path, for example `packages/lights.yaml`; missing references may need text search.
- Search defaults to active notes; set `include_superseded: true` for history.
- If `has_more` is true, repeat the **same filters and limit** with `next_cursor`
  as `cursor`. A changed record or readable scope invalidates the cursor: restart
  without it instead of mixing revisions. Raising `limit` alone is not pagination.
- An individually oversized note is explicitly marked **not returned**; pagination
  can continue past it. Its complete contents remain in YAML for local review.

Read-only recall is available in compact and the managed read-only agent when the
feature is enabled. Recording/retiring remain excluded there. Shipped guidance
asks the agent to recall relevant decisions before drafting configuration changes
and avoid repeated lookups unless scope or notes change. There is no automatic
relevance-injection service, model-powered summarizer or extra inference provider.

### Backups, recovery and older releases

Before overwriting an existing valid record, the writer saves the exact preimage
in `decisions.yaml.backup` with an app-owned comment marker. This is one rolling
last-good backup, not a substitute for Home Assistant backups or version control.
An unrecognised `.backup` file is preserved and blocks the write; legacy `.bak`
files are not changed. Writes and digest publishing are coordinated across app
processes. Observed manual-edit conflicts stop the write, but external editors
do not participate in the app's lock: do not edit notes while a tool is saving.

Back up first and stop the beta app before restoring. Copy the backup's contents
**after its first app-owned marker comment** over `decisions.yaml` to restore the
exact preimage without adding bytes to a near-limit file, then restart. Valid dead-process locks are recovered; unknown
or live locks are preserved with a local-review diagnostic. Never remove a lock
without confirming no writer is running. Storage remains v1, so no database or
archive migration is needed. Older releases can read the record but retain their
old write limits; downgrading does not automatically shrink it or restore history.

Adds three MCP tools: `remember_decision`, `recall_decisions`, `supersede_decision`. With the option off, they are not offered to the AI at all and your existing notes file is left untouched.

## Focus-Friendly Response Mode (Beta)

Turn on **Focus-friendly responses (beta)** in the add-on **Configuration** tab and restart the add-on. The mode shapes OpenCode responses to lead with the next action or result, number multi-step work, show progress, keep ordinary lists short, and end with one concrete next step.

This is an output-formatting preference, not a medical feature. It does not diagnose ADHD, create a health profile, change model access, grant permissions, or bypass confirmations. Home Assistant safety requirements remain in effect: proposed changes, validation results, backups, destructive-action warnings, and explicit approval are still required. Ask for an explanation or walkthrough when you want more detail.

## Add-on Folder Access

OpenCode mounts `/addons` and `/addon_configs` for Home Assistant add-on development access. Turn on **Add-on folder guidance** in the add-on configuration and restart to show these paths in the terminal. This option updates guidance, but the mounts are static add-on metadata and are not a hard filesystem permission boundary.

Treat `/addon_configs` as sensitive because it may contain configuration data for other add-ons.

## Sensitive File Protection

By default (**Restrict access to sensitive files** = `true`), the add-on adds an OpenCode `permission.read` rule that blocks the AI's file-**read** tool from opening secret/credential files — `secrets.yaml` (any path ending in `secrets.yaml`), the `.storage/` and `.cloud/` directories, the `ssl/` directory, and any `*.key`/`*.pem` files — so their contents can't be pulled into the model's context. Everything else stays readable, and the agent can still edit normal config that *references* secrets via `!secret`. The Home Assistant MCP tools are unaffected; they read live state through the API.

Set **Restrict access to sensitive files** to `false` to remove the normal agent's sensitive-file read rules. The read-only agent retains its own restrictions. The supported native `opencode_config` subset is validated before activation and does not accept direct managed-policy overrides. Opting into [third-party plugins](#third-party-plugins-beta) loads trusted backend code that is not constrained by these tool permissions; see [Custom Providers and Configuration](#custom-providers-and-configuration-beta).

**Scope/limitation:** this guards OpenCode's file-read tool (the common accidental-exposure path). It does **not** restrict shell commands, so an explicit `cat secrets.yaml` can still read the file — treat it as a strong guardrail, not a hard sandbox.

## Resource Usage

Filesystem snapshots remain disabled by app policy to reduce memory and disk pressure. This is separate from LSP and formatting. File watching ignores noisy internal paths such as `.storage/`, `.cloud/`, caches, logs and the Home Assistant database. Snapshot overrides through raw custom configuration are not currently supported.

## V2 YAML Language Assistance and Formatting

With **LSP integration** enabled, these agent tools use a real HA YAML language server:

- `ha_yaml_status`: verify the worker's authenticated Home Assistant connection.
- `ha_yaml_diagnostics`: syntax, entity, service and include diagnostics.
- `ha_yaml_completions`: suggestions at a zero-based line/UTF-16 character position.
- `ha_yaml_hover` and `ha_yaml_definition`: language-server information and definitions.

Pass a YAML path inside `/homeassistant`, or supply optional in-memory `text` to
check a draft without writing it. Sensitive files and symlink traversal are
rejected. Home Assistant credentials stay in the root-only worker; the V2 process
communicates through a Unix socket. This works independently of MCP enablement.
Include diagnostics and definitions are also confined to that workspace without
following symlinks. Sensitive/hidden targets are rejected before probing whether
they exist; `!secret` definitions never probe or return secret-file locations.

The managed config still has `lsp: false` because V2 has no native LSP runner;
the `homeassistant.lsp` plugin owns the agent integration. OpenChamber's editable
YAML views also request diagnostics and completion for unsaved drafts inside
`/homeassistant` through authenticated Ingress. Read-only and sensitive-file
views do not dispatch these requests. Diagnostics are debounced; edits, file
switches and closed views cancel outstanding work, and stale results are ignored.
The editor reports unavailable language assistance rather than treating an LSP
outage as a clean document. This assistance does not save files or reload HA;
normal editor save controls and approval policies remain separate. LAN editor
access is not enabled by this integration. Rendered live-HA completion and
diagnostic refresh passed on amd64; disabled-worker, ARM and HAOS qualification
remain part of the beta readiness plan.
The editor transport requires browser `Sec-Fetch-Site: same-origin` metadata to
validate requests across Ingress's TLS-terminating proxies. Use HTTPS (or a
localhost browser origin); browsers that omit this metadata, commonly on plain
HTTP LAN origins, receive an unavailable result rather than weakening the origin
check. Agent `ha_yaml_*` tools do not have this browser restriction.

Native `.yaml`/`.yml` edits preserve unrelated formatting by default. Enable
`yaml_formatting` to run pinned Prettier after edits, honoring `.prettierrc`.
An explicit `"formatter": false` in `opencode_config` disables every formatter;
explicit `"formatter": true` opts into YAML formatting as well and overrides
the add-on setting. Existing explicit preferences are retained on upgrades.
The targeted setting leaves other formatters and YAML diagnostics available.
Formatting does not reload Home Assistant or replace configuration validation.
The read-only agent denies edits and LSP dispatch.

### Terminal preferences

TUI Settings, favourites and recent-model/client state are stored privately in
this app's `/data/opencode-tui` and survive restarts and image updates. Stable
and beta have separate `/data` mounts. Existing ephemeral preferences are copied
when still available; files already lost by an earlier container replacement
cannot be recovered. The managed server configuration remains root-owned.
Persistent CLI preferences cannot enable custom TUI plugins.

## Desktop Browser Tools versus HA Screenshots

OpenCode's model-facing `browser` tools require a browser attached by the
OpenCode desktop app, as described in the [V2 Tools guide](https://opencode.ai/docs/tools).
Opening OpenChamber through Ingress does not attach that desktop browser. The
packaged Chromium used by the optional HA `screenshot_url` tool is a separate
capability. Desktop-browser attachment to the beta app's managed server is not
yet qualified; do not expose a Chromium debugging port as a workaround.

For Home Assistant 2026.10 app pages, use `/app/<slug>` for the app UI and
`/config/app/<slug>/info` for its information page. Older `/hassio/ingress/...`
and `/hassio/addon/...` frontend paths can return 404. Use the path from the
current Home Assistant UI and its final direct internal origin.

### Beta dependency audit scope

Qualification audits the installed OpenCode, MCP, YAML LSP and PPQ npm trees,
plus OpenChamber's actual installed packages. The latter uses explicit security
overrides and a committed lock. The unpatched upstream `braces@3.0.3` advisory
has a tested vendor depth-limit mitigation and remains visible in reports;
it is not described as a zero-finding audit. See
[security patch provenance](rootfs/opt/openchamber/SECURITY-PATCHES.md).
OS packages and JavaScript embedded in browser bundles are outside these audits.

### Pasting dashboard screenshots

In **OpenChamber**, paste an image into the chat composer with Ctrl+V (Cmd+V on
macOS), or choose **Add attachment → Attach files** and select a saved screenshot.
Confirm that an attachment preview appears and choose a model that accepts images.
If pasting fails, report your browser/device, interface mode and whether file
attachment works. The **browser terminal** currently supports text paste only;
it does not transport clipboard images into the remote TUI. The optional HA
screenshot tool captures a page separately and does not enable image paste.

## Home Assistant Skills

The add-on ships five skills that hold the detailed procedure for each kind of Home Assistant work. OpenCode loads a skill on demand, when the task calls for it, so none of them costs anything on a request that does not need it.

| Skill | Covers |
|-------|--------|
| `home-assistant-configuration` | Writing and changing YAML: automations, scripts, scenes, templates, integrations, packages. Checking current integration docs first, the HA YAML style guide, `yq`, safe writes, validation, backups, and whether a change needs a reload or a restart |
| `home-assistant-troubleshooting` | Diagnosing a problem without changing anything: bounded state, history, logbook and log queries, and ending with a recommendation |
| `home-assistant-dashboard-ui` | Lovelace dashboards, views, cards, themes, and verifying the result with a screenshot |
| `home-assistant-zigbee-esphome` | Zigbee/ZHA/Z2M inspection, cascade renames, stale-device cleanup, mesh maps, ESPHome, and firmware updates |
| `home-assistant-development` | Custom integrations, add-ons, native `llm.py` tool providers, and MCP servers |

What stays in `AGENTS.md` — and therefore loads in every session — is the part that has to be unconditional: the consent and scope rules, the secret-handling rules, the off-limits internal directories, and a short map of which skill covers what.

The skills are deployed to `/data/.config/opencode/skills/`, where OpenCode discovers them. **You can edit them.** The add-on refreshes a skill at start-up only when your copy is byte-for-byte what it last wrote; once you change one, it is yours, the update is skipped, and the add-on log says so. Delete your edited copy if you later want the shipped version back.

## Editing automations: saved versus active

The bundled `home-assistant-configuration` skill guides the agent through locating
the automation source (including custom includes/packages), preserving existing
automations and IDs, prevalidating the draft, and saving with `write_config_safe`.
You can ask: “Use the configuration skill to edit this automation, then explain
the reload and verification steps.”

Saving YAML does not apply it to the running instance. The agent should request
approval for both the write and `automation.reload`, then verify loading with
read-only tools. A domain reload avoids a Core restart but stops currently
running automation actions. The final response should distinguish **saved**,
**reloaded**, and **load verified**; testing the automation's actions is separate
and requires approval.

The `configuration` MCP profile supports safe writes but omits `call_service`, so
the agent must leave the change **pending reload**. Reload Automations in
Home Assistant's **Developer Tools → YAML**, or choose the `full` MCP profile and
restart the add-on to let the agent perform an approved reload. If a reload fails,
the agent should report that and inspect relevant errors, rather than report the
edit as complete or switch to shell/API editing.

Updated bundled guidance takes effect after an add-on restart and a new OpenCode
session. User-edited skill copies are preserved by updates; review those copies
if an older customized procedure is still being loaded.

### Safe-write YAML preflight

`write_config_safe` parses YAML before checking automation, script and template
structures. Nested lists, multiline values, anchors/merge keys, package files and
inline `homeassistant.packages` no longer depend on regex block splitting. Standard
root `automations.yaml` and `scripts.yaml` also get their standalone checks;
arbitrary include-file layouts are not guessed from a basename.

Home Assistant references (`!secret`, `!env_var`, `!input` and `!include*`) remain
opaque during structural preflight: it never reads their files or values.
Malformed YAML, duplicate keys, invalid automation structures and unsafe alias
graphs block writing. Missing script sequences or template sensor states retain
their existing warning severity. Bounds are 1 MiB of source, 64 levels, 50,000
parsed/expanded nodes, alias expansion limited to 100, and fewer than 100 issues;
exceeding a bound blocks the write rather than silently truncating validation.

A passed dry run is **preflight only**, not proof that Home Assistant will load
the configuration. Template rendering, deletion protection, backup creation and
the post-write HA configuration check remain in place; a failed/unavailable HA
check restores the backup or removes a newly created file. Reload still requires
separate approval. Parser and mocked-HA tests do not replace installed HA
acceptance testing.

## Read-Only Session

Select `home-assistant-read-only` through `/agents` in the V2 terminal. From an
app root shell, this helper creates and attaches to a read-only session on the
same managed V2 server:

```
ha-readonly
```

The native agent policy:

- denies file edits, shell commands, subagents, and the LSP tool
- permits the compact diagnostic MCP tool subset and denies mutating/unknown tools before dispatch, without changing the shared server's configured profile
- denies the native Home Assistant MCP namespace
- denies reading `secrets.yaml`, `.storage/`, `.cloud/`, `ssl/`, `*.key` and `*.pem` **regardless** of the **Restrict access to sensitive files** setting

The session uses the managed server's V2 data and provider connections; choose
its model normally. `ha-readonly --print-config` prints the native agent policy.
Other sessions retain their own agents and policy.

### Free-tier model compatibility

Normal **Build** sessions work with the tested free model, `opencode/big-pickle`.
The same model rejects the custom `home-assistant-read-only` agent with:

> OpenCode's free tier can only be used from within OpenCode

This response comes from the free-tier provider, even though the app is running
OpenCode. We treat it as an accepted provider compatibility restriction, rather
than an app defect requiring a workaround. For read-only investigations, select
a provider/model that accepts custom agents. The read-only permissions remain
in force; normal Build chat does not require a fix for this restriction.

## MCP Tool Profiles

The built-in `homeassistant` MCP server can expose a narrower capability set through **MCP tool profile**. This changes the tool definitions supplied to the model and rejects hidden MCP calls before they reach Home Assistant; it does not change OpenCode filesystem access, terminal commands, or permissions. Restart the add-on after changing it.

| Profile | Includes | Excludes |
|---------|----------|----------|
| `compact` | Read-only entity state, history, diagnostics, templates, calendars, home context, and bounded Supervisor operations evidence | Config writes, device control, updates, screenshots, `hab`, and Zigbee administration |
| `configuration` | Everything in `compact`, plus current docs, syntax checks, validation, safe config writes, and decision notes | Device control, updates, screenshots, `hab`, and Zigbee administration |
| `full` | Every currently available built-in MCP tool | Nothing beyond separately disabled features |

`full` is the default and preserves current behavior. `get_agent_capabilities` reports the active profile, exposed tool count, and omitted count.

For local Ollama and other OpenAI-compatible models, configure an effective context window of at least 64K and restart or reload the model. The complete OpenCode prompt includes built-in tools, Home Assistant tools, instructions, and conversation history; a smaller context can silently truncate tool definitions even when a small standalone `curl` tool-call test succeeds. Use `ha-mcp tools` from the terminal, or ask OpenCode to run it with its shell tool in OpenChamber mode, to list what the MCP server objectively advertises. Asking the model which tools it has only tests model recall. If the command lists a tool that the model will not call, check the model server for prompt truncation and tool-parser errors.

## MCP Plugin Reload Reliability

The beta Home Assistant MCP plugin obtains its caller credential from the V2
server's non-dumpable native bootstrap library. The credential broker still
delivers it once to the authenticated server process; subsequent plugin
activations copy it from process-owned memory. No caller credential is stored in
plugin options, written to the environment, or handed to shell subprocesses.

This replaces the earlier FD-3 handoff, which could fail on a second activation
with `EAGAIN: resource temporarily unavailable, read` after descriptor reuse
(#112). Reloads of the local plugin module also use the same native holder.
Updating requires a beta app restart so the matching native library and plugin
load together; changing only the JavaScript in a running older image is not
sufficient.

## Model Tool Evaluation


`ha-agent-eval` is an opt-in developer command that calls a real OpenAI-compatible chat-completions endpoint against fixed synthetic Home Assistant scenarios. It supplies mocked tool results and never contacts Home Assistant or executes a real tool.

Configure these environment variables through the add-on's **Environment variables** option:

```text
HA_AGENT_EVAL_BASE_URL=https://provider.example/v1
HA_AGENT_EVAL_MODEL=provider-model-id
HA_AGENT_EVAL_API_KEY=optional-for-local-or-tokenless-providers
```

Run `ha-agent-eval` to evaluate scenarios supported by the active MCP profile, or use `ha-agent-eval --profile compact` or `ha-agent-eval --scenario safe-configuration-validation`. Reports are written under `/data/evaluations/`, excluded from backups, and the command exits non-zero when any scenario fails. It evaluates model function-calling behavior, not OpenCode's full prompt or a live Home Assistant system.

The add-on does no memory-heavy start-up install, so it runs on low-memory hosts such as a 4 GB Home Assistant Green alongside several other add-ons. 8 GB or more is recommended for comfortable use alongside other memory-heavy add-ons such as Matter Server, Music Assistant, and Whisper/Piper.

## OpenCode Updates

The beta app ships one certified OpenCode V2 runtime, installed at build time and
verified against its exact pin. The terminal, API client and status commands all
refer to the same managed server. V1 and runtime rollback are not available.
The `opencode2` command remains supported throughout 3.x as an alias of `opencode`;
it does not select a different runtime or start another server.

OpenCode's auto-updater is disabled. **A new OpenCode arrives with an app update.**
Home Assistant Supervisor updates the packaged OpenCode and OpenChamber components
together. A newer upstream OpenCode release does not mean an app update is available;
check the OpenCode app's page in Home Assistant for available app updates.
Use the Home Assistant app controls to manage the service; upstream service-manager
commands that could start another daemon are rejected by the app's CLI.

If you used the old `latest` policy, an OpenCode may still exist under `/data/.npm-global`. It is left untouched but is no longer on `PATH` and is never used; the add-on logs a one-line notice about this at start-up. You can remove the now-unknown `opencode_update_policy` line from the Configuration tab at your convenience.

### Checking the runtime yourself

`opencode-smoke-test` checks the public/private V2 runtime paths, managed server
health, authenticated policy, context/MCP/LSP plugin state, workspace, credentialed
LSP connection, formatter configuration and Ingress. Incomplete integrations are
reported as skipped. It exits non-zero when a required check fails.

`opencode-v2-self-test` authenticates directly to the fixed conversation server
without proxies or redirects and checks configured plugins and read-only rules.
It creates no model session or approval prompt and never prints the server
password or places it in arguments/environment variables. `opencode status` and
`opencode service status` are non-starting checks of that same server.

### CPU requirements

OpenCode is a Bun-compiled binary, so Bun's CPU floor applies: an x64 processor must support **SSE4.2** (the x86-64-v2 level — Intel Nehalem/2008 or newer, AMD Bulldozer/2011 or Jaguar/2013 or newer). Below that line every OpenCode binary exits immediately with `Illegal instruction (core dumped)` and no add-on setting changes it; the add-on detects this at start-up and says so in its log. ARM64 is unaffected.

The regular x64 build additionally requires **AVX2** (Haswell/2013 or newer), and the add-on falls back to OpenCode's *baseline* build when AVX2 is missing. Note that upstream currently publishes the regular AVX2 binary inside the baseline package ([anomalyco/opencode#33595](https://github.com/anomalyco/opencode/issues/33595)) — the two are byte-identical in the shipped versions, so baseline mode does not presently rescue a CPU without AVX2.

For x64 VM installs, make sure the guest can see AVX2 when the host supports it. Generic QEMU/KVM CPU models can hide AVX2 and force OpenCode's baseline binary unnecessarily.

## Native Home Assistant MCP Bridge (Beta)

Home Assistant's MCP Server is **built into Core**: no separate download or add-on is needed, but it must be enabled. On **HA 2026.10+**, go to **Settings → System → AI** and enable **Model Context Protocol**. This sets up the existing MCP Server integration; it is not a new, separate server.

OpenCode's own bundled `homeassistant` MCP supplies configuration, validation, diagnostics and administration tools independently of HA's native server. The optional bridge adds `homeassistant_native`; it complements, rather than replaces, those bundled tools.

### Which URL in HA's AI settings?

**New installations use “Your MCP API” (`/api/mcp`) by default.** Startup persists and verifies native settings before activation. Upgrades retain effective enabled/disabled state, with the one-time selection migration below. The add-on builds the URL and authenticates through Supervisor; no URL or access token needs to be pasted.

| Entry in HA's MCP card | Endpoint | How it relates to this app |
| --- | --- | --- |
| **Your MCP API** | `/api/mcp` | Combines HA's selected LLM APIs. Choose `home_assistant` under **Native tool selection** (new-install default). |
| **Device control** (previously **Assist**) | `/api/mcp/assist` | Choose `assist` for focused home-control and context tools; explicit choices are retained. |
| **Home Assistant** (HA 2026.11+) | `/api/mcp/homeassistant` | Admin-only tools, not limited to exposed entities. Choose `custom` with API ID `homeassistant` only when this broader access is intended. |
| **Home Assistant Read-Only** (when enabled and connected) | `/api/mcp/mcp-<app-slug>` | This app's read-only tools made available through HA. Created by **Expose read-only MCP to Home Assistant**, the opposite-direction connection; not the native bridge's default target. |

On new HA 2026.10 MCP Server setups, **Your MCP API** exposes all registered LLM APIs by default, including APIs added later; older setups retain their selections. It can include the app's read-only API as well. On HA 2026.11+, the new `homeassistant` API provides administrative tools outside the exposed-entity boundary. The native bridge authenticates as Supervisor's admin system user, so review the selected APIs in HA rather than assuming admin-only tools will be unavailable. Choose `assist` for focused home control or `home_assistant` for HA's combined selection. Save and restart the app after changing its native selection. See [Expose Read-Only MCP to Home Assistant](#expose-read-only-mcp-to-home-assistant) for the reverse connection.

**Names matter:** the app setting `home_assistant` means the configured `/api/mcp`
endpoint. HA's API ID `homeassistant` (no underscore) means the separate admin API.

**HA 2026.11 read-only mode:** enable **Read-only** in HA's MCP Server options and
use the app's `home_assistant` selection to retain that filtering. HA omits
non-read-only tools from `/api/mcp` and rejects attempts to call them. This option
does **not** apply to keyed URLs such as `/api/mcp/assist` or
`/api/mcp/homeassistant`, nor to OpenCode's bundled tools or shell. Selecting
`assist` is not a read-only mode: it can control exposed devices.

**Conversation behavior on HA 2026.11:** for an Assist agent using HA tools, HA
reuses the system prompt and tool catalog within the same conversation. Use tools
for current state; time/state values embedded in instruction templates may remain
at their initial values. Changes to exposure may need a new conversation. HA
rejects overlapping turns on the same conversation and retains failed messages;
wait for the current turn to finish rather than resending actions blindly.

Home Assistant has a native `llm` integration and native MCP endpoints for registered LLM APIs. PR [home-assistant/developers.home-assistant#3236](https://github.com/home-assistant/developers.home-assistant/pull/3236) documents the contract: every registered LLM API is exposed at `/api/mcp/<API ID>` once Home Assistant's MCP Server integration is set up. The built-in Assist API uses the API ID `assist`.

**Which Home Assistant version you need:** the `llm` integration, the per-domain LLM tool platforms, and the keyed `/api/mcp/<API ID>` endpoints all first ship in **Home Assistant 2026.8**. On 2026.7.x and earlier, Home Assistant serves only the configured `/api/mcp` endpoint and the legacy `/mcp_server/sse` transport. In every case the **MCP Server** integration must be added in Home Assistant first — the endpoints are not served otherwise.

When **Home Assistant native tools (beta)** is on, the add-on registers `homeassistant_native` independently of bundled tools and external MCP servers. An authenticated sidecar forwards to Core through Supervisor, keeping the Supervisor token out of inherited V2 environment, managed config, logs and model context. The normal V2 server and allowed shell commands run as container root, so shell remains trusted code, not an OS isolation boundary. Choose `custom` and enter **Custom native API ID** to select `/api/mcp/<ID>`; this field is ignored for other selections. Disabled bundled routes reject stale clients too. HAB remains available through `homeassistant_hab_run` only when bundled tools are on with the Full profile.

### What you have to do

Native tools are **on for new installations**, but Home Assistant does not serve MCP until you enable its server. Upgrades do not automatically turn on a previously disabled connection:

1. **Enable Home Assistant's built-in MCP Server.** On **HA 2026.10+**, go to **Settings → System → AI** and enable **Model Context Protocol**. If it is already enabled, do not add it again. On older versions, use **Settings → Devices & Services → Add Integration → Model Context Protocol Server**. Until the integration is set up, the bridge has nothing to talk to.
2. **Review the add-on settings and restart it.** Enable **Home Assistant native tools (beta)** (`native_ha_mcp_enabled`) if previously off. Choose `home_assistant`, `assist`, or `custom` under **Native tool selection** (`native_ha_mcp_selection`). Custom uses `native_ha_mcp_api_id`. Settings take effect at startup; native-only operation does not require bundled tools.

When bundled tools are enabled, `get_agent_capabilities` reports the detected HA version, native enablement, endpoint initialization probes and upstream limitations. With bundled tools disabled, check `homeassistant_native` in OpenCode's `/mcps` view instead. Initialization/connection alone does not prove catalogue loading or execution: verify an appropriate read-only native tool next. Native-only installations do not show `homeassistant`; this is intentional.

### Upgrade policy: Assist to HA-configured MCP

Startup identifies fresh versus legacy data before rewriting version markers,
journals the migration privately in `/data/.native-mcp-state.json`, saves settings
through Supervisor and verifies readback. Native settings intentionally have no
manifest defaults because Supervisor merges defaults into saved options. A fresh
installation resolves to enabled/`home_assistant`; unknown pre-existing data is
treated conservatively as legacy. Stable and beta have separate `/data` volumes.

The upgrade makes a **one-time** change for existing installations using the
old Assist selection (including the implicit default). It targets
**Your MCP API**, `/api/mcp` (without a trailing slash), reached through
`http://supervisor/core/api/mcp`. Custom API selections are not replaced.
Migration uses the effective selection after legacy endpoint overrides: a
custom override is preserved, while an Assist override is migrated even if a
different, unused API ID is stored in the options.

| Existing native setting | Migration result |
| --- | --- |
| API ID `assist`, or old implicit Assist default | HA-configured `/api/mcp`; native enabled/disabled state retained |
| Empty API ID, already following HA configuration | Stays on `/api/mcp`; enabled/disabled state retained |
| Custom API ID | Keeps the custom ID and existing endpoint/fallback policy; enabled/disabled state retained |
| Native disabled, including effective native-off because bundled MCP was disabled | Remains off; a legacy Assist selection is updated without enabling the connection |
| Explicit Assist/custom selection made after migration | Preserved on later restarts and updates; migration is not repeated |

**Scope implication:** `/api/mcp` follows the APIs selected in Home Assistant's
MCP Server configuration. It is not guaranteed to contain Assist and can expose
more or different tools than the old Assist-only endpoint. When **Expose all LLM
APIs** is enabled, APIs registered later can also appear. Review that selection
in HA before upgrading if you require a narrowly scoped catalogue. The upgrade
does not enable HA's MCP Server, change its selected APIs or **Require admin**
setting, enable reverse sharing, or automatically turn on a disabled native
connection. See the [official Home Assistant MCP Server documentation](https://www.home-assistant.io/integrations/mcp_server/)
for HA-side API selection and access settings.

You can deliberately select **Assist** again using **Native tool
selection** and restart the app; that explicit choice will be retained. The
custom API ID field is used only with **Custom**. A preserved legacy custom API
may retain its pre-existing fallback to `/api/mcp` on HA versions without keyed
endpoints; this upgrade does not introduce a new fallback or replace its saved
custom selection. Newly selected specific APIs use strict keyed endpoints.

Startup reports the verified Assist-to-configured change once. Persisted
selection becomes authoritative so consumed legacy endpoint overrides cannot
undo it on restart; `HA_NATIVE_MCP_ENDPOINT_MODE` is reserved from custom
`env_vars`. Custom compatibility is retained in the journal and retired when
the selection changes. No HA-side API configuration is modified.

If the journal, Supervisor save or readback fails, **native stays off for that
boot**, with a warning; ordinary bundled tools remain available. Interrupted
saves resume on restart. Observable concurrent edits are detected, but Supervisor
does not offer atomic compare-and-swap. An interrupted migration with conflicting
native edits requires review rather than overwriting the edit. Keep the private
journal with your app backup; do not delete it as routine troubleshooting.

**Rollback:** back up beta app data/options before upgrading. For an older beta,
restore that backup: older manifests do not understand `native_ha_mcp_selection`.
Do not copy beta's journal into stable or claim a downgrade preserves the new
settings automatically. Installed Supervisor upgrade acceptance remains a
separate qualification step; automated fixtures are not a live HA upgrade test.

### Finding and checking API IDs

On **HA 2026.9+**, the capability tool and `ha://agent/capabilities` resource also
query the admin-only `llm/api/list` WebSocket command through Supervisor. Each
check reads the current registry; no credentials or additional access token are
needed. The query works independently of whether the native bridge is enabled.

| Report field under `home_assistant.native_mcp` | Meaning |
| --- | --- |
| `api_discovery.apis` | Registered API IDs and display names in HA registration order; not a list of successfully tested MCP endpoints |
| `api_discovery.status` | `available`, `unsupported`, `unauthorized`, `timeout`, `unavailable`, or `invalid_response`; an unavailable list does not mean an API is missing |
| `selected_api.status` | `registered`, `unknown_api`, `not_checked`, or `configured_endpoint` when the saved API ID is empty |
| `configured_endpoint_status` | Separate initialization probe of the saved endpoint |

For an `unknown_api`, select `custom` and enter a returned ID in **Custom native API ID**,
save, and restart the app. Discovery never changes that option automatically.
On older HA releases or when `llm` is not loaded, discovery reports its limitation
while the existing endpoint probes remain available. Prefer `assist` for ordinary
home control; select custom APIs deliberately.

Nothing else is required. You do **not** need to change the API ID, set any environment variable, or supply an access token — the bridge authenticates with the Supervisor token. If you skip step 1, the bridge starts and every request fails with a 404, which `get_agent_capabilities` will report.

The configured selection follows HA's MCP configuration. Preserved legacy custom selections with fallback retry keyed endpoints periodically; newly selected Assist/custom APIs require HA 2026.8+ keyed support.

Access model from Home Assistant Core: `/api/mcp` serves the selected LLM APIs,
or every registered API when **Expose all LLM APIs** is enabled. Admin access
depends on **Require admin**. New HA 2026.10 MCP Server entries default to all
APIs and admin-only access; existing entries retain their selection and access
setting. `/api/mcp/<API ID>` serves one registered API and requires admin except
for `assist`. **The configured endpoint's selection does not restrict keyed
endpoints.** Adding another API later can broaden the configured endpoint when
the all-APIs option is enabled.

That admin requirement is not a wall for this add-on. The Supervisor calls Home Assistant Core as its own system user, which Home Assistant creates in the admin group, so **any registered API ID is reachable from here** — which is what makes testing a custom LLM API from your own integration practical. If the bridge reports an unknown API ID, the ID does not exist; it is not an access failure.

The bridge adapts itself to what your Home Assistant actually serves:

- **Endpoint policy.** `home_assistant` uses only `/api/mcp`. Newly selected Assist/custom APIs use only their keyed endpoint and never fall back to a broader catalogue. A preserved legacy custom API can retain its old fallback when keyed endpoints are not served, logging the reason and periodically retrying the keyed endpoint. Unknown API errors are surfaced, not replaced. Use **Native tool selection**, not a new endpoint-mode environment override.
- **Tool schema repair.** Before Home Assistant 2026.8, `GetLiveContext` used a schema that strict MCP clients could not compile, leading to `extra keys not allowed @ data['__unparsedToolInput']` ([home-assistant/core#176762](https://github.com/home-assistant/core/issues/176762), fixed by [#176814](https://github.com/home-assistant/core/pull/176814)). The bridge repairs that legacy unprefixed tool only. Modern and custom schemas, including required parameters and intentionally unconstrained unions, pass through unchanged. Set `HA_NATIVE_MCP_SANITIZE_SCHEMAS` to `0` to disable the repair.
- **Malformed-message guard.** The bridge validates JSON-RPC 2.0 messages locally on every Core version. [Core #176734](https://github.com/home-assistant/core/issues/176734) was closed, and [PR #176782](https://github.com/home-assistant/core/pull/176782) was closed without merging. Neither establishes a confirmed crash or a release that fixed one.

Run `get_agent_capabilities` to see what the running instance supports; it reports the detected version, the endpoint status, and any known upstream limitations that apply to it. OpenCode's regular `homeassistant` MCP server remains the supported tool surface either way.

The two MCP servers are intentionally separate:

- `homeassistant_native`: Home Assistant's selected LLM API tools from `/api/mcp` by default on new installations, or a specific keyed Assist/custom endpoint when explicitly selected.
- `homeassistant`: OpenCode's add-on tools for configuration editing, validation, diagnostics, screenshots, updates, ESPHome, Zigbee, add-on development, and documentation lookup.

A native tool rejection must not trigger an automatic retry through the broader
administrative service tools. Native tool names are discovered from HA (for
example `homeassistant__GetLiveContext`), rather than assumed from older prompts.

### Native prompts and current context

Once `homeassistant_native` has connected and its catalog has loaded, use HA's
own prompt or request current context through the native tools:

| Surface | How to use it |
| --- | --- |
| Selected API prompt | Select its command in OpenCode; the built-in API appears as `/homeassistant_native:Assist`. Custom/combined API names come from HA and may be normalized by OpenCode. |
| Current home context | Ask OpenCode to use the native context tool advertised by the selected API. HA 2026.10 Assist uses `homeassistant__GetLiveContext`; OpenCode adds its server prefix. |
| Assist snapshot resource | Resource-capable clients can read `homeassistant://assist/context-snapshot` when HA lists it. APIs without the live-context tool do not expose it. In the pinned runtime, use the native context tool for model-driven reads. |

The bridge adds concise usage guidance at initialization and preserves HA's
instructions. It does not fetch or cache prompts, entity lists or snapshots at
connection time. Prompt retrieval and context reads remain on demand; refresh
context for a new current-state question. Content already included in a session
is a snapshot, not a live subscription.

Tool titles, annotations, required arguments and `isError` results are retained.
Annotations do not grant permissions: the app's read-only agent continues to deny
native tools. The bridge preserves supplied request metadata but does not invent
a room/device identity. Native errors should be reported rather than retried
through broader administrative tools.

Local candidate qualification uses the pinned OpenCode `2.3.0` process, the app's MCP
registration/forwarding code, and controlled HA/provider fixtures. It covers
prompt consumption, resource discovery, fresh native context calls, required
argument validation and read-only policy. Resource reads/cancellation also have
bridge-level tests. Live HA `2026.10.0b0`, UI resource-reader behavior and native
image acceptance remain release checks.

## Runtime And Interface (Beta)

Choose `terminal` or `openchamber` in **Interface**, save and restart, then open
**OpenCode Beta** from the Home Assistant sidebar. Both interfaces use the same
pinned V2 backend and session history through Home Assistant Ingress.
If `3.2.1b1` reports `session.prompt failed (400): Expected object`
in OpenChamber, update to `3.2.1b2`. Selecting `terminal`, saving and restarting
also provides a temporary workaround.
The error is caused by streamed prompt forwarding through the OpenChamber proxy;
it does not require resetting or migrating the session database.
The server and terminal start from a root-owned project directory, so `.opencode`
content in `/homeassistant` is not discovered as project plugins. The root server
accesses HA files directly; the attached terminal runs as UID `60001`.

For large storage-mode dashboards, `hab_run` keeps its inline preview at 20,000
characters. If `meta.truncated` is true, `meta.full_output_path` is the complete
result in a private file under the runtime workspace. Inspect and transform that
file before a whole-config dashboard write; never reconstruct from the preview.
Files older than 24 hours are pruned on subsequent exports, and container restart
clears them.

The beta bundles **HAB 1.12.1**, pinned to source
`822acf9f8fedbc6bd00957132feabfb1988d24a1`. Its `hab_run` tool accepts literal
`args` arrays as well as legacy `command` strings. It returns compact command
schemas and guide indexes on demand, defaults to JSON and preserves large
results up to a 16 MiB process-output bound. The default deadline is 60 seconds
(configurable to 120); a timeout or output-limit failure does not prove a
mutation failed to apply. Use read-back verification before retrying. Dedicated
ESPHome tools handle long-running firmware work.

For editor-managed scripts, HAB saves once, lets Home Assistant reload the
scripts and checks the loaded configuration for up to five seconds. The warning
`Script saved, activation unverified.` means the save succeeded but HAB could
not confirm activation. Read back the stored script and check the loaded
configuration separately. Do not repeat the save or reload based on that warning.

With the Full profile, try asking:

| Request | What the agent checks |
| --- | --- |
| “Why is this sensor missing?” | Registry data even without live state, including who disabled it. |
| “What would removing this integration affect?” | A live deletion preview covering entities, devices and dependent integrations. An undetermined impact is reported as unknown. |
| “Preview making this switch use its device's name and area.” | Main-entity metadata on Core 2026.11+. Automatic ID changes are separate from display names and do not rewrite references. Core 2026.12+ can preview both changes together. |
| “Check this app's API status through ingress.” | The app's documented HTTP or bounded WebSocket API, using its installed slug. |
| “Diagnose kitchen.yaml on the dev ESPHome Builder.” | Explicit app selection and Device Builder DNS, mDNS and ping results. |

Live app ingress and HAB ESPHome commands need the long-lived access token in
the add-on settings. Standalone HAB named logins are not used by the gateway.
Device Builder jobs can outlive CLI timeouts. Check job status before resubmitting.

Large artifacts retain the CLI envelope; extract the successful result's `data`
for a dashboard save. A CLI `--plan` can be a static preview, so inspect current
configuration and verify the applied result. Marketplace commands require HA
2026.11+. CLI updates are delivered with app updates.

OpenChamber is built from release `2.1.0`, source commit
`90726f9949da3408b2baf0f997e24bd71455946e`. Its web package reports upstream
version `2.1.0`; the immutable source identifies this release. Its client
dependencies are independent of the app's backend pin.

The UI binds to `127.0.0.1:3010` behind the app's Ingress proxy. Its backend
credential stays in process memory, and it receives no Supervisor token. Stopping
the UI leaves the V2 backend running. Updates arrive through app images; the
web interface cannot start or upgrade a separate backend. There is no V1 runtime selector.

Browser startup, shared history/policy and independent UI stop/start have passed
amd64 devcontainer acceptance. Full streaming/reconnect, provider/OAuth, UI editing
and ARM/HAOS qualification remain pending.

### Connecting a provider with browser sign-in

Starting with `3.2.0b6`, OpenChamber's **Usage** panel reads the active provider
credentials through the managed OpenCode API, rather than reading its database
directly. Retained V1 sign-ins are never used.
OpenCode owns OAuth refresh. If Usage reports expired authorization after an idle
period, send a chat message and refresh Usage; reconnect OpenAI if chat also fails.
This warning concerns provider quota access, not saved conversation history.

New OpenChamber chats remember the last-used available model in that browser.
This takes precedence over the new-chat model defaults; those defaults are used
when no remembered model is available. The configured agent still applies, and
existing sessions keep their own selections.

Connect OpenAI directly in **OpenChamber → Settings → Providers → OpenAI**;
there is no need to switch interfaces or restart the app:

- **Codex device code (legacy)** avoids localhost callbacks. Open the verification
  link, enter the displayed code, and approve access. Keep the OpenChamber sign-in
  screen open; it polls automatically and refreshes the provider after approval.
  This is the legacy Codex authentication route, not the newer ChatGPT sign-in;
  model availability and supported features may differ.
- **Sign in with ChatGPT** is the newer method. Its sign-in link opens the app's
  handoff page: continue to OpenAI and approve access. If the browser cannot open
  the localhost callback, copy its **full URL**, including all query parameters,
  from the address bar into the original handoff page and select **Complete
  sign-in**. OpenChamber detects completion automatically. The handoff supports
  this method's dynamic callback port and first-time client registration.
- **Codex browser (legacy)** also uses the handoff, but retains the older Codex
  browser authentication route. It is not silently substituted for ChatGPT login.

OpenAI login/consent remains necessary. The browser's localhost refers to your
own device, not the HA container; automatic redirects for the newer method need
upstream remote-hosted callback support. Do not edit the callback hostname or
forward its port. Callback URLs contain temporary authorization secrets: paste
them only into the matching handoff, never into chat, logs or issue reports.
Cancel abandoned attempts in OpenChamber and start again if a handoff expires.
OpenCode owns credential storage and token refresh for every method. Other
providers may have different callback requirements.

The first V2 activation migrates sessions but does not copy legacy V1 provider
credentials because the formats are incompatible. Authenticate each provider
once. Existing V2 credentials, including those copied by an earlier beta, are
preserved; reconnect providers that return HTTP `401`.

Upgrading from OpenCode `2.0.13` validates a private copy of the existing V2 state
before activation, preserving conversations, provider sign-ins and session permissions.

## Expose Read-Only MCP to Home Assistant

This optional server lets **Home Assistant use tools from this app**. It is the
opposite direction from the native Home Assistant MCP bridge and does not turn
OpenCode into a conversation agent. It works independently of local MCP enablement
and the conversation interface.
The private V2 MCP sidecar is unchanged and never advertised to Home Assistant.

Automatic app discovery ships in **Home Assistant 2026.10** ([Core PR #180378](https://github.com/home-assistant/core/pull/180378)) and is absent from 2026.9.1. Once connected, this app's API can appear as **Home Assistant Read-Only** under **Individual MCP APIs** on HA's **Settings → System → AI** page. This is not the Assist endpoint used by the native bridge by default. Existing OpenCode functionality is unchanged on older versions.

### Setup

1. Enable **Expose read-only MCP to Home Assistant** (`ha_mcp_server_enabled`) and restart the app. The option is off by default. No Network port mapping is needed.
2. On a supporting Core version, confirm the discovered **Model Context Protocol** integration in **Settings > Devices & Services**. This is the MCP client integration, not **Model Context Protocol Server**.
3. Select the resulting LLM API in your compatible conversation agent. Discovery does not automatically enable tools in every agent.

**HTTP and HTTPS Home Assistant browser access both work.** New and previously
unprovisioned installations use trusted-host access: no OAuth client registration,
credential copying, callback configuration, or visit to a setup page is required.
Publication begins automatically after service readiness, even if the installed
Core does not yet support discovery. A supporting Core version is still needed
to show the discovery confirmation.

With [Supervisor 2026.11.0](https://github.com/home-assistant/supervisor/pull/7426)
or newer, restarting the add-on while Core is running reannounces the ready
endpoint, even if its URL has not changed. If the integration is unconfigured,
look for the confirmation again in **Devices & services**. If it is already
configured, Core keeps the existing entry; no second confirmation is needed.

No MCP badge or link is added to the app UI. The optional administrator status
page remains at `/ha-mcp/` beneath the app's authenticated Ingress base URL; it is
not part of onboarding. On older MCP-capable Core versions, the endpoint shown
there can be used for manual client setup, but that does not test discovery.

Stable and beta have independent state and discovered APIs. Discovery-owned
API IDs are `mcp-<full-app-slug>`, remaining stable across reinstallations with the
same slug. An existing manually configured entry with the same URL is not
automatically converted to discovery ownership.

### Access and Lifecycle

The fixed catalogue contains `get_states`, `search_entities`, `get_entity_details`,
`get_home_context`, `get_areas`, `get_devices`, `get_calendars`, and
`get_calendar_events`. Listing and execution both enforce this allowlist. Calendar
ranges, request/result sizes, session counts, and execution time are bounded.
There is no shell, file editing, service control, update, log, template, screenshot,
or native-MCP forwarding tool. These reads are **installation-wide**, not limited
by Assist's exposed-entity settings, and can reveal occupancy or other private data.

The MCP listener uses **unencrypted internal HTTP** on port 8766. Trusted-host
mode accepts only the actual socket peer matching the host gateway reported by
Supervisor. Ordinary sibling containers and forged forwarding headers are
rejected, but **other host-networked apps and host processes can also read the
exposed data without credentials**. This is a network trust boundary, not unique
Core identity or per-user authorization. Enable it only on a trusted installation.
Do not publish or reverse-proxy this port. Port 8767 is loopback-only admin IPC.
The backend retains its privileged Supervisor token; the allowlist is not an OS
sandbox. HTTP browser traffic is unencrypted too; HTTPS remains preferable where
available, but is not required.

Disable the option and restart to close the listener and withdraw discovery;
failed Supervisor withdrawal is retried. Normal restarts preserve registration
and the chosen access mode. Removing only the HA integration does not close the
trusted-host listener; disable the app option to remove network access.
Supervisor publication means only that the announcement was accepted, not that
the user connected it. Uninstall cleanup depends on Supervisor reaching Core;
after an outage, remove any stale integration manually if necessary.

### Existing OAuth Installations

An already provisioned OAuth client from beta 3.0.0b11 is detected at startup and
**remains in OAuth mode**, including after disabling/re-enabling the option. It is
not silently converted to credential-free access. New/unprovisioned installations
use trusted-host mode automatically; malformed stored state fails closed.

Existing OAuth users retain client-secret authentication, 15-minute access tokens,
rotating 30-day refresh grants, and administrator consent. The retained setup page
at `/ha-mcp/` beneath the app's authenticated Ingress base URL allows credential
replacement. HTTP or HTTPS Ingress is
accepted with exact-origin CSRF checks; direct callbacks must use the exact HA
`/auth/external/callback` URL, or HTTPS My Home Assistant. Changing the external
origin/path requires reprovisioning and updating HA application credentials.
Reprovisioning revokes old grants; removing an approving user does not itself
revoke an issued grant. HTTP does not encrypt consent or OAuth codes.

## Zigbee2MQTT URL

The add-on discovers a running Zigbee2MQTT add-on automatically, so **Zigbee2MQTT URL** is only needed as a manual override. Set it to the same address and port you open the Zigbee2MQTT UI on, including the scheme — for example `http://192.168.1.20:8080`. Host/IP-only values are accepted and treated as `http://`.

## LAN Server Mode (Beta)

Enable `enable_server` to serve an authenticated frontend on `4096`. It attaches
to the existing managed backend on loopback `4100`; it does not start a second
OpenCode instance. This is shared administrator access with the same sessions and
permissions as Ingress, not separate users or a read-only account.

| Option | Required setting |
| --- | --- |
| `lan_password` | A separate 16–256 character password, entered privately in app options |
| `lan_trusted_proxies` | Exact proxy IPs for proxy mode; leave empty for direct desktop access alone |
| `server_public_url` | HTTPS origin in proxy mode; HTTP or HTTPS origin with the HA IP and mapped port in direct mode |
| `cors_origins` | Additional exact HTTPS browser origins, if needed; no wildcard |
| `server_desktop_app` | Optional: allow the OpenCode desktop app (see below) |

For proxy-free access, use [direct desktop HTTP](#direct-desktop-http-no-proxy) or [direct desktop HTTPS](#direct-desktop-https-no-proxy). In proxy mode, map `4096/tcp` for your reverse proxy. The proxy must terminate HTTPS, preserve
the public `Host`, overwrite `X-Forwarded-Proto` with `https`, and overwrite
`X-Forwarded-For` with the single connecting client's IP. It must not append an
untrusted incoming forwarding chain. If it sends `X-Forwarded-Host`, that must
match the public host too. Allow WebSocket upgrades and unbuffered SSE responses.
Restrict the mapped port to the proxy; forwarding headers alone do not authenticate
an untrusted socket peer. In proxy mode direct access to the mapped port is refused.

Use HTTP Basic authentication with username `opencode` and your **LAN password**
in compatible remote V2 clients. Keep the password in the client's private
credential settings, not a URL or command argument. The app's internal backend
credential is never distributed. Browser preflight does not authorize API calls;
every actual API request still needs authentication.

The official OpenCode desktop app runs its interface at the origin `oc://renderer`
and sends a CORS preflight before every API call. `cors_origins` accepts HTTPS
origins only, so enable `server_desktop_app` to allow exactly that origin on the
API frontend, then add `server_public_url` as a server in the app. The option
only affects CORS: each actual request still needs the LAN password or a paired
device token, other origins remain refused, and it has no effect on the
OpenChamber frontend.

Compatible V2 clients use `/api/info` for server health. A client requesting
`/global/health` needs its exact build/protocol checked: allowing that path alone
would return the backend's HTML fallback, not a V2 health response.

Save options and **restart the app** to activate or rotate LAN credentials. Invalid
LAN settings stop startup before migrations or app services run. The **Log**
tab lists all invalid LAN fields together. Correct them in **Configuration**,
save, and start the app again. If
upgrading with an old enabled LAN option, configure these required settings or
disable LAN before starting. Leaving both LAN options disabled requires no LAN
configuration.

### Persistent LAN sessions (opt-in)

By default, restarting the app revokes LAN browser/native sessions, paired
clients, passkeys and API device tokens. Set `persist_lan_sessions: true` to
preserve them across restarts and updates. Persistent LAN auth state is stored in
`/data/.config/opencode-lan-auth`; browser passkeys stay in OpenChamber's
`/data/.config/openchamber/ui-passkeys.json` and remain valid while the persisted
JWT secret is unchanged.

> **Security warning:** anyone who obtains a valid session cookie, paired-client
> token, passkey or API device token keeps full administrator access until it
> expires, `lan_password` changes, or the option is disabled. Persistent state
> survives app restarts and is included in app backups; do not enable this on
> shared or untrusted networks. Disable the option or rotate `lan_password` after
> losing a device or suspecting credential exposure.

When enabled:

- OpenChamber browser/trusted-device sessions (12 hours normally, 7 days when
  trusted), paired native clients and passkeys remain valid across restarts.
  Normal session TTLs still apply.
- API device tokens remain valid up to their 30-day TTL and can still be revoked
  individually with `DELETE /api/lan/devices/<id>`.
- Changing `lan_password`, disabling `persist_lan_sessions`, or disabling the
  corresponding LAN frontend clears its stored credentials before startup.
  Turning the option off removes the persistent auth directory. Pairing codes
  remain single-use and expire after five minutes.
- Requires `enable_server` or `enable_openchamber_lan`. Home Assistant Ingress
  authentication is separate.

### Direct desktop HTTP (no proxy)

Map `4096/tcp` to host port `4096` in **Network**. For HA at `192.168.5.33`
with subnet mask `255.255.255.0`, use:

```yaml
enable_server: true
server_desktop_app: true
server_direct_subnet: "192.168.5.0/24"
server_public_url: "http://192.168.5.33:4096"
lan_trusted_proxies: []
```

Set a unique 16–256 character `lan_password`, save, and restart. Add the HTTP URL
in OpenCode Desktop with username `opencode` and that password. No certificate
files are read. HTTP sends credentials and session traffic unencrypted. Use the
actual subnet and a LAN-only port mapping, with no router port-forward.

### Direct desktop HTTPS (no proxy)

The add-on serves TLS on port 4096 and checks the actual TCP peer against
`server_direct_subnet`. No public domain, proxy or router port-forward is needed.

1. Issue a desktop-trusted certificate with the HA IPv4 address in its IP Subject
   Alternative Name. With [mkcert](https://github.com/FiloSottile/mkcert) on the
   desktop, run `mkcert -install`, then
   `mkcert -cert-file server.pem -key-file server-key.pem 192.168.5.33`.
2. Copy only those two files privately to `opencode_beta/lan-tls/` in the HA
   configuration directory. Restrict access to the server key. Keep the CA key on
   the desktop.
3. Map `4096/tcp` in the add-on's Network settings. For host port `4096`, HA IP
   `192.168.5.33`, and an actual `/24` LAN, use:

   ```yaml
   enable_server: true
   server_desktop_app: true
   server_direct_subnet: "192.168.5.0/24"
   server_public_url: "https://192.168.5.33:4096"
   lan_trusted_proxies: []
   ```

4. Enter a fresh 16–256 character LAN password privately, save and restart.
   Add the HTTPS URL in Desktop; use `opencode` and the LAN password. For a
   different host port change the URL. Restart after replacing certificate files.

Use a source-preserving LAN route. Direct mode refuses forwarding headers.
Leave `server_direct_subnet` empty to switch back to proxy mode. OpenChamber LAN
still requires its own HTTPS reverse proxy.

## OpenChamber LAN Web UI (Beta)

### Multiple reverse-proxy addresses

To use both a Tailscale hostname and a custom domain for the same web UI,
keep the primary URL and add an optional list (not a comma-separated string):

```yaml
openchamber_public_url: "https://ha.example.ts.net:4097"
openchamber_public_url_aliases:
  - "https://oc.example.com"
```

Each URL must be an exact HTTPS origin without a path. You can add up to seven
unique aliases per frontend. The API has its own `server_public_url_aliases`;
leave it empty if using direct-subnet API access. Adding a UI alias does not
enable the API. Neither list grants CORS access between sites.

Route each hostname to the relevant listener using the reverse-proxy settings
below. Each proxy must preserve the public `Host` (including non-default port),
overwrite the forwarded protocol and client IP, and appear in `lan_trusted_proxies`.
If it sends `X-Forwarded-Host`, it must identify the same destination. Cloudflare
Access protects only the route on which it is configured. The add-on's LAN
authentication is still required on both routes. Sign in separately at each
hostname; register browser passkeys per hostname and redeem API pairing links
at the address where they were issued.

Set `interface_mode: openchamber`, enable `enable_openchamber_lan`, and configure
`openchamber_public_url` plus the shared LAN password/proxy settings above. Point
your HTTPS proxy at mapped `4097/tcp`. Sign in using OpenChamber's native password
screen; enabling this mode also requires that login through HA Ingress.

To use the OpenChamber desktop or mobile app instead of a browser, also enable
`openchamber_lan_native_apps`, then add the server in the app using
`openchamber_public_url`. The app signs in from outside the page, so the strict
same-origin rule would otherwise refuse it. This option additionally accepts
requests without an `Origin` header, as used by the desktop login process,
and OpenChamber's packaged app origins `openchamber-ui://app`,
`capacitor://localhost` and `https://localhost`, and passes through the CORS
headers OpenChamber returns for them. Other origins remain refused, and the
native password or paired-client token is still required. It has no effect on
the API frontend. The desktop app's "Home network only" pairing stays
unavailable because OpenChamber listens on loopback inside the app.

By default, native UI sessions, passkeys and paired-client tokens are scoped to
one app activation. Every app restart, including a password change, invalidates
them and closes existing streams; sign in or pair again. Enable
`persist_lan_sessions` to preserve them across restarts, subject to the security
warning above. Conversation history, UI settings and provider credentials remain
persistent. The editor LSP bridge and HA inbound-MCP Ingress routes are not
exposed on the LAN frontends.

## OpenChamber Relay Hosting

Set `interface_mode: openchamber` and enable `openchamber_relay_host` to let the
managed instance automatically reconnect to its configured relay when an active
relay-paired client or pending pairing needs it. The default endpoint is the
third-party service `wss://relay.openchamber.dev/ws`. With LAN web UI disabled,
relay identity and pairing records persist in `/data/.config/openchamber`, so
paired devices can reconnect after app restarts and updates without pairing again.

**LAN web UI limitation:** when `enable_openchamber_lan` is enabled, client
authentication remains scoped to one app activation by default. Clients must pair
again after a restart, even with relay hosting enabled, unless
`persist_lan_sessions` is enabled. This option does not change LAN cookie,
password-rotation or paired-token expiration behavior.

The option defaults to `false`, disabling passive hosting; explicitly creating a
relay pairing can still start hosting through OpenChamber's existing behavior.
There is one managed OpenChamber server. The LAN service proxies to it rather than
running a second relay host; the upstream `relay-host.lock` protects its identity
from competing local hosts. Environment scrubbing and the non-dumpable preload
remain in place, but do not restrict outbound network destinations.

## OpenChamber Custom Speech Servers

With `interface_mode: openchamber`, enable `openchamber_allow_remote_speech` and
**restart the app** to use a trusted custom OpenAI-compatible server for
text-to-speech (TTS), speech-to-text (STT), or both. The option defaults to `false`;
leaving it disabled preserves upstream's local-host restriction.

Then enter the server URL, model, voice and any required speech API key in
OpenChamber's voice settings. For a speech gateway in another Home Assistant app,
use its internal DNS name and container port, for example
`http://<gateway-app-dns-name>:8555/v1/`. Requests originate from OpenChamber's
container, not your browser. This does not require enabling the LAN web UI,
publishing a new port, a startup-hook proxy, or forwarding general `env_vars`.

**Trust and privacy:** this permits arbitrary HTTP(S) speech destinations, not
only Home Assistant apps or your LAN. Those servers receive the text/recordings
you submit and any speech credentials configured for them. HTTP does not encrypt
that traffic. The option does not restrict speech to a private/TEE model provider.
URL-embedded credentials and non-HTTP(S) schemes remain rejected, and upstream
enterprise restrictions still apply. Managed service bindings, authentication,
environment isolation and backend credentials are unchanged. General
OpenChamber environment-variable passthrough is intentionally unsupported.

Microphone capture still requires browser/device permissions and a secure UI
context (normally HTTPS); this option does not bypass those requirements. The
upstream speech path has been exercised with a synthetic server; actual
Wyoming/Piper/Whisper playback and recording remain to be qualified.

## PPQ Private TEE Models (Beta)

Enable **PPQ private TEE models** and set the PPQ key privately in the app options.
The app starts its private-only proxy on internal loopback port `8787` and discovers
native `ppq-private` models from PPQ's public live catalog. Select one explicitly; enabling the option does not
switch existing sessions or override an explicit default model. The upstream PPQ
key stays with the proxy, not the V2 backend. Missing keys leave this provider
inactive with a warning; selecting a PPQ default without its prerequisites stops
activation with an actionable error.

With the key configured in the app options, use `/models`, not `/connect`: the
upstream key belongs to the private proxy. Beta 3.2.4b1 fixes the misleading
`Missing key ... cost ... cache` error in the model-list/API-key dialog. Existing
catalog caches are upgraded in memory; no manual deletion or key re-entry is needed.

Published input, output and cache token prices are retained. Missing cache rates
use ordinary input pricing as an estimate, not a free discount; models without
overall pricing remain unknown rather than advertised as free. Actual PPQ billing
is authoritative. Every registered model is validated against the pinned native
OpenCode schema before being exposed to the UI.

Search `/models` for **PPQ** and select a currently listed private model. IDs keep
the form `ppq-private/private/<model-id>`; the app does not maintain a fixed list
or silently replace retired models in existing sessions or explicit defaults.
An unavailable explicit default remains labeled **Unavailable** so OpenCode
cannot silently fall back to a non-private provider; choose a current model.

The proxy refreshes the catalog every ten minutes on demand; OpenCode checks it
every minute. Temporary catalog outages use a validated on-disk cache for at most
24 hours, with a warning. Without a usable catalog, models remain unavailable and
discovery retries automatically. The local `/v1/models` endpoint and inference
validation use the same catalog. Successful empty catalogs remove retired models.

Only `private/*` chat models marked end-to-end encrypted by PPQ are eligible.
Matching public Tinfoil metadata supplies tool/image capabilities where PPQ omits
them; otherwise defaults are conservative (text only, no advertised tools).
Catalog requests contain no credentials or prompts. Inference uses the pinned
Tinfoil SDK's attested encrypted transport, never PPQ's ordinary inference API.

Controlled V2 tests verify routing to the local proxy endpoint. Startup does not
certify proxy readiness, upstream availability, encryption or private inference;
those require real PPQ acceptance before stable promotion.

## Zigbee diagnostics in V2

Use the full-profile `zigporter_run` MCP tool for commands such as `check` and
`inspect "Device Name" --json`. It supplies credentials inside the sidecar;
the agent shell does not inherit Home Assistant credentials. The packaged CLI
uses explicit service environment settings, skips interactive first-run setup,
and ignores project/global `.env` files. No credential file needs to be created.

`check` is migration preflight: missing Zigbee2MQTT configuration on a ZHA-only
installation is an incomplete migration prerequisite, not evidence that HA/ZHA
is broken. Z2M reachability checks do not prove authentication and never receive
the Supervisor token. The MCP tool retains its execution deadline and cancellation.

## Issue recovery and beta safety changes

These changes are under development; do not interpret source tests as installed
Supervisor, account-backed provider or physical mobile-client qualification.
Back up the app and HA configuration before testing a candidate image. Updating
beta does not repair a separately installed stable app or transfer its history.

### Startup diagnostics and preserved migration work

Terminal preparation now names a failing path and its expected/observed identity.
It can reconcile only the narrowly checked root-owned configuration/state layout
reported in #197; it never recursively changes arbitrary files. Unknown layouts
remain blocked with diagnostics. Existing preferences are preserved.

For a backend-independent metadata inspection from the app's own root shell:

```sh
python3 /usr/local/bin/opencode-v2-migrate.py diagnose
```

This does not prepare state, open SQLite, acquire a migration lock, create paths
or change journals. It reports bounded path/type/ownership metadata without file
contents or symlink targets. Its success means the diagnostic ran, not that the
backend is healthy. The separate Terminal & SSH app does not mount this app's
private `/data` directory.

For `unexpected_migration_work` (#202), keep the named artifact and backups;
its origin is not yet established. Do not delete it, clear the work directory or
relax the name check. For `unsafe_path_type` (#207), share the new bounded path
and type diagnostic, not database contents. Neither error has a universal safe
repair. Do not downgrade against upgraded data; rollback requires restoring a
compatible pre-upgrade backup.

For #207 after `uv python install`, the managed server now places Python
installations and executable links under `/data/v2/uv/`. This prevents new
links in the active generation but does not move existing files. If startup
is already blocked, back up the app and stop it before offline recovery.
Have an administrator verify the generation named by `/data/v2/current` and
quarantine only confirmed uv artifacts outside `generations/` and `work/`:
the `bin/python3.x` link itself (not its target) and, if implicated, the
`data/uv/python/` installation tree, which can contain more links. Preserve
the original paths for rollback. Restart and verify sessions and credentials.
If ownership or origin is unclear, share the bounded diagnostic before moving anything.

The #195 compaction migration fix is already included. Retry the same app with
preserved source history; do not delete compaction messages or summaries.

These failures share a startup pipeline, but require different evidence:

| Error | Meaning | Next step |
| --- | --- | --- |
| `session_projection_mismatch` with `project_id` or `path` (#211/#217) | Converted conversation placement differs from the preserved source. | The current beta restores source placement before exact validation. Retest against the affected history after a supported upgrade of that same app. |
| `message_projection_mismatch` involving compaction (#195) | Compaction event shape differs from the validator's expectation. | The included fix preserves compaction summaries and retained context; deletion is not required. Other message mismatches need their own diagnosis. |
| `message_projection_mismatch` after V1 conversion (#228, #230) | The validator checks the **converted V2 timeline**. Rows can be split, collapsed, omitted or generated. One known `data.text` mismatch was stale wording for a generated system notice about V1 `todowrite`; #228 concerned provider metadata and part ordering. | Keep the V1 history intact. For a persistent mismatch, share the field path, `session_hash`, zero-based `message_seq` and, if present, `projected_type` and `message_hash`. The sequence is **not** a V1 row number. No message text, tool arguments, raw IDs or database upload are needed. |
| `unexpected_migration_work` (#202) | An unrecognized object exists in the private migration work directory. | Share the startup line containing entry, bounded path, type, ownership and mode. Leave the object intact. |
| `unsafe_path_type` (#207) | A required file/directory has a different filesystem type. | Share the failing path and expected/actual type from the startup log. Do not treat this as a permissions-only error. |

A fresh beta installation beside stable does **not** test the failing stable
history. If the affected installation is stable, wait for a stable promotion or
an explicitly supported backup-based test procedure; do not manually copy its
private databases into beta. A later migration error may become visible only
after an earlier blocker is resolved.

### Safe-write transactions

`write_config_safe` now requires a reviewed source revision for actual writes:

1. Read the complete file and prepare the complete proposed content.
2. Call with `dry_run: true` and record **Source Revision**.
3. Show the complete draft and obtain approval.
4. Call with the identical content and `expected_revision` from that dry run.
   A reviewed new file uses `missing`.

A conflict requires a new read, preflight and approval, not an automatic revision
refresh. Local checks happen before saving; authoritative full HA validation
still checks live configuration **after** atomic replacement. A dry-run pass is
not full HA validation of staged content, and a save does not reload HA.

For a small change to an existing direct-managed YAML file, beta also provides
`patch_config_safe` in the `configuration` and `full` tool profiles:

1. Read the affected content and surrounding context. Supply `file_path` and
   `edits: [{old_text: "...", new_text: "..."}]`. Each old text must match exactly
   once in the original file; edits cannot overlap.
2. Preview (the default `dry_run: true`). Review the exact replacements alongside
   the returned line positions, byte counts, **Source Revision** and
   **Candidate SHA-256**. The preview does not render a diff.
3. After approval, apply the same edits with `dry_run: false`,
   `expected_revision` and `expected_candidate` from that preview.

The tool permits up to 20 edits with at most 16 KiB of combined old/new UTF-8
text per edit, in an existing `.yaml`/`.yml` file. The complete candidate must
pass the existing 1 MiB YAML preflight and parser complexity limits. It preserves
unrelated bytes, comments and formatting; secrets and hidden/internal paths are
refused. It uses the same content-loss checks, atomic writer, backup and recovery
pipeline as `write_config_safe`. Full HA validation still happens after writing,
and reload/activation is a separate approved step. Supported editor APIs remain
the route for editor-managed automations, scripts and scenes.

The writer retains unique 0600 recovery copies and journals in
`/homeassistant/.opencode-safe-write-backups/`. These may contain sensitive
configuration: do not paste, commit or expose them. They are not the old reusable
`<file>.bak` recovery point. Cooperating writers share a filesystem lock across
validation and recovery. External editors are not covered by an atomic CAS;
observable conflicts are rejected, including external edits during validation.
The writer checks the existing inventory before each write. At 256 entries
it refuses another transaction. A write starting at 255 can add both a journal
and a backup, leaving 257. The 256 MiB limit also reserves space for the next
backup and 16 KiB for its journal. A successful preview does not check capacity.

Read transaction outcomes explicitly: `saved`, `restored`, `conflict`, `busy`,
`rejected` or `recovery_required`. Only `restored` means the original state was
restored and verified. An interrupted or uncertain transaction retains
`.opencode-safe-write.lock`; restarting does not clear that safety stop. Stop
automated writes, preserve the journal/recovery copy and inspect the affected
file before an approved manual repair. Never delete the lock merely to retry.

#### Archive completed safe writes

If `backup_or_journal_failed` coincides with a full inventory, an administrator
can make space without discarding history. That error alone does not prove the
inventory is full.

1. Back up the Home Assistant configuration, including the hidden recovery
   directory. Stop both OpenCode apps if installed and pause other writers.
   Use trusted local administrator access to the shared configuration directory
   (`/homeassistant` inside the app, often `/config` in other tools).
2. Stop if `.opencode-safe-write.lock` exists. Inspect the recovery directory
   locally. Expect a private `0700` directory and regular `0600` files owned by
   the writer, with no links. Each `<id>.json` should be a `ha-safe-write/v1`
   journal with status `saved` or `restored`. If anything is pending, unknown,
   unmatched or inconsistent, preserve it and investigate before proceeding.
3. Keep the most recent recovery point for each file. Select older completed
   transactions. Match each journal's `backup` to the same ID's `.bak` file
   and verify its SHA-256 equals `before`. A creation with `before: "missing"`
   and `backup: null` has only a journal.
4. Archive selected transactions together in a private location outside the
   configuration tree. Preserve names and permissions, verify the copies, then
   remove only the verified originals with approval. Leave the recovery directory
   itself in place. Leave room for two new entries and the next backup.
5. Restart, preview again and review the new revisions before approving a write.
   Check the returned status and validation. If refused again, inspect the cause
   rather than clearing more history automatically.

### Beta diagnostics

From **3.6.0b2**, run these commands in the app's root terminal. Each prints
one JSON report with UTC time, the channel and version recorded at startup,
and the managed server's status and verified version when reachable.

- `opencode diagnostics backup` reports the apparent size of `/data` before
  exclusions and compression, and space available on that filesystem, in bytes.
  This is **not** the backup archive size or free space at the backup destination.
  The scan reads metadata only, skips symlink targets and other filesystems,
  and stops after 15 seconds. `null` means unknown. For `finishing_file` errors,
  include the Supervisor version, default destination type (local or network)
  and approximate size of a comparable successful backup. Report the first
  startup error after a restore separately from any subsequent 8099 errors.
- `opencode diagnostics quota` asks the running server for its usage limits.
  It reports whether OpenCode returned data, whether Go information is present
  and how many budgets were returned. `not_reported` means the server returned
  no data; `unavailable` means the check failed. OpenCode 2.5.1 doesn't expose
  a daily free-message meter here. Missing Go data or zero budgets says nothing
  about remaining free messages. Compare UTC against the host and test the
  same explicit model, runtime version, sign-in method, workspace and network
  at about the same time. Share only the report, model and outcome, not raw
  API responses, credentials or account details.

**Blocked `supervisor/api` WebSocket messages.** In HAB 1.12.1, a single
`capability probe` can make five such requests through Supervisor's Core
proxy: one for Supervisor information and four for ESPHome variants. Ordinary
HAB app lookups can also use this restricted command. Match timestamps to
the triggering command. Use `get_supervisor_health`, `supervisor_app_inspect`
or `get_backup_posture` for the corresponding checks. App ingress and ESPHome
use the separate configured Home Assistant access token. A blocked request
doesn't justify broadening access or retrying a write.

**OpenChamber `POST /api/rpc/openchamber/prove` returns 400.** OpenChamber
checks for its optional bridge on an externally managed OpenCode server.
`rpc.unavailable` with no `openchamber` plugin listed is expected with the
default add-on plugins. The bridge is separate from Home Assistant MCP and
client pairing. A 400 alone doesn't identify the cause. If a feature fails,
record the time, action and error type without sharing request bodies.

### Read-only HAB and Supervisor app operations

The full profile offers `hab_run_read_only` separately from `hab_run`. Its
reviewed commands are `dashboard list`, `dashboard get <url_path>`,
`helper list [type]` and `helper types`. List flags are limited to `--brief`,
`--count` and `--limit 1..5000`. Pass literal `args`; unreviewed commands, aliases,
global overrides, exports and writes are denied before execution. A command's
`--plan` flag or annotation does not make it read-only. Credential-like JSON
fields are redacted; results can still contain private home configuration.
Permission this tool independently in custom agents. Compact/configuration
profiles and the managed read-only agent are not broadened by this addition.

Supervisor inspection and previews are available in all profiles and to the
managed read-only agent. Application remains full-profile only:

| Tool | Behavior |
| --- | --- |
| `supervisor_app_inspect` | Returns display name (slug fallback), state, opaque revision, `declared_network` and redacted options. `option_states` distinguishes visible, withheld and unset fields. |
| `supervisor_app_preview` | Validates a revision-bound object merge and returns a field-level before/after `diff` inside the bound `review`. Lifecycle previews describe current and expected state. Creates an expiring in-memory plan, without saving options or changing lifecycle. |
| `supervisor_app_apply` | Requires an apply-capable agent, full profile, native permission approval, and the exact preview ID and review object. Rechecks the source and verifies readback. |

For an **address already in use** error, inspect each suspected app and compare
`declared_network.mappings` by `host_port` and `protocol`, not `container_port`.
A null host port is unpublished. Null `mappings` means unavailable; an empty
list with `complete: true` means no declared mappings. `complete: false` also
flags malformed entries or the 64-entry limit. `host_network: true` means the
app can listen directly on the host. A declaration does not prove a listener
is running. Dynamic bindings such as Tailscale services may only be visible
in that app's own configuration. Check the app logs before assigning a cause.

Only `log_level` strings whose Supervisor select schema contains exclusively
standard log levels are visible. Free-form strings (including `ignore_pattern`),
other enumerations, arrays and credential fields stay withheld. A withheld change
is marked in the diff without exposing either value; an unset field is distinct
from a withheld one. Inspection state lists are capped at 256 fields and report
truncation; proposals exceeding 256 changed fields are rejected for smaller review.
Omitted nested fields remain intact. Credential edits, array replacement and
deletions require the app's Configuration tab. Lifecycle previews support
`start`, `stop` and `restart`; current-app changes are blocked.

To apply a read-only agent's proposal, switch to an apply-capable agent (normally
Build) in the full profile, review the same proposal and approve application.
A preview grants no permission. Previews are single-use, expire after five
minutes, and disappear on app/MCP-server restart. A profile change requiring
restart therefore needs fresh inspection and preview. Saving options does not
restart the target app.

`get_agent_capabilities` labels `mcp` as the configured server catalogue, rather
than claiming that every listed tool is available to the caller. The bundled
OpenCode plugin adds `mcp.current_agent` from a fresh matching model-context
snapshot: agent ID, observed time and separate bundled/native tool lists.
Direct MCP clients or calls without matching context report `unknown`.
The snapshot describes tools offered to that agent, not guaranteed execution,
per-call authorization or evidence of a permission-popup click.

Supervisor has no atomic conditional-save contract. The tool rechecks state and
validates before mutation, then verifies readback. An uncertain result is not
automatically retried or rolled back. Use `get_support_logs` for bounded app logs.

### LAN pairing and revocation

The API LAN frontend keeps the existing HTTPS/trusted-proxy contract. An
administrator authenticated with the separate LAN password can request
`POST /api/pair`; the returned code expires in five minutes and is single-use.
Native clients redeem `GET /auth/connect/<code>` to obtain a private token, then
use Basic authentication with username `opencode` and that token as the password.
Without `Accept: text/html`, redemption returns JSON `{"token":"..."}`.
With `Accept: text/html`, it returns a 303 redirect to `/api/info` and sets the
`opencode_session` cookie (Secure, HttpOnly, SameSite=Lax). That cookie is also
accepted on subsequent requests; cookie-authenticated mutations require the
same-origin checks described above. Bearer tokens, `X-Opencode-Token`, query-string
tokens and a cookie named `session` are not supported. Authentication terminates
at the LAN proxy; cookies and device tokens never reach the private backend.

Each device token expires after 30 days and is separately revocable. With the
administrator LAN credentials, `GET /api/lan/devices` lists opaque device IDs and
timestamps; `DELETE /api/lan/devices/<id>` revokes one and closes its proxy sockets.
These are HTTP administration endpoints, not UI-only operations.
`/api/credential` manages provider credentials, not paired devices.
Device tokens cannot issue pairings or manage the device inventory. By default,
app restart or LAN password rotation revokes every device; with
`persist_lan_sessions` enabled, restarts preserve them until expiry, password
rotation or disabling the option. History/provider credentials remain untouched.
Store codes/tokens privately, never in logs, Git, URLs containing passwords or
shared screenshots. All devices still share administrator-level OpenCode
sessions/tools; this is not multi-user isolation or a tool sandbox.

OpenChamber pairing is a separate mechanism. No built-in tunnel is added. Actual
native-app acceptance remains unverified.

### ChatGPT sign-in investigation

The patched OpenChamber OAuth flow waits for integration/plugin activation on
the same scoped client before starting authorization, mitigating the confirmed
upstream cold-directory race. It does not retry an authorization attempt or
replace upstream credential storage/refresh.

The newer **Sign in with ChatGPT** token-sharing method and the legacy Codex
methods are distinct upstream authentication/routing paths. A successful sign-in
does not prove a displayed model is available for that account. #208's remaining
model-rejection report still requires account-backed evidence; do not edit the
credential database, buy API credits as an assumed fix, or delete caches blindly.

## Custom Providers and Configuration (Beta)

The **Custom OpenCode configuration** option accepts a JSON object, not JSONC.
Supported native root fields are `$schema`, `model`, `default_agent`,
`providers`, boolean `formatter`, `compaction`, `media`, `tool_output` and `websearch`.
Nested settings are checked against the pinned native V2 schema. Unsupported
fields and invalid values stop V2 activation for that boot, preserving the saved
options for correction. Direct permissions, agents, snapshots, LSP, runtime
selection and integration policy overrides are unsupported here. Native `plugins`
entries are accepted only when **Enable third-party plugins** is on; otherwise
they are ignored without changing the saved options. See [Third-party plugins](#third-party-plugins-beta).

Supported legacy `provider` entries are converted in memory at startup, without
rewriting saved options: `npm: "@ai-sdk/openai-compatible"` uses the built-in V2
compatible runtime, `options` becomes `settings` (with `headers` and `body`
separated), and `api` becomes `settings.baseURL`. Model `id`, `tool_call`,
`modalities`, token limits, cache pricing and variant maps are retained in their
V2 forms. Built-in provider overlays may omit `npm`. Other legacy packages or
unsupported model fields require explicit native conversion; no arbitrary npm
provider code is loaded. Keep each entry entirely legacy or native, and do not define the
same provider in both maps. The converted result must pass all native schema,
credential and managed-policy checks.

For example, configure `CUSTOM_API_KEY` privately in **Environment variables**,
then paste this JSON into **Custom OpenCode configuration**, replacing the example
endpoint and model ID with your provider's values:

```json
{
  "model": "custom/chat",
  "providers": {
    "custom": {
      "name": "Custom provider",
      "package": "@opencode/ai/providers/openai-compatible",
      "env": ["CUSTOM_API_KEY"],
      "settings": {
        "baseURL": "https://provider.example/v1",
        "apiKey": "{env:CUSTOM_API_KEY}"
      },
      "models": {
        "chat": { "modelID": "your-model-id", "name": "Custom chat" }
      }
    }
  }
}
```

Only documented built-in provider packages are accepted; external packages and
`{file:...}` substitutions are rejected. An explicit `{env:...}` reference must
resolve to a configured, nonempty supported key. Provider `env` declarations
without keys produce a warning so native account sign-in remains possible.

#### Remote Ollama inference

To run inference on another machine while keeping the add-on's Home Assistant
tools, use a distinct custom provider ID rather than selecting the built-in
local model. In **Custom OpenCode configuration**, use plain URLs (no Markdown
links). For a trusted LAN endpoint that does not require authentication:

```json
{
  "model": "lan-ollama/qwen",
  "providers": {
    "lan-ollama": {
      "name": "LAN Ollama",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": { "baseURL": "http://ollama.example.test:11434/v1", "apiKey": "ollama" },
      "models": { "qwen": { "modelID": "qwen2.5:7b", "name": "Qwen LAN" } }
    }
  }
}
```

Replace the host and model tag with values reachable from the **app**. The
`ollama` string is a placeholder, not a credential. For authenticated servers
use HTTPS and the environment-variable example above. Save and restart, then
select **Qwen LAN** in `/models` in a new session. Check the remote server
received `/v1/chat/completions`. A local `llama-server` startup error is a reason
to check the selected provider and model, not to install a binary on Home Assistant.
This moves inference only; the add-on still runs its own managed OpenCode backend.

Backend environment forwarding currently supports uppercase, non-reserved
`*_API_KEY` variables only. HA, Supervisor, PPQ and managed-policy names are
reserved. Other variables retain separate shell/service handling and generate
a warning; cloud credential chains and general environment parity remain under
development. Ordinary provider keys are not isolated from backend subprocesses.
Do not paste keys into chat. Native `/connect` account setup remains available.

### Third-party plugins (Beta)

**Enable third-party plugins** (`custom_plugins_enabled`) is **off by default**.
This is a thin opt-in to [upstream OpenCode V2 plugin loading](https://opencode.ai/docs/plugins),
not an add-on plugin manager or a promise of compatibility with any particular
plugin, including Magic Context. The add-on does not curate packages, install
plugins itself, or implement an updater.

Enable the option, add native V2 `plugins` entries to **Custom OpenCode
configuration**, save and **restart the app**. Merge this into your existing
JSON rather than replacing unrelated settings:

```json
{
  "plugins": [
    "opencode-example-plugin@1.2.0",
    {
      "package": "/data/plugins/my-plugin",
      "options": { "enabled": true }
    }
  ]
}
```

The package and local path above are illustrative; choose a real V2-compatible
plugin and follow its documentation. Native string/object entries, package
specifications, options and enable/disable selectors pass through to upstream
after the bundled entries. Upstream's loader owns installation, caching,
version checks, reloads and errors. Exact versions/commit pins are recommended;
unpinned versions follow the bundled upstream runtime's behavior. Changing the
saved package specification and restarting is the durable way to select a new
version. The add-on does not update or pin it for you, and an app upgrade can
change upstream compatibility or loader behavior.

**Configuration and persistence:** saved add-on options survive restarts and
updates and regenerate `/run/opencode-v2/managed.json` at every start. Edits to
generated `/run` configuration are not durable; do not rely on an upstream CLI
installer/setup wizard changing another config file to register your plugin.
Project config/discovery restrictions remain unchanged: placing a plugin under
`/homeassistant/.opencode/plugins` does not enable it. Configure local plugins by
absolute paths under a persistent directory such as `/data/plugins/my-plugin`;
relative paths resolve from the generated configuration, not `/homeassistant`.
The backend's XDG cache root is persistent `/data/v2/cache`; upstream owns the
package-cache layout. This cache is excluded from backups and can be rebuilt. Plugin-specific configuration
and data must use persistent paths supported by that plugin. The server's HOME
and config directory are under temporary `/run`; do not assume a plugin's
default settings or memory files there will survive. No plugin-specific storage
migration or recovery is provided. Client/TUI-only plugin configuration is
separate and is not enabled by this backend option.

**Trust and support:** third-party plugins execute as **root-level code inside
the backend**, not as sandboxed AI tools. Tool permissions, sensitive-file read
restrictions and the read-only agent do not constrain direct plugin code. A
plugin can read files/credentials, access the network, retain or transmit home
data, change behavior or policy, and interfere with bundled context/MCP/LSP
plugins. Upstream selectors can also disable bundled entries. Background model
calls may add costs. Only enable code you trust; plugin-specific compatibility,
privacy, updates and behavior are your responsibility. Generic plugin loading
does not mean any particular third-party plugin has been tested by this add-on.

**Recovery:** turn **Enable third-party plugins** off in the Home Assistant app
options, save and restart. Saved `plugins` entries are ignored before their
validation/loading, even if an entry is malformed, and are not deleted. Bundled
plugin entries are generated normally. This bypasses custom loading, but cannot
undo files, data or other changes a plugin already made. Invalid JSON or unrelated
invalid configuration still needs correction. Reproduce add-on issues with this
option off before reporting them; report plugin-specific failures upstream.

### Lemonade Server (local models)

[Lemonade Server](https://github.com/lemonade-sdk/lemonade) serves an
OpenAI-compatible API. It does not need a `/connect` sign-in or an API key when
your server is unauthenticated. In **Custom OpenCode configuration**, use the
following JSON, replacing the address, model ID, and example model capabilities
and limits with your server's actual values:

```json
{
  "model": "lemonade/your-model-id",
  "providers": {
    "lemonade": {
      "name": "Lemonade Server",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": { "baseURL": "http://192.0.2.10:13305/v1" },
      "models": {
        "your-model-id": {
          "capabilities": { "tools": true, "input": ["text"], "output": ["text"] },
          "limit": { "context": 65536, "output": 8192 }
        }
      }
    }
  }
}
```

Find the exact installed model ID at Lemonade's `/v1/models`. The add-on runs
in a container, so `localhost` in `baseURL` means the add-on, **not** the PC
running Lemonade. Lemonade defaults to `localhost:13305`; make it reachable on
a trusted private network and use that host's address (with `/v1`). Do not
expose an unauthenticated server to the public internet. If you enabled
authentication, add `"apiKey": "{env:LEMONADE_API_KEY}"` under `settings` and
set `LEMONADE_API_KEY` privately in the add-on's **Environment variables**;
otherwise omit both. Do not set `tools: true` unless the selected model
supports tool calls, and use its real context/output limits rather than the
illustrative values above.

For smaller local models, consider **MCP tool profile → compact** in the add-on
options, then restart. It reduces the prompt and limits Home Assistant MCP
tools to read-only diagnostics; choose `configuration` or `full` if you need
their additional tools. Set an effective model context window of at least 64K
to avoid truncating tools and instructions (see [MCP Tool Profiles](#mcp-tool-profiles)).

### External MCP servers

Use **External MCP configuration** for additional MCP servers. This is separate
from `opencode_config` so MCP registration and tool permissions remain explicitly
configured; it does not enable third-party plugins. The
option accepts a JSON object with `servers` and optional ordered `permissions`.
External tools default to `ask`; later permission entries override that default.

Add the server in the Home Assistant app's **Configuration** page, not in the
OpenChamber server editor. For a server that needs no credentials, replace
the example URL below, save, restart the app and check `/mcps` in the terminal:

```json
{"servers":{"example":{"type":"remote","url":"https://mcp.example.test/mcp"}}}
```

The managed adapter does not support interactive OAuth for external servers.
For a bearer token use the secret-file example below.

During a 2.x upgrade, compatible legacy `mcp` and `permission` fields in the
add-on's `opencode_config` option are read automatically. Project-level files
such as `/homeassistant/opencode.json` are not imported by this MCP option.
Conversation history has its own validated migration; V1 provider credentials
are not imported. To migrate project-defined servers, copy each supported definition into
**External MCP configuration**, move credential values to the MCP secrets
directory, and replace local `sh -c` wrappers with direct executable commands.
Reconnect provider accounts separately. After activation, move any automatically
imported definitions to this dedicated option at your convenience; configuring
both locations at once is rejected.

Remote headers other than `Accept`, `Content-Type`, `Host` and `User-Agent` must
use a `secret_file` descriptor with an optional non-secret `prefix`. Local values
under `environment` must reference a single-line file under
`/data/.config/opencode/mcp-secrets`. That directory must be root-owned `0700`;
each secret must be a root-owned, singly linked `0600` regular file. Local MCP
executables must be root-owned, singly linked `0755` regular files directly under
the root-owned `0755` `/data/.config/opencode/bin` directory. Each enabled local
server runs under its own unprivileged numeric identity with only a minimal
baseline and its explicitly declared environment. Put secret-file references in
`environment` and intentionally non-secret values in `literal_environment`.
Direct shell commands, symlinks and inherited provider keys are rejected or
removed; a secured executable may itself be an interpreter script. The numeric
identity and scrubbed environment are credential boundaries, not a filesystem or
network sandbox. A local server can still read files available to its identity,
including world-readable Home Assistant files, and can access the network. Only
install trusted local MCP executables.

```json
{
  "servers": {
    "infrastructure": {
      "type": "remote",
      "url": "https://mcp.example.test/mcp",
      "headers": {
        "Authorization": {
          "secret_file": "infrastructure-token",
          "prefix": "Bearer "
        }
      }
    },
    "metrics": {
      "type": "local",
      "command": [
        "/data/.config/opencode/bin/metrics-mcp",
        "--read-only"
      ],
      "environment": {
        "METRICS_API_TOKEN": "{file:/data/.config/opencode/mcp-secrets/metrics-token}"
      },
      "literal_environment": {
        "METRICS_URL": "https://metrics.example.test"
      }
    }
  },
  "permissions": {
    "infrastructure_*": "ask",
    "infrastructure_get_*": "allow",
    "infrastructure_list_*": "allow",
    "metrics_*": "allow"
  }
}
```

Server names may contain letters, digits, underscores and hyphens. `homeassistant`
and `homeassistant_native` are reserved. Remote URLs cannot contain credentials.
HTTPS is required unless `"allow_insecure": true` explicitly accepts plaintext
HTTP on a trusted private path; compatible legacy HTTP entries receive that flag
during migration. At most 16 servers and 512 permission entries are
accepted. External servers can remain enabled when **Home Assistant MCP
integration** is disabled; external-only registration does not acquire the Home
Assistant sidecar credential. The same plugin owns these independent registrations. A
runtime error in an external definition, secret or executable is reported in the
log and skips the external registrations without removing the bundled Home
Assistant MCP servers. A Home Assistant credential failure likewise does not
remove successfully registered external servers.

### Remote ProsperoAI example (#200)

Start with inference only. Put this JSON in the app's `opencode_config` option,
replacing the documentation IP and exact model ID with your server's values:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "model": "prosperoai/qwen3.8-9b-distill-q4-k-m.gguf",
  "providers": {
    "prosperoai": {
      "name": "ProsperoAI",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://192.0.2.50:11434/v1",
        "apiKey": "{env:PROSPEROAI_API_KEY}"
      },
      "models": {
        "qwen3.8-9b-distill-q4-k-m.gguf": {
          "name": "Qwen 3.8 9B",
          "limit": { "context": 16384, "output": 2048 },
          "capabilities": { "tools": true }
        }
      }
    }
  }
}
```

Set `PROSPEROAI_API_KEY` privately through the app's `env_vars` when authentication
is required. If the endpoint genuinely accepts unauthenticated requests, omit
the `apiKey` setting rather than referencing an unset environment variable. HTTP
does not encrypt prompts or credentials; use only a trusted network or HTTPS.

Save the app options and restart the app, then select the exact model. Verify a
short reply and a harmless read-only tool call separately. Declaring `tools: true`
does not make an incompatible model/server implement tool calling. Advertised
context limits must match the actual server; a 16k context may be too small for
the full tool profile, so evaluate compact tools before increasing the load.

Do not include the original monolithic `permission` block: the managed add-on
does not accept arbitrary global permission overrides there. Configure custom
agents through the supported agent settings instead. The search MCP is optional
and does not configure remote inference. Add it separately using
`external_mcp_config` only after inference works; a `local` MCP command executes
inside this app, not on the remote model host. Its executable and secret
environment must follow the external-MCP restrictions documented above.

The recipe is checked against the pinned schema and provider routing fixtures;
the reporter's actual ProsperoAI/PS5 endpoint is not available for qualification.

### Web search selection

Set a search provider in **Custom OpenCode configuration** and configure its key
privately in **Environment variables**, then restart the app:

```json
{
  "websearch": { "provider": "tavily" }
}
```

| Provider | Configuration ID | Environment variable |
| --- | --- | --- |
| Exa | `exa` | `EXA_API_KEY` |
| Firecrawl | `firecrawl` | `FIRECRAWL_API_KEY` |
| Parallel | `parallel` | `PARALLEL_API_KEY` |
| Tavily | `tavily` | `TAVILY_API_KEY` |

Native `/connect` sign-in is also supported; selecting a provider does not create
credentials or confirm its availability. Use `"random"` to select from available
providers, or `"websearch": false` to remove the search tool. Omitting the setting
retains native provider selection. This changes search selection only; managed
permissions and the read-only agent's restrictions still apply. Provider-specific
URLs or keys inside `websearch` are not supported. A successful web fetch is not
evidence that search authentication, cancellation or upstream service access works.

## Startup Hooks (Beta)

**New in this beta: you can add your own code to the add-on, and it survives.**

Everything inside the add-on container except `/data` and your Home Assistant configuration directory is rebuilt from the image every time the add-on starts. That is normally invisible — until you want to add something of your own, at which point it is not. This arrived as [issue #66](https://github.com/magnusoverli/opencode/issues/66), where [@ricardo-cabral-pt](https://github.com/ricardo-cabral-pt) built a working bridge that let Home Assistant's voice pipeline talk to OpenCode, and then had to rebuild it three times because every place he put it was erased: first a cache folder the add-on deletes at every start, then a service definition the container image restores, then the Python packages it depended on. The work was fine. The add-on kept throwing it away without saying so.

Startup hooks are the supported place to put it. Turn on **Startup hooks (beta)** in the Configuration tab and restart, and the add-on creates a `startup.d` folder in its own directory inside your Home Assistant configuration folder, seeded with a README and a worked example. Every `.sh` file you put there runs once, in filename order, each time the add-on starts.

Because the folder lives in your configuration directory rather than inside the container, you can edit hooks with File Editor, Samba or Studio Code Server — the tools you already have — and they survive restarts, updates and reinstalls.

This is deliberately a small contract. The add-on runs your scripts and stays out of the way; it does not validate them, supervise them, or restart anything they start.

### What people use this for

Four things that are hard or impossible without it. Each one is a complete hook — drop it in `startup.d` and it works.

**Keep a local git history of your configuration.** A snapshot at every add-on start, so "what did I change last week" has an answer.

```sh
#!/usr/bin/env bash
set -euo pipefail
cd /homeassistant

# Never commit secrets or Home Assistant's own internal state. This is written
# once; edit it afterwards and the hook leaves your version alone.
if [ ! -f .gitignore ]; then
    printf '%s\n' 'secrets.yaml' '.storage/' '.cloud/' 'ssl/' '*.key' '*.pem' \
        '*.db*' '*.log' 'tts/' 'backups/' 'deps/' '__pycache__/' > .gitignore
fi

# Settings passed per command rather than written to a global config file, so
# running this at every start cannot accumulate anything.
git_cmd=(git -c safe.directory=/homeassistant
             -c user.email=opencode@local -c user.name=OpenCode)

[ -d .git ] || "${git_cmd[@]}" init -q
"${git_cmd[@]}" add -A
if "${git_cmd[@]}" commit -q -m "config snapshot $(date -Iseconds)" >/dev/null 2>&1; then
    echo "Snapshot taken."
else
    echo "Nothing has changed since the last snapshot."
fi
echo "Browse it with: git -C /homeassistant log --oneline"
```

This stays on your machine. If you later add a remote, check `.gitignore` first — a pushed `secrets.yaml` is a bad day.

**Add a tool you want in every terminal session.** The container is rebuilt at each start, so anything you install by hand disappears. A hook reinstates it every time — here, a YAML linter:

```sh
#!/usr/bin/env bash
set -euo pipefail
VENV=/data/venvs/tools
[ -x "${VENV}/bin/yamllint" ] || {
    python3 -m venv "${VENV}"
    "${VENV}/bin/pip" install --quiet --upgrade yamllint
}
# /usr/local/bin is rebuilt at every start, which is why this is re-linked here.
ln -sf "${VENV}/bin/yamllint" /usr/local/bin/yamllint
echo "yamllint ready: yamllint /homeassistant/automations.yaml"
```

**Run a small service Home Assistant can call.** Anything Home Assistant can reach over HTTP becomes available to your automations through `rest_command`. This one needs no dependencies at all — it is Python's standard library:

```sh
#!/usr/bin/env bash
set -euo pipefail
APP=/data/refresher
PORT=9123

mkdir -p "${APP}"
if [ ! -f "${APP}/server.py" ]; then
    cat > "${APP}/server.py" <<'PY'
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            subprocess.run(["/usr/local/bin/ha-context", "refresh"],
                           check=False, timeout=60)
        except Exception as err:
            # Answer anyway. An unhandled error here becomes a 500 and a
            # traceback, and Home Assistant logs a failed rest_command.
            print(f"refresh failed: {err}", flush=True)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass  # keep the log for real problems only

HTTPServer(("0.0.0.0", int(sys.argv[1])), Handler).serve_forever()
PY
fi

# Without this, every add-on start would leave another copy running and the
# second one would fail with "address already in use".
if pgrep -f "${APP}/server.py" >/dev/null 2>&1; then
    echo "Already running."
    exit 0
fi

setsid python3 -u "${APP}/server.py" "${PORT}" >/data/refresher.log 2>&1 </dev/null &
echo "Listening on $(hostname):${PORT} — its log is /data/refresher.log"
```

Then in `configuration.yaml`, using the hostname the hook printed:

```yaml
rest_command:
  opencode_refresh_context:
    url: "http://<the hostname>:9123/"
    method: post
```

**Bridge Home Assistant's voice pipeline to OpenCode.** A custom Wyoming bridge
can use the same venv/background-service pattern, but an existing V1 bridge needs
adaptation to V2's API. Use the managed client described below; the old unauthenticated
`127.0.0.1:4096` endpoint is unavailable.

### The rules

- A hook is a file ending in `.sh`. Rename it to anything else (`20-thing.sh.off`) to stop it running — there is no separate enable flag.
- Hooks run in filename order, so use a number prefix: `10-`, `20-`, `30-`.
- Each runs as `bash <file>`, as root. The executable bit is not needed, because files written over Samba usually lose it.
- **A hook must return.** It is killed after 15 minutes. Put `# opencode-hook-timeout: <seconds>` in the first 10 lines to change that, or `0` for no limit.
- A hook that fails is logged and does not stop the next one.
- Windows (CRLF) line endings are detected and worked around, with a warning.

### Anything that keeps running

A server started in the foreground is killed when the hook is. Detach it so it leaves the hook's process group, give it its own log, and check first so a re-run does not start a second copy:

```sh
if pgrep -f "/data/mybridge/server.py" >/dev/null 2>&1; then exit 0; fi
setsid /data/venvs/mybridge/bin/python3 -u /data/mybridge/server.py \
    >/data/mybridge.log 2>&1 </dev/null &
```

Nothing restarts it if it dies. The add-on is not a service manager.

### Dependencies that survive a restart

Only `/data` persists, so install into it.

**Python** — use a virtual environment and call it by full path:

```sh
[ -d /data/venvs/mybridge ] || python3 -m venv /data/venvs/mybridge
/data/venvs/mybridge/bin/pip install --quiet wyoming aiohttp
```

Do not use `pip install --user`: that path contains the Python version number, so it disappears the next time the add-on image moves to a newer Python. There is no compiler-headers package in the image, so prefer packages that publish wheels.

**Node** — `npm install --prefix /data/mybridge <pkg>`. Keep hook dependencies
separate from the app's image-managed packages.

Put your own files under `/data/<name>/`. Never `/data/.cache` — it is deleted on every start.

### Ports and reachability

Pick a port for your own service that the add-on is not already using. These are taken inside the container: `8099` (the interface behind Ingress), `3010` (OpenChamber), `4096` (OpenCode LAN server), `4097` (OpenChamber LAN), `4100` (private V2 server), `8787` (PPQ proxy). *Listening* on one of those from a hook breaks the add-on in a way that is hard to trace. **Connecting** to them is fine and expected — see below.

Your service is **not** reachable from your LAN. No port is mapped for it, and that is deliberate: a mapped port would put a service the add-on did not write, with no authentication in front of it, on your network.

It **is** reachable from Home Assistant Core and from other add-ons, at this container's hostname. Run `hostname` in the add-on terminal to see it — it differs between the stable and beta add-ons. That is what makes `rest_command`, a Wyoming service, or a custom integration endpoint work.

### Talking to the add-on itself

A hook can drive OpenCode through its own HTTP API, which is how the voice bridge in issue #66 works.

Use `opencode api` from an app root shell. It authenticates to the existing V2
server and never starts one. Startup hooks run before service readiness, so a
background bridge must wait until `opencode status` succeeds.

For Home Assistant itself, no extra option is needed: `SUPERVISOR_TOKEN` is already in the hook's environment and `http://supervisor/core` proxies to the Core API, so no long-lived access token is required.

```sh
# Home Assistant Core, through the Supervisor proxy
curl -fsSL -H "Authorization: Bearer ${SUPERVISOR_TOKEN}" \
    http://supervisor/core/api/config

# OpenCode's existing managed API (after service readiness)
opencode api GET /api/info
```

### Seeing what happened

| Command | Description |
|---------|-------------|
| `ha-hooks list` | What hooks exist, their digests, when each last ran and how it went |
| `ha-hooks run` | Run every hook now, without restarting the add-on |
| `ha-hooks run 20-thing.sh` | Run just one |
| `ha-hooks log 20-thing.sh` | What that hook printed |
| `ha-hooks log` | The whole last start-up sweep |

A hook's log is wiped at the start of each run, so anything you leave running in the background should write to its own file instead.

The add-on log names every hook it is about to run, with its size and digest, before running anything.

### If it goes wrong

Turn **Startup hooks (beta)** off and restart. Nothing in `startup.d` runs while it is off, so that always gets you back to a working add-on.

Hooks are also skipped automatically when the add-on restarts within a minute of the last hook run, which breaks the common case of a hook that crashes the add-on on every start. A hook that takes longer than a minute to reach the crash can still loop, so turning the option off is the reliable way out rather than the last resort.

### Security notes

- Hooks run as root with the add-on's environment, which includes the Supervisor token and any keys you configured. Their output can therefore contain credentials — do not use `set -x`, and read a hook log before pasting it into a bug report.
- Hook logs live in the add-on's private `/data/hooks/`, mode `0600`, and are excluded from backups.
- The `startup.d` folder is inside your Home Assistant configuration directory, which means anything else that can write there — File Editor, Samba, Studio Code Server — can add a hook. That is the trade for being able to edit hooks with the tools you already use. The option is off by default for exactly this reason, and the add-on log lists the digest of every file it runs.
- The beta and stable add-ons use separate folders, and neither runs the other's hooks.

## Reporting Issues

If you encounter problems with the beta, please report them at:
https://github.com/magnusoverli/opencode/issues

Include the add-on logs (Settings > Add-ons > OpenCode Beta > Log) in your report.
