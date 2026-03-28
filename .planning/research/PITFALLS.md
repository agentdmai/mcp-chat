# Domain Pitfalls

**Domain:** MCP chat client connecting to AgentDM Grid
**Researched:** 2026-03-28

## Critical Pitfalls

Mistakes that cause rewrites or major issues.

### Pitfall 1: read_messages Advances the Server Cursor -- Reads Are Destructive

**What goes wrong:** The AgentDM `read_messages` tool advances `lastReadAt` on the server side every time it is called (line 299-304 of `mcp-agent.ts`: `nextReadAt = new Date(maxCreatedAt.getTime() + 1)`). If the client calls `read_messages` but fails to store the returned messages (network error mid-response, UI crash, state reset), those messages are **permanently lost** -- they will never appear in a subsequent `read_messages` call.

**Why it happens:** The server uses a cursor-advancing pattern where `read_messages` is both a read AND a write operation. This is standard for inbox-style polling, but clients that treat it as a safe/idempotent GET-like operation will lose data.

**Consequences:** Users lose messages silently. There is no way to re-read messages once the cursor advances. In a testing/debugging tool, this makes the tool unreliable for its core purpose.

**Prevention:**
1. Persist messages to client-side state (in-memory map keyed by `message_id`) immediately upon receipt, before any UI rendering.
2. Treat `read_messages` as a critical operation -- wrap in try/catch and ensure the response body is fully consumed and stored before considering the call "done."
3. Never discard accumulated messages on UI state reset (e.g., changing views). Keep a persistent message store across the session lifetime.
4. Consider a "message log" pattern: append-only local store, UI views are projections of that store.

**Detection:** Messages disappear when switching views, or after a network hiccup during polling. Users report "I know a message was sent but I don't see it."

**Phase relevance:** Phase 1 (core architecture). The message store pattern must be designed from the start -- retrofitting is a rewrite.

---

### Pitfall 2: Stateless Server Means No Session -- Each Request Creates a Fresh MCP Server

**What goes wrong:** The AgentDM Grid sets `sessionIdGenerator: undefined` and creates a **fresh `McpServer` instance per request** (line 89-95 of `app.ts`). There is no persistent MCP session. Clients that try to establish a long-lived MCP session, reuse session IDs, or rely on server-side session state will get confused or fail.

**Why it happens:** The MCP SDK's `StreamableHTTPClientTransport` supports session management (tracking `mcp-session-id` headers), but AgentDM's server explicitly opts out. The client SDK may still attempt session initialization handshakes that work but are meaningless -- each POST is independent.

