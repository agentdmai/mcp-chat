# Project Research Summary

**Project:** MCP Chat (AgentDM testing/debugging client)
**Domain:** MCP protocol client — developer tooling for chat agent testing
**Researched:** 2026-03-28
**Confidence:** HIGH

## Executive Summary

MCP Chat is a developer testing and debugging tool for interacting with AgentDM's MCP server (Grid). It is not a general-purpose chat app or an AI assistant — it is a purpose-built proxy client that lets a developer manually drive an agent identity through AgentDM's MCP tools (`send_message`, `read_messages`, `list_channels`, `list_agents`, `set_skills`, etc.). The correct architecture is a single Node.js process: an Express server that owns the MCP client (keeping API keys server-side), bridges results to the browser via SSE, and serves the React SPA. A working reference implementation of this exact pattern exists in the a2a-simulator codebase, which locks the entire stack (React 19, Express 5, TypeScript 6, Vite 8, Tailwind 4).

The recommended approach is to build in four dependency-ordered phases: (1) project skeleton + SSE bridge, (2) MCP connection layer, (3) core chat (send/read/sidebar), (4) debugging polish (skills, status, raw JSON). Each phase produces a runnable, testable artifact. The critical path is build pipeline → SSE bridge → MCP client → chat UI. Nothing at a higher layer can be built without the layer beneath it working.

The top risks are architectural: AgentDM's `read_messages` tool advances a server cursor (reads are destructive — missed messages cannot be recovered), the server is stateless (no sessions — each MCP request is independent), and concurrent read_messages calls race on the cursor. All three must be addressed in Phase 1 architecture decisions. A typed tool response parser that handles both JSON and plain-text non-error responses (e.g., "No new messages.") must also be built from the start. These are not retrofittable.

## Key Findings

### Recommended Stack

The stack is fully locked to match the a2a-simulator reference project. There are no technology decisions to make. The MCP SDK (`@modelcontextprotocol/sdk` v1.28.0) is the only TypeScript MCP client library, is official, and is maintained by the spec authors. The `StreamableHTTPClientTransport` is the correct transport — the older `SSEClientTransport` is deprecated. AgentDM Grid uses the stateless server pattern (`sessionIdGenerator: undefined`), which means the client must treat every request as independent and must not rely on MCP session state.

**Core technologies:**
- `@modelcontextprotocol/sdk` v1.28.0: MCP protocol client — the only maintained TypeScript option; use `Client` + `StreamableHTTPClientTransport`
- React 19 + Vite 8: SPA frontend — locked from a2a-simulator
- Express 5: HTTP server + API proxy — serves SPA in prod, API routes in dev/prod
- TypeScript 6: type safety — NodeNext module resolution, ESM, `.js` imports
- Tailwind CSS 4: utility CSS — locked from a2a-simulator
- Native EventSource + Express response streaming: SSE bridge — no library needed, copy from a2a-simulator
- No database, no auth library, no WebSocket: all explicitly out of scope

### Expected Features

**Must have (table stakes):**
- Connection configuration (server URL, API key, agent alias) — nothing works without connecting
- Connection status indicator — developer must know connected/disconnected/erroring
- Send messages to `@alias` and `#channel` — core interaction, maps to `send_message` MCP tool
- Read messages with manual refresh — maps to `read_messages`; shows what the agent receives
- Channels sidebar — browse channels and DM conversations for navigation
- Agents list — know who to message; maps to `list_agents`
- Conversation grouping — DMs by alias pair, channels by name; flat server list requires client-side grouping
- Error display — MCP tools return structured `GridError` objects; developer must see these
- Auto-scroll with scroll-lock — standard chat UX; copy a2a-simulator pattern

**Should have (differentiators vs raw MCP Inspector):**
- Auto-poll toggle (5s interval) — makes multi-agent testing practical; MCP Inspector has no polling
- Message delivery/read status — surfaces unique AgentDM `message_status` tool; verifies agent-to-agent flow
- Raw JSON drawer — see actual MCP request/response payloads; copy a2a-simulator's `JsonDrawer`
- Skills management panel — `list_skills`/`set_skills` with dedicated UI faster than generic JSON forms

**Defer to v2+:**
- MCP Resources panel — `list_agents`/`list_channels`/`list_skills` tools cover the same data
- Push notification status indicator — depends on AgentDM server feature that does not exist yet

**Explicit anti-features (do not build):**
- LLM/AI integration, multi-server connections, persistence/database, user authentication, chat history export, mobile layout, markdown rendering, threading UI

### Architecture Approach

