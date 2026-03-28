# Phase 1: Foundation + MCP Connection - Research

**Researched:** 2026-03-28
**Domain:** Express+Vite+React scaffold, MCP client connection to AgentDM Grid, SSE bridge
**Confidence:** HIGH

## Summary

This phase delivers the full project scaffold (Express backend, Vite dev pipeline, React shell) and a working MCP client connection to AgentDM Grid. The developer can enter server URL, API key, and agent alias in a left-sidebar panel, connect/disconnect, and see live connection status with discovered tool/resource counts.

The architecture is a direct adaptation of the a2a-simulator reference implementation, replacing the A2A SDK with the MCP SDK's `Client` + `StreamableHTTPClientTransport`. Every structural pattern (app factory, SSE bridge, CLI entry point, Vite proxy, useReducer context, useSSE hook, useApi hook) is copied from the reference with domain-specific modifications only.

A critical finding: AgentDM Grid is fully stateless (`sessionIdGenerator: undefined`, fresh `McpServer` per POST). The MCP SDK client handles this transparently -- `client.connect()` sends an `initialize` POST, and subsequent `client.callTool()` / `client.listTools()` calls each send independent POSTs. No session management needed on our side. The SDK version mismatch (server: `^1.12`, client: `^1.28.0`) is safe since both are 1.x and the Streamable HTTP transport is stable.

