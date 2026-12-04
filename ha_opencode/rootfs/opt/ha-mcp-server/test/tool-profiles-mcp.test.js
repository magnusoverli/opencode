import { afterAll, describe, expect, it } from "vitest";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const SERVER = join(dirname(fileURLToPath(import.meta.url)), "..", "index.js");
const TIMEOUT_MS = 20000;
const children = new Set();

afterAll(() => {
  for (const child of children) child.kill();
});

function request(profile, request) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], {
      env: {
        ...process.env,
        SUPERVISOR_TOKEN: "test-token",
        OPENCODE_MCP_TOOL_PROFILE: profile,
        OPENCODE_DECISION_NOTES: "true",
      },
      stdio: ["pipe", "pipe", "pipe"],
    });
    children.add(child);
    let buffer = "";
    const timeout = setTimeout(() => finish(reject, new Error("timed out waiting for MCP response")), TIMEOUT_MS);

    const finish = (callback, value) => {
      clearTimeout(timeout);
      children.delete(child);
      child.kill();
      callback(value);
    };

    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.id === 1) {
          child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
          child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, ...request })}\n`);
        } else if (message.id === 2) {
          finish(resolve, message.result ?? message.error);
        }
      }
    });
    child.on("error", (error) => finish(reject, error));
    child.stdin.write(`${JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "vitest", version: "1" } },
    })}\n`);
  });
}

// Every tool the compact profile must omit. This is the list the read-only
// session (`ha-readonly`) leans on: the profile is what makes that session
// read-only on the Home Assistant side, so a tool slipping back into compact is
// a real capability leak, not a cosmetic regression.
const MUTATING_TOOLS = [
  { name: "set_device_area", arguments: { device_id: "device-1", area_id: "office" } },
  { name: "set_entity_area", arguments: { entity_id: "light.desk", area_id: "office" } },
  { name: "call_service", arguments: { domain: "light", service: "turn_on" } },
  { name: "fire_event", arguments: { event_type: "test_event" } },
  { name: "write_config_safe", arguments: { file_path: "automations.yaml", content: "[]" } },
  { name: "patch_config_safe", arguments: { file_path: "automations.yaml", edits: [{ old_text: "a", new_text: "b" }] } },
  { name: "patch_config_batch_safe", arguments: { action: "status", queue_sha256: "0".repeat(64) } },
  { name: "check_config_syntax", arguments: { content: "{}" } },
  { name: "validate_config", arguments: {} },
  { name: "update_component", arguments: { component: "core" } },
  { name: "watch_firmware_update", arguments: { entity_id: "update.device" } },
  { name: "esphome_upload", arguments: { device: "sensor" } },
  { name: "esphome_config_update", arguments: { configuration: "sensor.yaml", content: "esphome:\n  name: sensor\n", expected_sha256: "0".repeat(64), apply: true } },
  { name: "esphome_config_create", arguments: { name: "sensor", apply: true } },
  { name: "esphome_device_lifecycle", arguments: { action: "archive", configuration: "sensor.yaml", expected_sha256: "0".repeat(64), apply: true } },
  { name: "esphome_device_metadata", arguments: { action: "set_labels", configuration: "sensor.yaml", label_ids: [], apply: true } },
  { name: "esphome_file", arguments: { action: "update", path: "packages/common.yaml", content: "sensor: []\n", expected_sha256: "0".repeat(64), apply: true } },
  { name: "esphome_secrets", arguments: { action: "set", key: "wifi_ssid", value: "secret", apply: true } },
  { name: "esphome_api_key", arguments: { action: "set_secret", secret_key: "api_key", key: "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=", apply: true } },
  { name: "esphome_history", arguments: { action: "restore", path: "sensor.yaml", expected_sha256: "0".repeat(64), apply: true } },
  { name: "esphome_firmware", arguments: { action: "install", configuration: "sensor.yaml", apply: true } },
  { name: "esphome_serial", arguments: { action: "install", port: "COM3", configuration: "sensor.yaml", apply: true } },
  { name: "esphome_pairing", arguments: { action: "status" } },
  { name: "hab_run", arguments: { args: ["entity", "list"] } },
  { name: "hab_run_read_only", arguments: { args: ["helper", "list"] } },
  { name: "supervisor_app_apply", arguments: { preview_id: "0".repeat(48), review: {} } },
  { name: "zigporter_run", arguments: { args: ["list-devices"] } },
  { name: "screenshot_url", arguments: { url: "http://homeassistant.local:8123/" } },
  { name: "remember_decision", arguments: { decision: "x", user_approved: true } },
  { name: "supersede_decision", arguments: { ids: ["fixture"], user_approved: true } },
];

describe("MCP tool-profile enforcement", () => {
  it.each([
    ["compact", ["get_config", "get_agent_capabilities", "get_areas", "get_calendars", "get_suggestions", "get_supervisor_health"]],
    ["configuration", ["get_config", "get_agent_capabilities", "get_areas", "validate_config", "get_calendars", "get_suggestions", "get_supervisor_health"]],
    ["full", ["get_config", "get_agent_capabilities", "get_areas", "validate_config", "get_calendars", "get_suggestions", "get_supervisor_health", "get_running_jobs"]],
  ])("advertises explicit empty properties for parameterless tools in %s", async (profile, names) => {
    const { tools } = await request(profile, { method: "tools/list", params: {} });
    for (const name of names) {
      const tool = tools.find((entry) => entry.name === name);
      expect(tool, `${name} is missing from the ${profile} profile`).toBeDefined();
      expect(tool.inputSchema).toEqual({ type: "object", properties: {}, additionalProperties: false });
    }
  }, TIMEOUT_MS + 5000);

  it("advertises only scoped tools and rejects a hidden tool before dispatch", async () => {
    const compact = await request("compact", { method: "tools/list", params: {} });
    const compactNames = compact.tools.map((tool) => tool.name);
    expect(compactNames).toContain("get_home_context");
    expect(compactNames).toContain("recall_decisions");
    expect(compactNames).not.toContain("call_service");
    expect(compactNames).not.toContain("write_config_safe");
    expect(compactNames).not.toContain("patch_config_safe");
    expect(compactNames).not.toContain("patch_config_batch_safe");
    expect(compactNames).toContain("supervisor_app_inspect");
    expect(compactNames).toContain("supervisor_app_preview");
    expect(compactNames).not.toContain("supervisor_app_apply");
    expect(compactNames).not.toContain("hab_run");
    expect(compactNames).toContain("esphome_list_devices");
    expect(compactNames).toContain("esphome_troubleshoot");
    expect(compactNames).not.toContain("esphome_config_migrate");

    const troubleshoot = compact.tools.find((tool) => tool.name === "esphome_troubleshoot");
    expect(troubleshoot.inputSchema.additionalProperties).toBe(false);
    expect(troubleshoot.inputSchema.properties.lines.maxItems).toBe(200);
    expect(troubleshoot.inputSchema.properties.lines.items.maxLength).toBe(500);

    const rejected = await request("compact", {
      method: "tools/call",
      params: { name: "call_service", arguments: { domain: "light", service: "turn_on" } },
    });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0].text).toContain("compact MCP tool profile");

    const configuration = await request("configuration", { method: "tools/list", params: {} });
    const configurationNames = configuration.tools.map((tool) => tool.name);
    expect(configurationNames).toContain("write_config_safe");
    expect(configurationNames).toContain("patch_config_safe");
    expect(configurationNames).toContain("patch_config_batch_safe");
    expect(configurationNames).toContain("supervisor_app_inspect");
    expect(configurationNames).toContain("supervisor_app_preview");
    expect(configurationNames).not.toContain("supervisor_app_apply");
    expect(configurationNames).toContain("esphome_list_devices");
    expect(configurationNames).toContain("esphome_config_read");
    expect(configurationNames).toContain("esphome_config_validate");
    expect(configurationNames).toContain("esphome_config_migrate");
    expect(configurationNames).toContain("esphome_config_update");
    expect(configurationNames).toContain("esphome_config_create");
    expect(configurationNames).not.toContain("esphome_device_lifecycle");
    expect(configurationNames).toContain("esphome_boards");
    expect(configurationNames).toContain("esphome_device_metadata");
    expect(configurationNames).toContain("esphome_yaml_search");
    expect(configurationNames).toContain("esphome_file");
    expect(configurationNames).not.toContain("esphome_history");
    expect(configurationNames).not.toContain("esphome_secrets");
    expect(configurationNames).not.toContain("esphome_api_key");
    expect(configurationNames).not.toContain("esphome_firmware");
    expect(configurationNames).not.toContain("esphome_serial");
    expect(configurationNames).not.toContain("esphome_pairing");
    expect(configurationNames).not.toContain("call_service");
    expect(configurationNames).not.toContain("hab_run");
    expect(configurationNames).not.toContain("set_device_area");
    expect(configurationNames).not.toContain("set_entity_area");
    const full = await request("full", { method: "tools/list", params: {} });
    expect(full.tools.some(tool => tool.name === "patch_config_safe")).toBe(true);
    for (const name of ["set_device_area", "set_entity_area"]) {
      const tool = full.tools.find((entry) => entry.name === name);
      expect(tool).toBeDefined();
      expect(tool.inputSchema.required).toContain("area_id");
    }
  }, TIMEOUT_MS + 5000);

  it("hides every mutating tool from the compact profile's tool list", async () => {
    const compact = await request("compact", { method: "tools/list", params: {} });
    const compactNames = new Set(compact.tools.map((tool) => tool.name));
    for (const { name } of MUTATING_TOOLS) {
      expect(compactNames.has(name), `${name} is advertised in the compact profile`).toBe(false);
    }
    // The read-only work still has to be possible.
    for (const name of ["get_states", "get_history", "get_logbook", "diagnose_entity", "get_error_log", "esphome_list_devices", "esphome_troubleshoot"]) {
      expect(compactNames.has(name), `${name} is missing from the compact profile`).toBe(true);
    }
    expect(compactNames.has("esphome_config_migrate")).toBe(false);
  }, TIMEOUT_MS + 5000);

  it.each(MUTATING_TOOLS)(
    "rejects $name at dispatch in the compact profile",
    async ({ name, arguments: args }) => {
      const rejected = await request("compact", {
        method: "tools/call",
        params: { name, arguments: args },
      });
      expect(rejected.isError, `${name} was not rejected`).toBe(true);
      // A client with a stale tool list gets an explanation, not a side effect.
      expect(rejected.content[0].text).toMatch(/not available in this add-on configuration|compact MCP tool profile/);
    },
    TIMEOUT_MS + 5000,
  );
});
