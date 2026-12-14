import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { constants as osConstants } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { Plugin } from "@opencode/plugin";

export const CONTEXT_PLUGIN_ID = "homeassistant.context";
export const CONTEXT_MARKER = "<!-- ha-opencode-managed-context -->";
export const MAX_SOURCE_BYTES = 32 * 1024;
export const MAX_CONTEXT_BYTES = 96 * 1024;
const GENERATED = new Set(["/data/context/home-briefing.md", "/data/context/decision-notes.md"]);
const OPTIONAL = new Set([...GENERATED, "/homeassistant/AGENTS.local.md"]);
const TRANSIENT = new Set(["EAGAIN", "EBUSY", "EINTR", "ESTALE"]);
const SOURCES = new Set([
  ...OPTIONAL,
  "/opt/opencode-v2-homeassistant/WORKSPACE.md",
  "/opt/ha-mcp-server/FOCUS_MODE.md",
  "/opt/ha-mcp-server/MCP_CORE_INSTRUCTIONS.md",
  "/opt/ha-mcp-server/MCP_NATIVE_INSTRUCTIONS.md",
  "/opt/ha-mcp-server/MCP_PROFILE_COMPACT.md",
  "/opt/ha-mcp-server/MCP_PROFILE_CONFIGURATION.md",
  "/opt/ha-mcp-server/MCP_PROFILE_FULL.md",
  "/opt/ha-mcp-server/USER_HOOKS.md",
]);

async function readOnce(path, openFile) {
  // A blocking open could hang on a FIFO before stat can reject it.
  const file = await openFile(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!(await file.stat()).isFile()) throw Object.assign(new Error(), { code: "EINVAL" });
    const buffer = Buffer.alloc(MAX_SOURCE_BYTES + 1);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead > MAX_SOURCE_BYTES) throw Object.assign(new Error(), { code: "EFBIG" });
    return buffer.subarray(0, bytesRead).toString("utf8").trim();
  } finally {
    await file.close();
  }
}

export async function readContextSource(path, openFile = open) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await readOnce(path, openFile);
    } catch (error) {
      if (error.code === "ENOENT" && OPTIONAL.has(path)) return "";
      if (TRANSIENT.has(error.code) && attempt < 2) {
        await delay(40 * (attempt + 1));
        continue;
      }
      // Never expose raw filesystem errors or silently omit standing instructions.
      const code = Object.hasOwn(osConstants.errno, error.code) ? error.code : "UNKNOWN";
      const message = `Home Assistant context source unavailable: ${path} (${code})`;
      if (!GENERATED.has(path)) throw new Error(message);
      console.warn(message);
      return "";
    }
  }
}

export function createContextSetup({ readSource = readContextSource } = {}) {
  return async (ctx) => {
    const files = ctx.options?.files;
    if (!Array.isArray(files) || files.some((path) => !SOURCES.has(path))) {
      throw new Error("Home Assistant context requires an allowlisted source list");
    }
    const selected = [...new Set(files)];
    const inject = async (event) => {
      const sections = [];
      for (const path of selected) {
        const text = await readSource(path);
        if (text) sections.push(`## ${path}\n\n${text}`);
      }
      const text = `${CONTEXT_MARKER}\n${sections.join("\n\n")}`;
      if (Buffer.byteLength(text) > MAX_CONTEXT_BYTES) {
        throw new Error("Home Assistant context exceeds its total size limit");
      }
      // Model hooks receive a fresh request; replacing our own block also makes
      // reload/retry re-entry idempotent without modifying persisted history.
      event.system = event.system.filter((part) => !(part.type === "text" && part.text.startsWith(CONTEXT_MARKER)));
      event.system.push({ type: "text", text });
    };
    const registrations = [];
    try {
      for (const kind of ["context", "compaction", "generate"]) {
        registrations.push(await ctx.session.hook(kind, inject));
      }
    } catch (error) {
      await Promise.all(registrations.map((registration) => registration.dispose()));
      throw error;
    }
    return async () => {
      await Promise.all(registrations.map((registration) => registration.dispose()));
    };
  };
}

export default Plugin.define({ id: CONTEXT_PLUGIN_ID, setup: createContextSetup() });