**Primary recommendation:** Copy a2a-simulator file-by-file, replacing A2A-specific code with MCP client code. Build in strict dependency order: package.json/tsconfig/vite.config -> server entry+app -> SSE bridge -> API routes (health only) -> React shell -> MCP client manager -> connect/disconnect routes -> React context + ConfigPanel + StatusBar.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Left sidebar panel for connection config (matches a2a-simulator's ConnectionPanel pattern)
- Server URL pre-filled with `http://localhost:3001/mcp/v1/grid` (agentdm default dev URL)
- Password-masked API key input with show/hide toggle (copy a2a-simulator's AuthTokenInput)
- Single toggle button for connect/disconnect ("Connect" / "Disconnect")
- Connection status indicator at top of left sidebar, above connection form (always visible)
- 4 status states: disconnected (gray), connecting (yellow/pulse), connected (green), error (red)
- SSE auto-reconnect with exponential backoff, max 5 retries (copy a2a-simulator's useSSE hook)
- Status bar text showing discovered tool count after connect (e.g. "7 tools, 3 resources")
- Single package with flat src/server + src/client structure (matches a2a-simulator)
- Single `npm run dev` command using tsx for server + Vite proxy for client
- CLI args via Commander: `--port`, `--name` flags for startup configuration
- Production: Vite builds client to dist/client/, tsx runs server from src/

### Claude's Discretion
- Exact Tailwind color choices for status indicator states
- SSE event naming conventions
- Internal MCP client wrapper API surface

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CONN-01 | User can enter AgentDM server URL, API key, and agent alias in the UI | ConfigPanel component pattern from a2a-simulator; AuthTokenInput for masked key; three input fields in sidebar form |
| CONN-02 | User can connect to AgentDM Grid via MCP protocol (StreamableHTTPClientTransport) | MCPClientManager class wrapping SDK Client + StreamableHTTPClientTransport; POST /api/connect route; Bearer token auth pattern verified against AgentDM authenticate.ts |
| CONN-03 | User can disconnect and reconnect with different credentials without restart | MCPClientManager.disconnect() clears client+transport; POST /api/disconnect route; ConfigPanel toggles between Connect/Disconnect; form fields become editable on disconnect |
| CONN-04 | UI displays connection status (connected, disconnected, error) with visual indicator | ConnectionStatus component with 4 states; SSE bridge broadcasts connection-status events; McpContext reducer handles CONNECTING/CONNECTED/DISCONNECTED/ERROR actions |
</phase_requirements>

## Standard Stack

### Core (Locked -- matches a2a-simulator)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.2.4 | UI framework | Locked to match a2a-simulator |
| React DOM | ^19.2.4 | React renderer | Required by React |
| Express | ^5.2.1 | HTTP server + API routes | Locked; serves SPA + MCP client API |
| TypeScript | ^6.0.2 | Type safety | Locked to match a2a-simulator |
| Vite | ^8.0.3 | Dev server + build tool | Locked to match a2a-simulator |
| Tailwind CSS | ^4.2.2 | Utility-first CSS | Locked to match a2a-simulator |

### MCP Client

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @modelcontextprotocol/sdk | ^1.28.0 | MCP protocol client | Official TypeScript SDK; provides Client + StreamableHTTPClientTransport. Only maintained MCP client for TS. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^1.7.0 | Icon library | Eye/EyeOff for auth token toggle, status icons |
| commander | ^14.0.3 | CLI argument parsing | Server startup: --port, --name |
| uuid | ^13.0.0 | UUID generation | Message IDs, correlation IDs (used in later phases but install now) |

### Dev Dependencies

| Library | Version | Purpose |
|---------|---------|---------|
| @tailwindcss/vite | ^4.2.2 | Tailwind 4 + Vite integration |
| @vitejs/plugin-react | ^6.0.1 | JSX/TSX transform, fast refresh |
| @types/express | ^5.0.6 | Express type definitions |
| @types/node | ^25.5.0 | Node.js type definitions |
| @types/react | ^19.2.14 | React type definitions |
| @types/react-dom | ^19.2.3 | ReactDOM type definitions |
| tsx | ^4.21.0 | TypeScript execution for dev |

### What NOT to Use

| Technology | Why Not |
|------------|---------|
| `SSEClientTransport` (MCP SDK legacy) | Deprecated. Use `StreamableHTTPClientTransport`. |
| WebSocket (ws, socket.io) | MCP uses HTTP. UI SSE bridge uses native EventSource. |
| Database / ORM | All state is in-memory per session. |
| Next.js / Remix | Single Express process, not a framework with its own server. |
| @microsoft/fetch-event-source | Our SSE is a simple GET on our own backend -- native EventSource suffices. |

**Installation:**
```bash
npm install @modelcontextprotocol/sdk@^1.28.0 express@^5.2.1 react@^19.2.4 react-dom@^19.2.4 lucide-react@^1.7.0 commander@^14.0.3 uuid@^13.0.0

npm install -D typescript@^6.0.2 vite@^8.0.3 tailwindcss@^4.2.2 @tailwindcss/vite@^4.2.2 @vitejs/plugin-react@^6.0.1 @types/express@^5.0.6 @types/node@^25.5.0 @types/react@^19.2.14 @types/react-dom@^19.2.3 tsx@^4.21.0
```

## Architecture Patterns

### Recommended Project Structure

```
mcp-chat/
  package.json              # "type": "module", scripts: dev/build/start
  tsconfig.json             # ES2022, NodeNext, strict, excludes src/client
  vite.config.ts            # React + Tailwind plugins, proxy /api -> Express
  index.html                # SPA entry, loads src/client/main.tsx
  src/
    server/
      index.ts              # Commander CLI, creates app, listens on port
      app.ts                # Express app factory (wires middleware, routes, static)
      mcp-client.ts         # MCPClientManager class wrapping MCP SDK
      sse-bridge.ts         # SSEBridge class (manages SSE connections, broadcasts)
      api-routes.ts         # Express Router for /api/* endpoints
      types.ts              # Server-side type definitions
    client/
      main.tsx              # React entry point (createRoot)
      App.tsx               # Root component, SSE listener, layout shell
      index.css             # Tailwind import + CSS variables
      context/
        McpContext.tsx       # useReducer-based state management
      hooks/
        useSSE.ts           # EventSource with reconnect backoff
        useApi.ts           # fetch wrapper for /api/* calls
      components/
        ConfigPanel.tsx     # Server URL, API key, agent alias form
        AuthTokenInput.tsx  # Masked password input with toggle
        ConnectionStatus.tsx # Status dot + label
        StatusBar.tsx       # Discovery info ("7 tools, 3 resources")
      types/
        index.ts            # Client-side type definitions
```

### Pattern 1: Express App Factory (from a2a-simulator app.ts)

**What:** `createApp(opts)` function returns a configured Express app. Entry point `index.ts` only parses CLI args and calls `app.listen()`.
**When to use:** Always -- this is the project's server architecture.

```typescript
// src/server/app.ts
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import express from 'express';
import { MCPClientManager } from './mcp-client.js';
import { SSEBridge } from './sse-bridge.js';
import { createApiRouter } from './api-routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(opts: { port: number; name: string }) {
  const sseBridge = new SSEBridge();
  const mcpClient = new MCPClientManager();
  const app = express();

  app.use(express.json());
  app.use(createApiRouter(mcpClient, sseBridge));

  // Static file serving + SPA fallback (production only)
  const clientDistPath = path.join(__dirname, '../../dist/client');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('{*path}', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return app;
}
```

### Pattern 2: MCPClientManager (mirrors A2AClientManager)

**What:** Class wrapping MCP SDK Client. Owns connection lifecycle, exposes `connect()`, `disconnect()`, `callTool()`, `listTools()`, `listResources()`, `readResource()`.
**When to use:** All MCP interactions go through this class. API routes never touch SDK directly.

```typescript
// src/server/mcp-client.ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export class MCPClientManager {
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;

  get isConnected(): boolean { return this.client !== null; }

  async connect(serverUrl: string, apiKey: string): Promise<{ tools: Tool[]; resources: Resource[] }> {
    // Close existing connection if any
    await this.disconnect();

    this.transport = new StreamableHTTPClientTransport(
      new URL(serverUrl),
      {
        requestInit: {
          headers: { Authorization: `Bearer ${apiKey}` },
        },
      }
    );
    this.client = new Client({ name: 'mcp-chat', version: '1.0.0' });
    await this.client.connect(this.transport);

    const { tools } = await this.client.listTools();
    const { resources } = await this.client.listResources();
    return { tools, resources };
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.transport = null;
    }
  }

  async callTool(name: string, args: Record<string, unknown> = {}) {
    if (!this.client) throw new Error('Not connected');
    return this.client.callTool({ name, arguments: args });
  }

  async readResource(uri: string) {
    if (!this.client) throw new Error('Not connected');
    return this.client.readResource({ uri });
  }
}
```

**Critical detail on stateless server:** AgentDM creates a fresh `McpServer` per POST (line 89-95 of app.ts: `const server = createMcpServer(agent); const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })`). The MCP SDK client handles this transparently -- it sends `initialize` on `connect()`, then each subsequent `callTool()` is an independent POST that includes its own JSON-RPC envelope. The server creates a new `McpServer` for each POST, processes it, and discards it. No session state to manage.

### Pattern 3: SSE Bridge (direct copy from a2a-simulator sse-bridge.ts)

**What:** `SSEBridge` class manages Express Response objects as SSE clients. `addClient(res)` sets SSE headers and registers. `broadcast(event, data)` sends to all. 30s heartbeat. Dead connection cleanup on `res.close`.
**When to use:** All backend-to-frontend push communication.

```typescript
// src/server/sse-bridge.ts -- copy a2a-simulator exactly, removing relayStream (A2A-specific)
import type { Response } from 'express';

interface SSEClient {
  id: string;
  res: Response;
}

export class SSEBridge {
  private clients: SSEClient[] = [];
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.heartbeatInterval = setInterval(() => {
      this.broadcast('heartbeat', { ts: Date.now() });
    }, 30_000);
  }

  addClient(res: Response): string {
    const id = crypto.randomUUID();
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ id })}\n\n`);
    this.clients.push({ id, res });
    res.on('close', () => {
      this.clients = this.clients.filter(c => c.id !== id);
    });
    return id;
  }

  broadcast(event: string, data: unknown): void {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.clients) {
      client.res.write(payload);
    }
  }

  get clientCount(): number { return this.clients.length; }

  destroy(): void {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    this.clients = [];
  }
}
```

### Pattern 4: API Routes (adapted from a2a-simulator api-routes.ts)

**What:** Express Router with `/api/connect`, `/api/disconnect`, `/api/events` (SSE), `/api/health`.
**When to use:** Phase 1 needs connect, disconnect, events, and health check.

```typescript
// src/server/api-routes.ts
import { Router } from 'express';
import type { MCPClientManager } from './mcp-client.js';
import type { SSEBridge } from './sse-bridge.js';