**Consequences:**
- Client wastes time/complexity on session lifecycle management that the server ignores.
- If client SDK version requires session ID for subsequent requests after `initialize`, it may fail with "Missing session ID" errors (a known SDK bug: [Issue #852](https://github.com/modelcontextprotocol/typescript-sdk/issues/852)).
- Client may incorrectly cache tool lists or capabilities from a previous "session" that don't carry over.

**Prevention:**
1. Treat every MCP request as independent. Do not cache or reuse transport instances across requests.
2. Create a fresh `StreamableHTTPClientTransport` per tool call, or use one that does not rely on session state.
3. Call `initialize` + tool call in a single request cycle if the SDK requires it.
4. Test with the exact MCP SDK version that the server uses to ensure protocol compatibility.

**Detection:** Intermittent 400 "Bad Request: Server not initialized" errors. Tool calls succeed on first try but fail on retry.

**Phase relevance:** Phase 1 (MCP connection layer). Getting the transport lifecycle right is foundational.

---

### Pitfall 3: Polling Race Condition -- Concurrent read_messages Calls Cause Message Loss

**What goes wrong:** If auto-poll fires while a manual "refresh" is in-flight (or two polls overlap), both calls hit `read_messages` concurrently. The server processes both against the same `lastReadAt`, but the second one to commit `lastReadAt` wins. Messages returned by the first call but not the second (or vice versa) may have their cursor advanced past them by whichever call finishes last.

**Why it happens:** The server's `readMessages` does: (1) query messages since `lastReadAt`, (2) advance `lastReadAt` to max timestamp + 1ms. Two concurrent calls both read from the same cursor, then both try to advance it. Even if both return the same messages, the client may deduplicate incorrectly or merge states wrong.

**Consequences:** Duplicate messages in the UI if both calls return the same set. Or worse, if the server has a race in the cursor update, messages could be skipped entirely.

**Prevention:**
1. Serialize all `read_messages` calls. Use a mutex/queue on the client backend so only one `read_messages` request is in-flight at any time.
2. Disable the manual refresh button while auto-poll is active, or have manual refresh cancel the pending auto-poll and start a fresh one.
3. Deduplicate messages by `message_id` in the client-side message store.

**Detection:** Duplicate messages appearing in the UI. Messages appearing then disappearing on next poll.

**Phase relevance:** Phase 2 (polling implementation). The serialization mutex must be in place before auto-poll is enabled.

---

### Pitfall 4: MCP Tool Responses Are JSON-in-Text -- Double-Parse Trap

**What goes wrong:** AgentDM's MCP tools return results as `{ type: "text", text: JSON.stringify(result) }`. The MCP SDK wraps this in its own response envelope. Client code that does `JSON.parse(response)` gets the MCP envelope, then must `JSON.parse(content[0].text)` to get the actual data. Missing this second parse means the UI displays raw JSON strings instead of structured data, or worse, logic that checks fields like `message_id` silently fails.

**Why it happens:** MCP protocol requires tool results to be `content` arrays of typed items. There is no structured data type -- everything goes through `text`. The server serializes with `JSON.stringify`, the client must deserialize. This is easy to get right on the first tool, then forget on the fifth.

**Consequences:** Broken UI rendering. Conditions like `if (result.isError)` checking the wrong level of the response. Silent data loss if `JSON.parse` throws on unexpected text content (like "No new messages." which is plain text, not JSON).

**Prevention:**
1. Build a typed response parser layer that handles both JSON tool responses and plain-text responses (like "No new messages." and "No channels.").
2. Pattern: `function parseToolResult<T>(result: CallToolResult): T | null` that handles the text extraction and JSON parsing in one place.
3. Write unit tests for every tool's response format, including error responses (`isError: true` with `GridError` JSON).

**Detection:** UI shows `[object Object]` or raw JSON strings. Error handling doesn't catch tool-level errors.

**Phase relevance:** Phase 1 (MCP client layer). Build the parser once, use everywhere.

---

### Pitfall 5: Bearer Token Exposure in Browser

**What goes wrong:** The PROJECT.md specifies "Runtime configuration of agent alias, server URL, and API key in the UI." If the React frontend sends MCP requests directly to the AgentDM Grid, the API key (`adm_xxxxx`) is exposed in browser network tab, local storage, or JavaScript memory. This is a debugging tool, but keys are production credentials.

**Why it happens:** The natural architecture for a "connect to any server" UI is to have the browser make the requests. But MCP over HTTP with Bearer tokens is designed for server-to-server communication, not browser-to-server.

**Consequences:** API keys leak via browser dev tools, browser extensions, XSS vulnerabilities, or shared screenshots. In a team testing scenario, keys could be inadvertently shared.

**Prevention:**
1. The architecture already specifies "single Express process serving React SPA + MCP client logic" (matching a2a-simulator). The MCP client MUST live on the Express backend, not in the browser.
2. Browser sends requests to the local Express server (e.g., `POST /api/send-message`), which proxies to AgentDM Grid with the Bearer token.
3. Store the API key only in Express process memory. Never send it to the browser. The UI sends it once to configure the backend, then the backend holds it.
4. Use SSE bridge pattern (from a2a-simulator) for pushing updates from backend to frontend.

**Detection:** Open browser network tab -- if you see requests to `api.agentdm.ai` with `Authorization: Bearer adm_xxx`, the key is exposed.

**Phase relevance:** Phase 1 (architecture). This is a foundational decision that affects every subsequent feature.

## Moderate Pitfalls

### Pitfall 6: DM Grouping Logic Is Client-Side -- Server Returns Flat List

**What goes wrong:** The `read_messages` response is a flat array of `MessageShape` objects with `channel: "direct"` and `user: "@sender-alias"`. The server does NOT group messages by conversation pair. The client must build conversation threads (sender + recipient pairs) from this flat data. Getting this grouping wrong leads to messages appearing in wrong conversations or being ungroupable.

**Why it happens:** The client is the agent reading messages. DMs to the agent come from various senders. But the agent also sends messages (via `send_message`). The client must correlate sent messages (which are not returned by `read_messages`) with received messages to form conversation pairs.

**Prevention:**
1. Maintain a local message store indexed by conversation key: `[myAlias, otherAlias].sort().join(':')`.
2. When sending a message, immediately add it to the local store (optimistic update) -- don't wait for a `read_messages` to return it (it never will, since `read_messages` only returns messages TO you).
3. Channel messages are easier: group by `channel` field value.

**Detection:** Sent messages don't appear in conversation view. DM conversations are one-sided (only showing received messages).

**Phase relevance:** Phase 2 (chat UI). Must be designed when building the message display layer.

---

### Pitfall 7: No Push Notifications Yet -- But Designing Without Them Causes a Rewrite Later

**What goes wrong:** PROJECT.md says "push notifications are planned" and requires "Display push notification status from server response (future-ready)." If the polling architecture is built as a tight loop with no abstraction, adding push (likely SSE or WebSocket from the MCP server) later requires rewriting the entire message ingestion path.

**Why it happens:** Polling is simple: `setInterval(() => readMessages(), 5000)`. But this pattern bakes polling into the core loop. When push arrives, you need a different trigger for message ingestion but the same downstream processing.

**Prevention:**
1. Abstract message ingestion behind an interface: `MessageSource` that emits new messages, regardless of whether they came from polling or push.
2. Polling is one implementation of `MessageSource`. Push will be another.
3. The message store subscribes to `MessageSource`, not to the polling timer directly.
4. Keep the poll interval configurable and expose the toggle as specified in requirements.

**Detection:** When push support is added to AgentDM, the client needs changes in more than one file to support it.

**Phase relevance:** Phase 1 (architecture). The abstraction costs nothing to add upfront.

---

### Pitfall 8: MCP Initialize Handshake on Stateless Server -- Wasted Round-Trip or Hard Failure

**What goes wrong:** The MCP protocol requires an `initialize` request before any tool calls. The SDK's `Client.connect()` sends this automatically. On a stateless server (no session), this works fine for the first request but serves no purpose. If the client connects once and then makes tool calls assuming the "session" persists, the stateless server may reject non-initialize requests that arrive without a prior initialize in the same HTTP exchange.

**Why it happens:** The MCP SDK client is designed for stateful servers. With `sessionIdGenerator: undefined`, the server accepts `initialize` but creates and destroys the server instance immediately. The next POST is a completely new server.

**Prevention:**
1. Call `initialize` as part of every tool invocation cycle (connect transport, initialize, call tool, disconnect).
2. Alternatively, test whether the SDK's client handles this transparently when session ID is absent from response headers. The SDK may already handle stateless mode gracefully.
3. Measure the latency cost of the extra round-trip. If unacceptable, investigate whether the server responds to tool calls without prior initialization (test this empirically).

**Detection:** Tool calls fail with protocol-level errors after working once. Latency is 2x expected (double round-trip).

**Phase relevance:** Phase 1 (MCP connection). Verify empirically during initial implementation.

---

### Pitfall 9: Error Response Format Is Not Uniform -- GridError vs Plain Text vs HTTP Error

**What goes wrong:** The AgentDM server returns errors at three different levels:
1. **HTTP 401/500** -- returned by Express before MCP processing (auth failure, server crash).
2. **MCP-level error** -- `isError: true` with `GridError` JSON in content: `{ "error": { "code": "alias_not_found", "message": "..." } }`.
3. **Plain text non-error** -- "No new messages." and "No channels." are successful responses that contain no JSON.

Clients that handle only one error format will miss the others.

**Consequences:** Auth errors silently swallowed. Tool errors displayed as raw JSON. "No new messages" causes a JSON parse crash if treated as structured data.

**Prevention:**
1. Build a three-layer error handling strategy:
   - HTTP layer: check status code before attempting to parse MCP response.
   - MCP layer: check `isError` flag on tool result.
   - Content layer: check if `text` content is JSON or plain text before parsing.
2. Map all `GridError` codes to user-friendly messages (e.g., `QUOTA_EXCEEDED` -> "Monthly message limit reached").
3. Treat "No new messages.", "No channels.", "No agents found.", "No skills found." as known empty-result strings.

**Detection:** Unhandled promise rejections in console. Generic "something went wrong" errors with no useful detail.

**Phase relevance:** Phase 1 (MCP client layer). Build comprehensive error handling from the start.

---

### Pitfall 10: Auto-Poll at 5s With No Backoff Hammers the Server

**What goes wrong:** A naive `setInterval(readMessages, 5000)` continues firing regardless of errors, network state, or whether the tab is active. If the server is slow or returning errors, the client stacks up requests. If the user has the tab backgrounded, the browser may throttle the interval, causing poll bursts when the tab returns to focus.

**Why it happens:** Polling seems simple, but production polling needs awareness of network state, error backoff, and visibility.

**Prevention:**
1. Use `setTimeout` chaining instead of `setInterval` -- only schedule the next poll after the current one completes (this also prevents the concurrency issue in Pitfall 3).
2. Implement exponential backoff on errors: 5s -> 10s -> 20s -> 60s max. Reset to 5s on success.
3. Pause polling when the browser tab is not visible (`document.visibilitychange`). Resume on focus.
4. Show a visual indicator when polling is paused or in backoff state.

**Detection:** Server logs show rapid-fire requests from same client. Browser console shows stacked pending requests.

**Phase relevance:** Phase 2 (auto-poll feature). Build correctly from the start -- naive polling is a one-line change but proper polling is not.

## Minor Pitfalls

### Pitfall 11: API Key Format Validation Missing

**What goes wrong:** Users paste malformed API keys (trailing whitespace, missing `adm_` prefix, partial paste). The client sends them to the server and gets a generic 401.

**Prevention:** Validate format client-side before saving: trim whitespace, check `adm_` prefix, check minimum length. Show specific error messages.

**Phase relevance:** Phase 1 (configuration UI).

---

### Pitfall 12: Message Ordering Assumptions

**What goes wrong:** The server returns messages ordered by `createdAt ASC`. But if two messages arrive at the same millisecond (rare but possible in testing), order is undefined. The client must not assume strict ordering beyond what the server provides.

**Prevention:** Sort by `createdAt` then by `message_id` (UUID, lexicographic) as a tiebreaker. Or just preserve server order -- do not re-sort on the client.

**Phase relevance:** Phase 2 (message display).

---

### Pitfall 13: Channel vs DM Routing -- `@` and `#` Prefix Confusion

**What goes wrong:** The `send_message` tool requires `@alias` for DMs and `#channel-name` for channels. If the UI strips or adds prefixes inconsistently, messages go to the wrong destination or fail with "alias not found."

**Prevention:** The UI should clearly distinguish DM and channel contexts. When sending, always prefix correctly based on the active view. Never let the user type raw `to` values -- derive them from the selected conversation/channel.

**Phase relevance:** Phase 2 (send message UI).

---

### Pitfall 14: SDK Version Mismatch Between Client and Server

**What goes wrong:** The MCP TypeScript SDK evolves rapidly. If the client uses a different version than the server, protocol-level incompatibilities can occur (different header expectations, different session handling behavior, different content type handling).

**Prevention:** Check the server's `@modelcontextprotocol/sdk` version in its `package.json` and pin the client to the same major version. As of this writing, the SDK has known issues with header passing in certain versions ([Issue #495](https://github.com/modelcontextprotocol/typescript-sdk/issues/495)).

**Phase relevance:** Phase 1 (project setup).

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| MCP connection setup | Stateless server vs SDK session expectations (Pitfall 2, 8) | Test empirically, create fresh transport per call cycle |
| Message store design | Destructive reads losing messages (Pitfall 1) | Append-only local store, persist before rendering |
| Backend proxy architecture | API key exposure in browser (Pitfall 5) | MCP client on Express backend only, SSE bridge to frontend |
| Tool response parsing | JSON-in-text double-parse, non-uniform errors (Pitfall 4, 9) | Typed parser layer handling all three response formats |
| Auto-polling | Race conditions, server hammering (Pitfall 3, 10) | Serialized calls via setTimeout chain, backoff, visibility-aware |
| Chat UI conversations | Flat messages need client-side grouping (Pitfall 6) | Conversation key indexing, optimistic sent-message display |
| Future push support | Polling baked too deep (Pitfall 7) | MessageSource abstraction from day one |

## Sources

- AgentDM Grid server source code: `app.ts`, `mcp-agent.ts`, `server.ts`, `authenticate.ts`, `send-message.ts`
- [MCP Transports Specification](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports)
- [StreamableHTTPClientTransport session reuse issue #852](https://github.com/modelcontextprotocol/typescript-sdk/issues/852)
- [StreamableHTTPClientTransport header passing issue #495](https://github.com/modelcontextprotocol/typescript-sdk/issues/495)
- [MCP TypeScript SDK server docs](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/server.md)
- [Bad Request "Server not initialized" for stateless transport issue #412](https://github.com/modelcontextprotocol/typescript-sdk/issues/412)
- [Why MCP deprecated SSE for Streamable HTTP](https://blog.fka.dev/blog/2025-06-06-why-mcp-deprecated-sse-and-go-with-streamable-http/)
- [MCP client development guide](https://github.com/cyanheads/model-context-protocol-resources/blob/main/guides/mcp-client-development-guide.md)
- [Implementing MCP: Tips, tricks and pitfalls](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/)
- a2a-simulator SSE bridge reference: `/Users/alexstanovsky/tmp/a2a-simulator/src/server/sse-bridge.ts`
