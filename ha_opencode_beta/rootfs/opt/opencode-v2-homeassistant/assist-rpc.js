import { Rpc } from "@opencode/plugin/rpc";

export const MAX_REQUEST_BYTES = 524288;
export const MAX_TOOLS = 512;
export const DIRECT_TOOL_LIMIT = 128;
export const MAX_MESSAGES = 256;
export const MAX_DESCRIPTION = 131072;
// HA prefixes entity-derived names with an integration and sometimes an API
// namespace. Only our short request-scoped aliases reach provider tool fields.
export const MAX_TOOL_NAME = 512;
export const validToolName = name => typeof name === "string" && name.length <= MAX_TOOL_NAME && /^[A-Za-z0-9_-]+$/.test(name);
const object = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const id = { type: "string", minLength: 1, maxLength: 128 };
const tool = object({
  name: { type: "string", minLength: 1, maxLength: MAX_TOOL_NAME },
  description: { type: "string", maxLength: MAX_DESCRIPTION },
  parameters: { type: "object" },
});
export const AssistRpc = Rpc.define({
  id: "homeassistant.assist",
  events: {},
  methods: {
    prepare: {
      // Device control includes the exposed-entity inventory in the system
      // prompt. Bound it by the whole request rather than one description.
      input: object({ sessionID: id, system: { type: "string", maxLength: MAX_REQUEST_BYTES },
        messages: { type: "array", minItems: 1, maxItems: MAX_MESSAGES, items: { type: "object" } },
        tools: { type: "array", maxItems: MAX_TOOLS, items: tool } }),
      output: object({ requestID: id, permissions: { type: "array", items: { type: "object" } } }),
    },
    poll: { input: object({ requestID: id }), output: object({ events: { type: "array", items: { type: "object" } } }) },
    start: { input: object({ requestID: id }), output: object({ started: { type: "boolean" } }) },
    result: { input: object({ requestID: id, callID: id, result: { type: "object" } }), output: object({ accepted: { type: "boolean" } }) },
    release: { input: object({ requestID: id }), output: object({ sessionID: id }) },
  },
});