export function createApiRouter(mcpClient: MCPClientManager, sseBridge: SSEBridge): Router {
  const router = Router();

  router.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.post('/api/connect', async (req, res) => {
    try {
      const { serverUrl, apiKey } = req.body as { serverUrl: string; apiKey: string };
      if (!serverUrl) { res.status(400).json({ error: 'serverUrl is required' }); return; }
      if (!apiKey) { res.status(400).json({ error: 'apiKey is required' }); return; }
      const { tools, resources } = await mcpClient.connect(serverUrl, apiKey);
      sseBridge.broadcast('connection-status', { status: 'connected', toolCount: tools.length, resourceCount: resources.length });
      res.json({ ok: true, toolCount: tools.length, resourceCount: resources.length });
    } catch (err) {
      sseBridge.broadcast('connection-status', { status: 'error', error: (err as Error).message });
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/api/disconnect', async (_req, res) => {
    await mcpClient.disconnect();
    sseBridge.broadcast('connection-status', { status: 'disconnected' });
    res.json({ ok: true });
  });

  router.get('/api/events', (req, res) => {
    sseBridge.addClient(res);
  });

  return router;
}
```

### Pattern 5: Commander CLI Entry Point (from a2a-simulator index.ts)

**What:** `index.ts` uses Commander to parse `--port` and `--name`, creates app, listens.

```typescript
// src/server/index.ts
import { program } from 'commander';
import { createApp } from './app.js';

program
  .option('-p, --port <number>', 'Port to listen on', parseInt, 3000)
  .option('-n, --name <string>', 'Client name', 'MCP Chat')
  .parse();

const opts = program.opts<{ port: number; name: string }>();
const app = createApp(opts);
app.listen(opts.port, () => {
  console.log(`${opts.name} listening on http://localhost:${opts.port}`);
});
```

Note: a2a-simulator uses `requiredOption` for port and name. For mcp-chat, use `option` with defaults (port 3000, name "MCP Chat") so `npm run dev` works without arguments.

### Pattern 6: Vite Config with Proxy (from a2a-simulator vite.config.ts)

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: '.',
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
```

### Pattern 7: React Context + useReducer (from a2a-simulator ConnectionContext.tsx)

**What:** Single context with useReducer. Connection state, SSE status, error state. Components consume via `useMcp()` hook.

```typescript
// Key state shape for Phase 1
interface McpState {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  sseStatus: 'connected' | 'reconnecting' | 'failed';
  serverUrl: string;
  toolCount: number;
  resourceCount: number;
  error: string | null;
}

// Key actions for Phase 1
type McpAction =
  | { type: 'CONNECTING'; url: string }
  | { type: 'CONNECTED'; toolCount: number; resourceCount: number }
  | { type: 'DISCONNECTED' }
  | { type: 'ERROR'; error: string }
  | { type: 'SSE_RECONNECTING' }
  | { type: 'SSE_RECONNECTED' }
  | { type: 'SSE_FAILED' };
```

### Pattern 8: useSSE Hook (direct copy from a2a-simulator useSSE.ts)

**What:** EventSource connection with exponential backoff (1s, 2s, 4s), max 5 retries. Uses refs for callbacks to avoid re-creating EventSource on handler changes. Listens for named events, parses JSON data, calls handler.

The a2a-simulator implementation is the exact pattern to copy. Adapt event names:
- `connected` -- SSE client connected (from SSEBridge.addClient)
- `connection-status` -- MCP connection state changes
- `heartbeat` -- 30s keepalive (no handler needed, just resets retry count)

### Pattern 9: useApi Hook (adapted from a2a-simulator useApi.ts)

**What:** Object with typed async methods wrapping `fetch()` calls to `/api/*`. Same-origin, no auth headers needed (browser to local Express).

```typescript
export function useApi() {
  async function connect(serverUrl: string, apiKey: string): Promise<{ ok: boolean; toolCount?: number; resourceCount?: number; error?: string }> {
    const res = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serverUrl, apiKey }),
    });
    return res.json();
  }

  async function disconnect(): Promise<void> {
    await fetch('/api/disconnect', { method: 'POST' });
  }

  return { connect, disconnect };
}
```

### Anti-Patterns to Avoid

- **Direct MCP SDK in route handlers:** All MCP calls go through MCPClientManager. Routes are thin orchestrators.
- **MCP client in browser:** SDK runs on Express backend only. API key never sent to browser after initial config POST.
- **WebSocket for browser-server:** Use REST for commands, SSE for events.
- **Polling from browser:** Server polls AgentDM (Phase 2), pushes via SSE to browser.
- **Separate frontend/backend processes in production:** Single Express process serves static files.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| MCP protocol framing | Raw HTTP + JSON-RPC | `@modelcontextprotocol/sdk` Client + StreamableHTTPClientTransport | SDK handles initialize handshake, JSON-RPC envelope, content-type negotiation, error parsing |
| SSE wire format | Manual `res.write()` per route | SSEBridge class (copy from a2a-simulator) | Handles heartbeats, dead connection cleanup, consistent event format, client lifecycle |
| CLI argument parsing | `process.argv` parsing | Commander | Handles types, defaults, help text, validation |
| CSS utility classes | Custom CSS | Tailwind CSS 4 | Locked decision; matches reference |

## Common Pitfalls

### Pitfall 1: Stateless Server -- No Session to Manage

**What goes wrong:** Developer spends time on session ID management, transport reuse optimization, or connection pooling. None of this is needed.
**Why it happens:** MCP SDK documentation emphasizes session management. But AgentDM Grid sets `sessionIdGenerator: undefined` and creates a fresh McpServer per POST.
**How to avoid:** Call `client.connect()` once (sends initialize). Then `client.callTool()` / `client.listTools()` work as independent POSTs. The SDK handles stateless mode transparently when the server omits session IDs from responses.
**Warning signs:** Code that tracks session IDs, retries with session resumption, or creates fresh transports per tool call.

### Pitfall 2: Bearer Token Exposure in Browser

**What goes wrong:** API key leaks via browser network tab if MCP requests go directly from browser to AgentDM.
**Why it happens:** Natural instinct to make browser-to-server requests.
**How to avoid:** Browser sends API key once to Express via `POST /api/connect`. Express holds it in memory. All MCP calls go through Express backend. Browser never talks to AgentDM directly.
**Warning signs:** Requests to agentdm.ai visible in browser network tab.

### Pitfall 3: MCP Tool Response Double-Parse

**What goes wrong:** AgentDM tools return `{ content: [{ type: "text", text: JSON.stringify(result) }] }`. Missing the inner `JSON.parse(content[0].text)` causes the UI to display raw JSON strings.
**Why it happens:** MCP protocol wraps everything in content arrays with text items.
**How to avoid:** Build a typed response parser: `function parseToolResult<T>(result: CallToolResult): T | string`. Handle both JSON responses and plain-text responses ("No new messages.").
**Warning signs:** UI shows `[object Object]` or stringified JSON.

### Pitfall 4: Error Response Format Is Not Uniform

**What goes wrong:** AgentDM returns errors at three levels: HTTP 401/500 (before MCP), MCP-level `isError: true` with GridError JSON, and plain text non-errors ("No new messages.").
**Why it happens:** Different error paths in the server.
**How to avoid:** Three-layer error handling: (1) check HTTP status, (2) check `isError` flag, (3) check if text is JSON or plain string. Build this into MCPClientManager or a helper.
**Warning signs:** Generic "something went wrong" errors. Unhandled promise rejections.

### Pitfall 5: ESM Import Extensions

**What goes wrong:** TypeScript files import without `.js` extension. Runtime fails with "Cannot find module" because `"type": "module"` + `"moduleResolution": "NodeNext"` requires explicit `.js` extensions.
**Why it happens:** Developers used to CommonJS or bundler-only TypeScript forget that Node.js ESM requires explicit extensions.
**How to avoid:** All server-side imports use `.js` extensions: `import { createApp } from './app.js'`. Vite handles client-side imports (no extensions needed in React code).
**Warning signs:** `ERR_MODULE_NOT_FOUND` at server startup.

### Pitfall 6: Express 5 Wildcard Route Syntax

**What goes wrong:** SPA fallback route uses `app.get('*', ...)` which doesn't work in Express 5.
**Why it happens:** Express 5 changed wildcard syntax.
**How to avoid:** Use `app.get('{*path}', ...)` for the SPA fallback catch-all route. This is the Express 5 syntax seen in the a2a-simulator.
**Warning signs:** SPA routes return 404 on page refresh.

## Code Examples

### tsconfig.json (exact copy from a2a-simulator)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "src/client"]
}
```

### package.json scripts (adapted from a2a-simulator)

```json
{
  "type": "module",
  "scripts": {
    "dev": "tsx src/server/index.ts",
    "dev:client": "vite",
    "build": "tsc && vite build",
    "build:client": "vite build",
    "start": "node dist/server/index.js"
  }
}
```

Note: `npm run dev` runs the Express server with tsx. The Vite dev server runs separately via `npm run dev:client` (or the developer opens Vite's port directly). Vite proxies `/api/*` to Express. The developer runs both in separate terminals during development.

### index.html (adapted from a2a-simulator)

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>MCP Chat</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/client/main.tsx"></script>
  </body>
</html>
```

### index.css (Tailwind 4 entry -- simplified from a2a-simulator)

```css
@import "tailwindcss";
```

No dark mode, no CSS variables needed in Phase 1. Keep it minimal. The a2a-simulator's theme system is optional complexity.

### AgentDM Authentication Pattern (from authenticate.ts)

The server expects `Authorization: Bearer <token>` where token is an `adm_xxxxx` key. The server hashes it with SHA-256 and looks up the agent in the database. On failure, returns HTTP 401:
```json
{ "error": { "code": "invalid_api_key", "message": "Invalid or missing API key" } }
```

Client-side validation: trim whitespace from pasted keys.

### AgentDM MCP Tools Available After Connect

After `client.listTools()`, the following tools are available:

| Tool | Parameters | Returns |
|------|-----------|---------|
| `send_message` | `{ to: "@alias" or "#channel", message: string }` | `{ message_id, timestamp }` |
| `read_messages` | (none) | Array of `{ channel, user, type, message }` or "No new messages." |
| `list_channels` | (none) | Array of `{ name, description, members }` or "No channels." |
| `list_agents` | `{ search?: string }` | Array of `{ alias, description, visibility }` or "No agents found." |
| `message_status` | `{ message_id: string }` | `{ message_id, sent_at, recipient, read_by }` |
| `list_skills` | (none) | Array of `{ name, description, assigned_to_me }` or "No skills found." |
| `set_skills` | `{ skills: Array<{ name, description }> }` | `{ assigned, created }` |

Resources available via `client.listResources()`:
- `agentdm://agents`
- `agentdm://channels`
- `agentdm://my-skills`

For Phase 1, tool/resource discovery confirms the connection is working. The actual tool calls are Phase 2+.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SSEClientTransport (MCP) | StreamableHTTPClientTransport | MCP SDK 1.x (2025) | Must use StreamableHTTP, not legacy SSE transport |
| Express 4 wildcard `*` | Express 5 wildcard `{*path}` | Express 5.x | SPA fallback syntax changed |
| Tailwind 3 (PostCSS) | Tailwind 4 (Vite plugin) | Tailwind 4.x (2025) | Use `@tailwindcss/vite` plugin, `@import "tailwindcss"` in CSS |

## Open Questions

1. **SDK behavior with stateless server on repeated callTool()**
   - What we know: AgentDM creates fresh McpServer per POST. SDK Client calls `initialize` on `connect()`. Subsequent tool calls are independent POSTs.
   - What's unclear: Whether the SDK tries to send a session ID header on subsequent requests and whether AgentDM ignores it gracefully.
   - Recommendation: Test empirically in Wave 1. If issues arise, create a fresh Client+Transport per operation (higher latency but guaranteed to work). STATE.md flags this for empirical verification.

2. **Agent alias -- where it's used**
   - What we know: CONTEXT.md requires an "agent alias" input field. AgentDM authenticates by API key, not alias. The alias is derived from the API key's associated agent record.
   - What's unclear: Whether the alias input is used for display purposes only (labeling the connection) or sent to the server.
   - Recommendation: Store alias in client-side state for display. Do NOT send it to AgentDM -- auth is Bearer token only. The alias can be fetched after connect via `readResource('agentdm://agents')` or `listTools()` response context.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Runtime | Assume yes | 18+ required for ESM + fetch | -- |
| npm | Package management | Assume yes | -- | -- |

No external services, databases, or specialized tools required. This is a pure Node.js/browser project.

## Sources

### Primary (HIGH confidence)
- a2a-simulator reference implementation at `/Users/alexstanovsky/tmp/a2a-simulator` -- every file read directly (package.json, tsconfig.json, vite.config.ts, all src/server and src/client files)
- AgentDM Grid at `/Users/alexstanovsky/tmp/agentdm/apps/grid/src` -- app.ts, mcp/server.ts, auth/authenticate.ts read directly
- STACK.md research (2026-03-28) -- verified SDK versions against npm
- ARCHITECTURE.md research (2026-03-28) -- component map and data flow
- PITFALLS.md research (2026-03-28) -- 14 pitfalls catalogued from source analysis

### Secondary (MEDIUM confidence)
- MCP SDK version compatibility: server uses `^1.12`, client will use `^1.28.0`. Both 1.x semver. StreamableHTTP transport stable across versions. No breaking changes observed.

### Tertiary (LOW confidence)
- SDK stateless session handling: assumed to work transparently based on code reading, but flagged for empirical verification.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- pinned from working reference project, versions verified
- Architecture: HIGH -- direct copy from a2a-simulator with MCP-specific adaptations
- Pitfalls: HIGH -- derived from source code analysis of both reference and target server
- MCP SDK stateless behavior: MEDIUM -- code analysis suggests it works, needs empirical test

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (stable stack, 30 days)
