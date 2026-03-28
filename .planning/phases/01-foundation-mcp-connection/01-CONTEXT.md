# Phase 1: Foundation + MCP Connection - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the complete project scaffold (Express+Vite pipeline, SSE bridge, React shell) and a working MCP client connection to AgentDM Grid. The user can enter server credentials in a left-sidebar connection panel, connect/disconnect, and see live connection status. MCP tool and resource discovery confirms a successful connection.

</domain>

<decisions>
## Implementation Decisions

### Connection Panel Layout
- Left sidebar panel for connection config (matches a2a-simulator's ConnectionPanel pattern)
- Server URL pre-filled with `http://localhost:3001/mcp/v1/grid` (agentdm default dev URL)
- Password-masked API key input with show/hide toggle (copy a2a-simulator's AuthTokenInput)
- Single toggle button for connect/disconnect ("Connect" ↔ "Disconnect")

### Status Indicator & SSE Bridge
- Connection status indicator at top of left sidebar, above connection form (always visible)
- 4 status states: disconnected (gray), connecting (yellow/pulse), connected (green), error (red)
- SSE auto-reconnect with exponential backoff, max 5 retries (copy a2a-simulator's useSSE hook)
- Status bar text showing discovered tool count after connect (e.g. "7 tools, 3 resources")

### Project Scaffold & Build Pipeline
- Single package with flat src/server + src/client structure (matches a2a-simulator)
- Single `npm run dev` command using tsx for server + Vite proxy for client
- CLI args via Commander: `--port`, `--name` flags for startup configuration
- Production: Vite builds client to dist/client/, tsx runs server from src/

### Claude's Discretion
- Exact Tailwind color choices for status indicator states
- SSE event naming conventions
- Internal MCP client wrapper API surface

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- a2a-simulator's ConnectionPanel.tsx — connection form layout and state management
- a2a-simulator's AuthTokenInput.tsx — masked API key input with toggle
- a2a-simulator's useSSE.ts — EventSource hook with exponential backoff
- a2a-simulator's sse-bridge.ts — Express SSE response streaming
- a2a-simulator's vite.config.ts — Vite proxy + build configuration

### Established Patterns
- a2a-simulator uses React Context + useReducer for global state (ConnectionContext)
- Express app factory pattern in app.ts with route setup
- Commander CLI parsing in server index.ts entry point
- SSE bridge as class with publish/subscribe pattern

### Integration Points
- MCP client (new) connects to AgentDM Grid via StreamableHTTPClientTransport
- Express API routes proxy browser requests to MCP client calls
- SSE bridge streams connection state changes to React UI
- Vite proxy forwards /api/* to Express in dev mode

</code_context>

<specifics>
## Specific Ideas

- Copy a2a-simulator architecture exactly — single process, same file structure
- Use @modelcontextprotocol/sdk Client + StreamableHTTPClientTransport
- API key must stay on Express backend, never exposed to browser
- AgentDM Grid is stateless (no sessions) — treat every MCP request as independent

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>
