# Architecture Patterns

**Domain:** MCP chat client (testing/debugging tool for AgentDM)
**Researched:** 2026-03-28
**Reference:** a2a-simulator at `/Users/alexstanovsky/tmp/a2a-simulator`

## Recommended Architecture

Single Node.js process. Express serves the MCP client backend and (in production) the React SPA. Vite handles dev server with proxy to Express. SSE bridge pushes real-time events from server to browser. This mirrors the a2a-simulator exactly.

```
Browser (React SPA)
    |
    |-- REST calls --> Express API routes --> MCP Client Manager --> AgentDM Grid (/mcp/v1/grid)
    |
    |<-- SSE <------- SSE Bridge <--------- (broadcasts from API routes)
```

### High-Level Component Map

```
src/
  server/
    index.ts              # Entry point (Commander CLI, creates app, listens)
    app.ts                # Express app factory (wires middleware, routes, static serving)
    mcp-client.ts         # MCPClientManager - wraps @modelcontextprotocol/sdk Client
    sse-bridge.ts         # SSEBridge - manages SSE connections, broadcasts events
    api-routes.ts         # Express Router - /api/* endpoints
    state.ts              # AppState - in-memory runtime state (config, connection info)
  client/
    main.tsx              # React entry point
    App.tsx               # Root component, SSE listener, layout shell
    context/
      McpContext.tsx       # useReducer-based state (connection, messages, channels, agents)
    hooks/
      useSSE.ts           # EventSource with reconnect backoff
      useApi.ts           # fetch wrapper for /api/* calls
    components/
      ConfigPanel.tsx     # Server URL, API key, agent alias input
      Sidebar.tsx         # Channels list + DM conversations list
      ChatView.tsx        # Message thread for selected channel/DM
      MessageInput.tsx    # Compose and send messages
      ToolsPanel.tsx      # Skills management (list_skills, set_skills)
      StatusBar.tsx       # Connection status, polling toggle, notification status
    types/
      index.ts            # Shared TypeScript interfaces
```

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **Express app (app.ts)** | Wire middleware, routes, static serving, SPA fallback | API routes, SSE bridge |
| **MCPClientManager** | Wrap MCP SDK Client; connect, callTool, readResource, close | AgentDM Grid (external), API routes |
| **SSEBridge** | Manage browser SSE connections; broadcast typed events | API routes (receives events to broadcast), Browser (sends SSE) |
| **API routes** | REST endpoints for UI actions; translate HTTP to MCP calls | MCPClientManager, SSEBridge, AppState |
| **AppState** | Hold runtime config (serverUrl, apiKey, alias, connection status) | API routes (read/write), MCPClientManager (read) |
| **McpContext (React)** | Centralized UI state via useReducer; channels, messages, agents, connection | All React components (via useConnection hook) |
| **useSSE hook** | EventSource connection with reconnect; dispatch SSE events to context | McpContext (dispatches actions) |
| **ConfigPanel** | Runtime configuration form | API routes (POST /api/connect) |
| **Sidebar** | Navigation: channels and DM conversations | McpContext (reads channels, DMs) |
| **ChatView** | Display messages for selected conversation | McpContext (reads messages) |
| **MessageInput** | Compose messages, call send_message | API routes (POST /api/send) |

## Data Flow

### 1. Connection Flow

```
User enters URL + API key + alias in ConfigPanel
  --> POST /api/connect { serverUrl, apiKey, alias }
    --> MCPClientManager.connect(serverUrl, apiKey)
      --> new StreamableHTTPClientTransport(new URL(serverUrl))
      --> client.connect(transport)
      --> client.listTools() / client.listResources() (capability discovery)
    <-- { tools, resources, agentInfo }
    --> SSEBridge.broadcast('connection-status', { status: 'connected', tools, resources })
  <-- SSE event reaches useSSE hook
    --> dispatch({ type: 'CONNECTED', tools, resources })
    --> UI updates: sidebar populates, status bar shows connected
```

### 2. Load Channels and Agents (after connect)

```
API route calls MCPClientManager after successful connect:
  --> client.readResource({ uri: 'agentdm://channels' })
  --> client.readResource({ uri: 'agentdm://agents' })
  --> SSEBridge.broadcast('data-loaded', { channels, agents })
  <-- McpContext dispatches CHANNELS_LOADED, AGENTS_LOADED
  --> Sidebar renders channel list and agent list (DMs)
```