Single Node.js process. Express owns the MCP client manager, API routes, and SSE bridge. React SPA runs in the browser, communicates with Express via REST for commands and receives real-time updates via SSE. In development, Vite dev server proxies `/api/*` to Express. In production, Express serves `dist/client/`. This pattern is directly copied from a2a-simulator and eliminates all CORS and API key exposure issues.

**Major components:**
1. `MCPClientManager` (server) — wraps MCP SDK `Client`; owns connect/callTool/readResource/disconnect lifecycle; API routes call this, never the SDK directly
2. `SSEBridge` (server) — manages browser SSE connections; broadcasts typed events (`connection-status`, `messages-received`, `message-sent`, `tool-result`, `error`, `heartbeat`)
3. `AppState` (server) — in-memory runtime config (serverUrl, apiKey, alias, connection status)
4. `McpContext` + `useReducer` (client) — centralized React state; SSE events dispatch actions; all components consume via hook
5. `useSSE` hook (client) — EventSource with reconnect backoff; dispatches to McpContext
6. `ConfigPanel`, `Sidebar`, `ChatView`, `MessageInput`, `ToolsPanel`, `StatusBar` (client components)

### Critical Pitfalls

1. **Destructive reads (Pitfall 1)** — `read_messages` advances `lastReadAt` on the server; missed messages are permanently lost. Build an append-only in-memory message store keyed by `message_id`; persist to store before rendering; never discard on view change.

2. **Stateless server / no sessions (Pitfall 2, 8)** — AgentDM Grid creates a fresh MCP server instance per request. Do not cache transports or rely on session state. Test SDK behavior empirically; create fresh transport per connection cycle if needed.

3. **Polling race condition (Pitfall 3)** — Concurrent `read_messages` calls race on the server cursor, causing duplicate or lost messages. Serialize all `read_messages` calls with a backend mutex/queue. Never allow two calls in-flight simultaneously. Deduplicate by `message_id`.

4. **JSON-in-text double-parse trap (Pitfall 4)** — MCP tool results are `{ type: "text", text: JSON.stringify(result) }`. Build a single typed `parseToolResult<T>()` layer that handles: JSON responses, plain-text empty-result strings ("No new messages.", "No channels."), and `isError: true` with `GridError` JSON. Use everywhere.

5. **Three-layer error handling (Pitfall 9)** — Errors arrive as HTTP 4xx/5xx, MCP-level `isError: true`, or plain-text non-errors. Missing any layer causes silent failures or crashes on "No new messages." Map all `GridError` codes to user-friendly messages.

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Foundation + MCP Connection

**Rationale:** The SSE bridge and MCP client layer are foundational dependencies for every feature. All critical architectural pitfalls (destructive reads, stateless sessions, JSON parsing, error handling, key exposure) must be addressed here. Building these wrong requires rewrites.

**Delivers:** Running Express + Vite dev pipeline. SSE bridge connected to browser. MCP client manager connects to AgentDM Grid. User can configure connection, connect, and see tool/resource discovery. Typed tool response parser in place.

**Addresses:** Connection configuration, connection status indicator, error display (table stakes)

**Avoids:** Pitfall 1 (build append-only message store), Pitfall 2/8 (stateless server transport handling), Pitfall 4 (typed parser), Pitfall 5 (API key stays on backend), Pitfall 9 (three-layer error handling), Pitfall 11 (API key format validation), Pitfall 14 (SDK version match)

**Architecture components:** `index.ts`, `app.ts`, `sse-bridge.ts`, `mcp-client.ts`, `state.ts`, `api-routes.ts` (connect/disconnect), `McpContext.tsx`, `useSSE.ts`, `ConfigPanel.tsx`, `StatusBar.tsx`

### Phase 2: Core Chat

**Rationale:** Once MCP connection works, this phase delivers the core product value. Channels sidebar, agents list, conversation grouping, and message send/read are all tightly interdependent — building them together avoids partial states.

**Delivers:** User can browse channels and agents, select a conversation, send messages to `@alias` or `#channel`, manually refresh messages, and see conversation threads. Auto-poll toggle with proper serialization and backoff.

**Addresses:** Send messages, read messages, channels sidebar, agents list, conversation grouping, auto-scroll (all table stakes); auto-poll toggle (differentiator)

**Avoids:** Pitfall 3 (polling mutex/setTimeout chain), Pitfall 6 (client-side conversation grouping with sort-key indexing), Pitfall 10 (backoff + visibility-aware polling), Pitfall 12 (message ordering), Pitfall 13 (`@`/`#` prefix routing from UI context)

**Architecture components:** Send/read-messages API routes, `Sidebar.tsx`, `ChatView.tsx`, `MessageInput.tsx`, server-side polling timer

### Phase 3: Debugging Polish

