import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { AssistRpc, MAX_DESCRIPTION, MAX_MESSAGES, MAX_REQUEST_BYTES, MAX_TOOLS, validToolName } from "./assist-rpc.js";

export class AssistError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
const requireValue = (value, status, code) => { if (!value) throw new AssistError(status, code); };
export async function readAssistJson(req, limit = MAX_REQUEST_BYTES) {
  requireValue(req.headers["content-type"]?.split(";")[0] === "application/json", 415, "json_required");
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    requireValue(size <= limit, 413, "request_too_large");
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks)); } catch { throw new AssistError(400, "invalid_json"); }
}
export function assistJson(res, status, value) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(value));
}

// Fixed-purpose facade: never forward caller paths, headers, sessions, file
// attachments, agents or permissions to the privileged OpenCode API.
export function createAssistService({ client, authenticate, revokePairing, directory,
  readinessTimeoutMs = 15_000, readinessPollMs = 250 }) {
  const active = new Map();
  const starting = new Set();
  let closing = false;
  const rpc = client.rpc(AssistRpc);
  // Use the server's managed workspace, just like the RPC plugin. /homeassistant
  // is a different OpenCode location and may not have the managed provider/model
  // configuration or private Assist agent. Tests may use an explicit location.
  const location = directory === undefined ? undefined : { directory };
  const supportsText = model => model.enabled !== false && model.capabilities?.input?.includes("text") && model.capabilities?.output?.includes("text");
  async function models() {
    const result = await client.model.list({ location });
    return result.data.filter(supportsText)
      .map((model) => ({ id: model.id, providerID: model.providerID, name: model.name,
        tools: model.capabilities.tools === true }));
  }
  // A location evicted during idle may take time to register its plugin and
  // providers. Only repeat discovery reads, never session creation or a prompt.
  async function waitForReadiness(body, signal) {
    const { id, providerID } = body.model ?? {};
    requireValue(typeof id === "string" && id && typeof providerID === "string" && providerID, 400, "unsupported_model");
    const deadline = AbortSignal.timeout(readinessTimeoutMs);
    const options = { signal: AbortSignal.any([signal, deadline]) };
    let active = false;
    try {
      while (true) {
        options.signal.throwIfAborted();
        try {
          if (!active) {
            const plugins = await client.plugin.list({ location }, options);
            const status = plugins.data.find(plugin => plugin.id === "homeassistant.assist")?.state?.status;
            requireValue(status !== "failed", 503, "assist_plugin_failed");
            active = status === "active";
          }
          if (active) {
            const catalog = await client.model.list({ location }, options);
            const model = catalog.data.find(entry => entry.id === id && entry.providerID === providerID);
            if (model) {
              requireValue(supportsText(model) && (!body.tools.length || model.capabilities.tools === true), 400, "unsupported_model");
              options.signal.throwIfAborted();
              return model;
            }
          }
        } catch (error) {
          if (error?._tag !== "ServiceUnavailableError") throw error;
        }
        await delay(readinessPollMs, undefined, options);
      }
    } catch (error) {
      signal.throwIfAborted();
      if (!deadline.aborted) throw error;
      throw new AssistError(503, active ? "model_catalog_not_ready" : "assist_not_ready");
    }
  }
  async function info() {
    return { version: 1, conversation: true, generate_data: true, streaming: true,
      attachments: false, generate_image: false, models: await models() };
  }
  async function cleanup(request) {
    if (request.closing) return request.closing;
    request.abort.abort();
    request.closing = (async () => {
      if (request.id) await rpc.release({ requestID: request.id }).catch(() => {});
      else await client.session.interrupt({ sessionID: request.sessionID }).catch(() => {});
      await client.session.remove({ sessionID: request.sessionID }).catch(() => {});
      active.delete(request.id);
    })();
    return request.closing;
  }
  async function revoke(owner) {
      for (const pending of starting) if (pending.owner === owner) pending.abort.abort();
      await Promise.all([...active.values()].filter((r) => r.owner === owner).map(cleanup));
  }
  return {
    info,
    revoke,
    async close() {
      closing = true;
      for (const pending of starting) pending.abort.abort();
      await Promise.all([...active.values()].map(cleanup));
    },
    async handle(req, res) {
      let request;
      let reservation;
      try {
        requireValue(!closing, 503, "unavailable");
        requireValue(!req.headers.origin, 403, "browser_requests_denied");
        requireValue(req.rawHeaders.filter((name, index) => index % 2 === 0 && name.toLowerCase() === "authorization").length === 1, 401, "unauthorized");
        const owner = authenticate(req.headers.authorization);
        requireValue(owner, 401, "unauthorized");
        const path = req.url;
        if (req.method === "DELETE" && path === "/v1/pairing" && revokePairing) {
          revokePairing(owner);
          await revoke(owner);
          assistJson(res, 200, { revoked: true }); return;
        }
        if (req.method === "GET" && path === "/v1/info") {
          assistJson(res, 200, await info()); return;
        }
        const match = /^\/v1\/requests\/([a-f0-9-]{36})\/results$/.exec(path);
        if (req.method === "POST" && match) {
          const current = active.get(match[1]);
          requireValue(current && current.owner === owner && !current.closing, 404, "unknown_request");
          const body = await readAssistJson(req);
          requireValue(typeof body.callID === "string" && body.result && typeof body.result === "object", 400, "invalid_result");
          await rpc.result({ requestID: current.id, callID: body.callID, result: body.result });
          assistJson(res, 200, { accepted: true }); return;
        }
        requireValue(req.method === "POST" && path === "/v1/requests", 404, "not_found");
        requireValue(active.size + starting.size < 8, 429, "busy");
        reservation = { owner, abort: new AbortController() };
        starting.add(reservation);
        res.once("close", () => reservation.abort.abort());
        const body = await readAssistJson(req);
        requireValue(body && typeof body === "object" && Object.keys(body).every((key) => ["system", "messages", "tools", "model"].includes(key)), 400, "invalid_request");
        requireValue(Array.isArray(body.tools) && Array.isArray(body.messages) && typeof body.system === "string", 400, "invalid_request");
        const model = await waitForReadiness(body, reservation.abort.signal);
        reservation.abort.signal.throwIfAborted();
        requireValue(body.tools.length <= MAX_TOOLS, 400, "too_many_tools");
        requireValue(body.messages.length <= MAX_MESSAGES, 400, "history_too_long");
        const names = new Set();
        for (const tool of body.tools) {
          requireValue(validToolName(tool?.name) && !names.has(tool.name), 400, "invalid_tool_name");
          names.add(tool.name);
          requireValue(typeof tool.description === "string" &&
            (tool.description.length <= MAX_DESCRIPTION || [...tool.description].length <= MAX_DESCRIPTION),
            400, "invalid_tool_description");
          requireValue(tool.parameters && typeof tool.parameters === "object" && !Array.isArray(tool.parameters),
            400, "invalid_tool_parameters");
        }
        const session = await client.session.create({ title: "Home Assistant request", location, agent: "home-assistant-assist", model: { id: model.id, providerID: model.providerID },
          permissions: [{ action: "*", resource: "*", effect: "deny" }] });
        request = { sessionID: session.id, owner, abort: reservation.abort };
        request.abort.signal.throwIfAborted();
        const input = { sessionID: session.id, system: body.system, messages: body.messages, tools: body.tools };
        requireValue(Buffer.byteLength(JSON.stringify(input)) <= MAX_REQUEST_BYTES, 413, "request_too_large");
        const prepared = await rpc.prepare(input).catch(error => {
          // RPC validation details can contain private conversation or tool data.
          if (error?.type === "rpc.invalid_input") throw new AssistError(400, "invalid_assist_input");
          throw error;
        });
        request.id = prepared.requestID;
        active.set(request.id, request);
        starting.delete(reservation);
        request.abort.signal.throwIfAborted();
        await client.session.update({ sessionID: session.id, permissions: prepared.permissions });
        await rpc.start({ requestID: request.id });
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-content-type-options": "nosniff" });
        res.write(JSON.stringify({ type: "request", id: request.id }) + "\n");
        const deadline = AbortSignal.timeout(125000);
        const signal = AbortSignal.any([deadline, request.abort.signal]);
        let done = false;
        while (!done) {
          const { events } = await rpc.poll({ requestID: request.id }, { signal });
          for (const event of events) {
            if (!res.write(JSON.stringify(event) + "\n")) await once(res, "drain", { signal });
            if (event.type === "done" || event.type === "error") { done = true; break; }
          }
        }
        res.end();
      } catch (error) {
        if (!res.headersSent) assistJson(res, error instanceof AssistError ? error.status : 502,
          { error: error instanceof AssistError ? error.message : "assist_unavailable" });
        else if (!res.destroyed) res.end(JSON.stringify({ type: "error", code: "generation_failed" }) + "\n");
      } finally {
        if (reservation) starting.delete(reservation);
        if (request) await cleanup(request);
      }
    },
  };
}