### 3. Send Message Flow

```
User types message in MessageInput, clicks send
  --> POST /api/send { target: '@alias' or '#channel', text: '...' }
    --> MCPClientManager.callTool('send_message', { recipient: target, content: text })
    <-- { messageId, deliveryStatus }
    --> SSEBridge.broadcast('message-sent', { messageId, target, text, status })
  <-- useSSE dispatches MESSAGE_SENT
  --> ChatView appends outgoing message
```

### 4. Read Messages Flow (Poll)

```
Manual refresh button click OR auto-poll timer fires (every 5s when enabled)
  --> POST /api/read-messages { target: '@alias' or '#channel' }
    --> MCPClientManager.callTool('read_messages', { ... })
    <-- { messages: [...] }
    --> SSEBridge.broadcast('messages-received', { target, messages })
  <-- useSSE dispatches MESSAGES_RECEIVED
  --> ChatView updates with new messages (deduplicated by messageId)
```

### 5. SSE Event Types

| Event | Payload | Trigger |
|-------|---------|---------|
| `connected` | `{ id }` | New SSE client connects |
| `connection-status` | `{ status, tools?, resources? }` | MCP connect/disconnect |
| `data-loaded` | `{ channels?, agents? }` | Resource reads complete |
| `message-sent` | `{ messageId, target, text, status }` | send_message tool call completes |
| `messages-received` | `{ target, messages }` | read_messages tool call completes |
| `tool-result` | `{ tool, result }` | Any tool call result (skills, status) |
| `error` | `{ error, context }` | Any server-side error |
| `heartbeat` | `{ ts }` | Every 30s keepalive |

## Patterns to Follow

### Pattern 1: Express App Factory (from a2a-simulator)
**What:** `createApp(opts)` function returns a configured Express app. Entry point `index.ts` only parses CLI args and calls `app.listen()`.
**Why:** Testable, composable. Same pattern as reference.
```typescript
// app.ts
export function createApp(opts: { port: number }) {
  const state = createAppState();
  const sseBridge = new SSEBridge();
  const mcpClient = new MCPClientManager();
  const app = express();
  app.use(express.json());
  app.use(createApiRouter(mcpClient, sseBridge, state));
  // Static serving + SPA fallback in production
  return app;
}
```

### Pattern 2: MCPClientManager wraps SDK Client (mirrors A2AClientManager)
**What:** A class that owns the MCP `Client` instance, exposes domain methods (connect, callTool, readResource, disconnect), hides transport details.
**Why:** Single point of control for MCP connection lifecycle. API routes stay clean.
```typescript
export class MCPClientManager {
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;

  async connect(serverUrl: string, apiKey: string): Promise<ToolsAndResources> {
    this.transport = new StreamableHTTPClientTransport(new URL(serverUrl), {
      requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
    });
    this.client = new Client({ name: 'mcp-chat', version: '1.0.0' });
    await this.client.connect(this.transport);
    const { tools } = await this.client.listTools();
    const { resources } = await this.client.listResources();
    return { tools, resources };
  }

  async callTool(name: string, args: Record<string, unknown>) {
    if (!this.client) throw new Error('Not connected');
    return this.client.callTool({ name, arguments: args });
  }

  async readResource(uri: string) {
    if (!this.client) throw new Error('Not connected');
    return this.client.readResource({ uri });
  }

  disconnect() {
    this.client?.close();
    this.client = null;
    this.transport = null;
  }
}
```

### Pattern 3: SSE Bridge (direct copy from a2a-simulator)
**What:** SSEBridge class manages Express Response objects as SSE clients. `addClient(res)` sets headers and registers. `broadcast(event, data)` sends to all.
**Why:** Proven pattern. Handles heartbeats, dead connection cleanup, typed events.

### Pattern 4: useReducer Context (from a2a-simulator ConnectionContext)
**What:** Single React context with useReducer. All state mutations through dispatched actions. Components consume via `useConnection()` hook.
**Why:** Predictable state updates. SSE events dispatch actions. Components stay pure.

### Pattern 5: Vite Proxy in Dev (from a2a-simulator vite.config.ts)
**What:** Vite dev server proxies `/api/*` to Express backend.
**Why:** Hot reload for React, real API calls hit Express. Same URL structure in dev and prod.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Direct MCP SDK Usage in API Routes
**What:** Calling `client.callTool()` directly in route handlers instead of through MCPClientManager.
**Why bad:** Scatters connection state, error handling, and lifecycle management across route files.
**Instead:** All MCP interactions go through MCPClientManager. Routes are thin orchestrators.