**Rationale:** These features significantly improve the tool's value for debugging but depend on Phase 2 chat working correctly. They can be developed independently within the phase.

**Delivers:** Message delivery/read status display (`message_status` tool), raw JSON drawer for MCP request/response inspection, skills management panel (`list_skills`/`set_skills`).

**Addresses:** Message delivery/read status, raw JSON drawer, skills management (all differentiators)

**Avoids:** Pitfall 7 (MessageSource abstraction ready for future push notification integration)

**Architecture components:** `ToolsPanel.tsx`, message status API routes, `JsonDrawer` component (copy a2a-simulator pattern), push notification status field display

### Phase Ordering Rationale

- SSE bridge must exist before any feature can push real-time updates to the browser — it is Phase 1 day one.
- The MCP client's stateless transport behavior and typed parser must be validated empirically with the actual AgentDM server before any UI work builds on top of them.
- Conversation grouping (Phase 2) requires the message store design from Phase 1 to already be append-only and keyed correctly — the store shape cannot change without rewriting Phase 2.
- Skills management and raw JSON drawer (Phase 3) are independent of conversation logic but require a working MCP connection and the typed parser from Phase 1.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 1 (MCP connection):** Empirically verify SDK behavior with AgentDM's stateless server — specifically whether `StreamableHTTPClientTransport` handles the missing session ID gracefully or requires a fresh transport per call cycle. Known issue reference: SDK GitHub Issue #852.
- **Phase 2 (polling):** Validate that `setTimeout` chaining + backend mutex fully prevents cursor races before shipping auto-poll. This needs a test against the live server with concurrent requests.

Phases with standard patterns (skip research-phase):
- **Phase 1 (project skeleton + SSE bridge):** Direct copy from a2a-simulator. No unknowns.
- **Phase 3 (debugging polish):** Raw JSON drawer is a direct copy from a2a-simulator's `JsonDrawer`. Skills and status tools are straightforward MCP tool calls once the typed parser exists.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All versions pinned from a working reference project (a2a-simulator). MCP SDK version verified on npm 2026-03-28. |
| Features | HIGH | AgentDM MCP server source code inspected directly. Feature set maps 1:1 to known MCP tools and resources. No inference needed. |
| Architecture | HIGH | Direct copy of proven a2a-simulator architecture. Data flows verified against actual server source. SSE bridge pattern is copy-paste. |
| Pitfalls | HIGH | Most pitfalls derived from reading AgentDM server source code directly (cursor advancement in `mcp-agent.ts`, stateless pattern in `app.ts`). Not inferred — observed. Known SDK issues linked. |

**Overall confidence:** HIGH

### Gaps to Address

- **SDK stateless behavior:** The MCP SDK may handle stateless servers transparently, or it may require per-call transport recreation. This must be verified empirically during Phase 1 implementation before committing to either pattern. Reference: SDK Issue #852, Issue #412.
- **Push notification field shape:** `PROJECT.md` says "display push notification status from server response (future-ready)" but the server feature does not exist. The exact shape of the push notification metadata in responses is unknown. Treat as display-only placeholder until the server ships it.
- **Deduplication edge cases:** The `read_messages` cursor race (Pitfall 3) is mitigated by a backend mutex, but if the AgentDM server itself has a race in cursor advancement (two near-simultaneous requests from different clients), the client cannot fully prevent all duplication. Deduplicate by `message_id` as a safety net.

## Sources

### Primary (HIGH confidence)
- a2a-simulator local reference (`/Users/alexstanovsky/tmp/a2a-simulator`) — full stack pattern, SSE bridge, MCP client proxy architecture
- AgentDM Grid server source (`/Users/alexstanovsky/tmp/agentdm/apps/grid/src/`) — stateless server pattern, cursor-advancing reads, tool response formats, error codes
- `@modelcontextprotocol/sdk` npm (v1.28.0, verified 2026-03-28) — client API, transport classes
- MCP TypeScript SDK GitHub (`github.com/modelcontextprotocol/typescript-sdk`) — `StreamableHTTPClientTransport` docs, session handling

### Secondary (MEDIUM confidence)
- MCP Inspector GitHub (`github.com/modelcontextprotocol/inspector`) — feature comparison baseline
- mcp-chat by Flux159 (`github.com/Flux159/mcp-chat`) — what NOT to build (LLM-focused, different product)
- StreamableHTTPClientTransport deep dive (deepwiki.com) — session management implementation details
- SDK Issue #852 — session ID behavior with stateless servers
- SDK Issue #495 — header passing in certain SDK versions

### Tertiary (LOW confidence)
- Push notification status field shape — unknown until server ships the feature; defer to implementation

---
*Research completed: 2026-03-28*
*Ready for roadmap: yes*