### Anti-Pattern 2: WebSocket for Browser-Server Communication
**What:** Using WebSocket between the React client and Express server.
**Why bad:** Unnecessary complexity. SSE is simpler, one-directional (server to client), and sufficient. The browser makes REST calls for actions and receives SSE for updates. This matches the reference architecture.
**Instead:** REST for commands, SSE for events.

### Anti-Pattern 3: Polling from the Browser
**What:** Browser polling the Express server for new messages.
**Why bad:** The Express server should poll AgentDM (via MCP read_messages tool) and push results to browser via SSE. Browser never needs to poll.
**Instead:** Auto-poll timer lives on the Express server. Results broadcast via SSE.

### Anti-Pattern 4: Separate Frontend and Backend Processes
**What:** Running Vite and Express as separate production processes.
**Why bad:** Violates single-process constraint. Complicates deployment.
**Instead:** In production, Express serves the Vite-built static files. In dev, Vite proxies to Express.

## Build Order (Dependencies Between Components)

The build order is driven by dependency chains. Each phase should produce a testable, runnable state.

### Phase 1: Skeleton (no external dependencies)
Build order: `index.ts` -> `app.ts` -> `sse-bridge.ts` -> `api-routes.ts` (health check only) -> `vite.config.ts` -> `App.tsx` (hello world)

**Deliverable:** Express serves React via Vite proxy. SSE bridge connects. Health check endpoint works. This validates the entire build pipeline.

**Dependencies:** None. This is the foundation everything else builds on.

### Phase 2: MCP Connection
Build order: `state.ts` -> `mcp-client.ts` -> connect/disconnect API routes -> `McpContext.tsx` -> `ConfigPanel.tsx` -> `StatusBar.tsx`

**Deliverable:** User can enter server URL + API key, connect to AgentDM, see connection status and discovered tools/resources.

**Dependencies:** Phase 1 (Express + SSE + React shell). Also requires `@modelcontextprotocol/sdk` package.

### Phase 3: Core Chat
Build order: send/read-messages API routes -> `Sidebar.tsx` (channels + DMs) -> `ChatView.tsx` -> `MessageInput.tsx` -> polling logic (server-side timer)

**Deliverable:** User can browse channels, select a conversation, send messages, and see responses. Manual refresh + auto-poll toggle.

**Dependencies:** Phase 2 (MCP connection must work). This is the core value of the product.

### Phase 4: Polish and Tools
Build order: `ToolsPanel.tsx` (skills) -> message status display -> delivery receipts -> push notification status display

**Deliverable:** Full feature set including skills management and message status.

**Dependencies:** Phase 3 (chat must work first).

### Key Build Order Insight

The critical path is: **build pipeline -> SSE bridge -> MCP client -> chat UI**. Each layer depends on the one below it. The SSE bridge must exist before any feature can push updates to the browser. The MCP client must work before any AgentDM interaction. The Sidebar/ChatView layout must exist before message display makes sense.

## Scalability Considerations

| Concern | Single User (testing) | Multiple Tabs | Notes |
|---------|----------------------|---------------|-------|
| SSE connections | 1 connection, trivial | N connections, all get broadcasts | SSEBridge handles multiple clients already |
| MCP connection | 1 connection to AgentDM | Shared single connection | MCPClientManager is singleton per process |
| Polling load | 1 poll per 5s | Same (server-side timer, not per-client) | Server polls once, broadcasts to all SSE clients |
| Memory | Messages in React state | Same state per tab | No persistence needed; refresh clears state |

This is a developer tool for testing. Scalability beyond a single user with a few tabs is out of scope.

## Sources

- a2a-simulator reference implementation: `/Users/alexstanovsky/tmp/a2a-simulator/src/server/app.ts`, `sse-bridge.ts`, `api-routes.ts`, `a2a-client.ts`
- [MCP TypeScript SDK - GitHub](https://github.com/modelcontextprotocol/typescript-sdk)
- [MCP TypeScript SDK - npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk)
- [MCP Client documentation](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/client.md)
- [MCP Streamable HTTP transport](https://deepwiki.com/modelcontextprotocol/typescript-sdk/4.2-streamable-http-client-transport)
