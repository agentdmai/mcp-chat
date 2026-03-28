# Technology Stack

**Project:** MCP Chat (AgentDM testing/debugging client)
**Researched:** 2026-03-28
**Overall Confidence:** HIGH

## Recommended Stack

### Core Framework (Locked -- matches a2a-simulator)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| React | ^19.2.4 | UI framework | Locked to match a2a-simulator |
| React DOM | ^19.2.4 | React renderer | Required by React |
| Express | ^5.2.1 | HTTP server + API routes | Locked to match a2a-simulator; serves SPA + MCP client API |
| TypeScript | ^6.0.2 | Type safety | Locked to match a2a-simulator |
| Vite | ^8.0.3 | Dev server + build tool | Locked to match a2a-simulator |
| Tailwind CSS | ^4.2.2 | Utility-first CSS | Locked to match a2a-simulator |

**Confidence:** HIGH -- these are pinned from a working reference project.

### MCP Client SDK

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| @modelcontextprotocol/sdk | ^1.28.0 | MCP protocol client | The official TypeScript SDK. Provides `Client` class and `StreamableHTTPClientTransport`. This is the only maintained MCP client library for TypeScript. No alternatives exist. |

**Confidence:** HIGH -- verified via npm (latest 1.28.0 as of 2026-03-28). The SDK is maintained by the MCP spec authors at github.com/modelcontextprotocol/typescript-sdk.

#### Key Client Classes

```typescript
// The two imports you need:
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
```

#### Connection Pattern for AgentDM

AgentDM Grid uses **stateless** MCP (`sessionIdGenerator: undefined` on the server side). This means:

1. No session ID management needed on the client
2. Each request is independent -- no session resumption
3. The client must re-initialize on every connection (call `client.connect()`)
4. No GET-based SSE notification stream from the server (stateless servers don't maintain persistent connections)

```typescript
const client = new Client({
  name: "mcp-chat",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("https://api.agentdm.ai/mcp/v1/grid"),
  {
    requestInit: {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    },
  }
);

await client.connect(transport);

// Call tools
const result = await client.callTool({
  name: "read_messages",
  arguments: {},
});

// Read resources
const resource = await client.readResource({
  uri: "agentdm://agents",
});

// List available tools
const { tools } = await client.listTools();

// Disconnect
await client.close();
```

**Critical detail:** The `requestInit.headers` approach is the correct way to pass Bearer tokens. The SDK also supports an `authProvider` option for OAuth flows, but AgentDM uses simple Bearer tokens (`adm_xxxxx`), so `requestInit.headers` is simpler and sufficient.

### SSE Bridge (Backend to Frontend)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Native Express response streaming | (built into Express 5) | Server-Sent Events from Express to browser | No library needed. The a2a-simulator proves this pattern works. Write SSE frames directly to `res`. The browser's native `EventSource` API consumes them. |

**Confidence:** HIGH -- directly copied from a2a-simulator's working `SSEBridge` class.

**Pattern:** Express endpoint writes `text/event-stream` responses. React frontend uses the browser-native `EventSource` API. No third-party SSE library needed on either side.

The SSE bridge is used for **backend-to-UI communication only** (e.g., broadcasting poll results, connection status changes). It is NOT the MCP transport -- MCP uses HTTP POST/response via `StreamableHTTPClientTransport`.

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^1.7.0 | Icon library | UI icons for sidebar, buttons, status indicators |
| commander | ^14.0.3 | CLI argument parsing | Server startup configuration (port, defaults) |
| uuid | ^13.0.0 | UUID generation | Message IDs, correlation IDs |

**Confidence:** HIGH -- all from a2a-simulator's working package.json.

### Dev Dependencies

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| @tailwindcss/vite | ^4.2.2 | Tailwind Vite plugin | Required for Tailwind 4 + Vite integration |
| @vitejs/plugin-react | ^6.0.1 | React Vite plugin | JSX/TSX transform, fast refresh |
| @types/express | ^5.0.6 | Express type definitions | TypeScript support |
| @types/node | ^25.5.0 | Node.js type definitions | TypeScript support |
| @types/react | ^19.2.14 | React type definitions | TypeScript support |
| @types/react-dom | ^19.2.3 | ReactDOM type definitions | TypeScript support |
| tsx | ^4.21.0 | TypeScript execution | Dev server runner (`tsx src/server/index.ts`) |

## Architecture Decisions Driven by Stack

### Single Process Model

Express serves both the REST API (which proxies MCP calls) and the built React SPA. In development, Vite runs as a separate dev server with proxy rules pointing `/api/*` to Express. In production, Express serves static files from `dist/client/`.

This is the exact pattern from a2a-simulator: `dev.ts` starts both Express and Vite; `index.ts` starts Express only (production).

### MCP Client Lives on the Backend

The MCP Client (`@modelcontextprotocol/sdk`) runs **only on the Express server**, not in the browser. Reasons:

1. **CORS** -- AgentDM Grid doesn't serve browser CORS headers; direct browser-to-MCP-server requests would fail
2. **Secrets** -- API keys stay server-side, never exposed to the browser
3. **SDK compatibility** -- The MCP SDK uses Node.js `fetch` internally; browser `fetch` has different constraints

The React UI communicates with Express via REST API endpoints (`/api/connect`, `/api/send-message`, etc.). Express translates these into MCP `client.callTool()` / `client.readResource()` calls.

### SSE for Real-Time Updates

The SSE bridge pattern from a2a-simulator handles backend-to-UI push:

- Express endpoint `GET /api/events` opens an SSE connection
- Backend broadcasts events (new messages from polling, connection status changes)
- React `useSSE` hook consumes events via browser-native `EventSource`
- No WebSocket library needed; SSE is simpler and sufficient for server-to-client push

### Polling Model

AgentDM MCP agents poll for messages (via `read_messages` tool). The mcp-chat backend will:

1. Accept a "start polling" command from the UI
2. Run `setInterval` on the backend calling `client.callTool({ name: "read_messages" })`
3. Broadcast new messages to the UI via SSE bridge
4. Allow UI to toggle polling on/off and trigger manual refresh

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| MCP Client | @modelcontextprotocol/sdk | Raw HTTP/fetch | SDK handles protocol negotiation, JSON-RPC framing, content types. Rolling your own is error-prone and unnecessary. |
| SSE Library | Native EventSource + Express response | socket.io | Overkill. SSE is unidirectional (server-to-client), which is all we need. socket.io adds WebSocket complexity, binary protocol, reconnection logic we don't need. |
| SSE Library | Native EventSource | @microsoft/fetch-event-source | Only needed if you need POST-based SSE or custom headers on EventSource. Our SSE is a simple GET endpoint on our own backend -- no auth headers needed on SSE. |
| State Management | React useState/useReducer | Redux/Zustand | App state is simple (connection config, message lists, channels). React's built-in state is sufficient. Add Zustand only if state management becomes painful -- don't pre-optimize. |
| CSS Framework | Tailwind CSS 4 | CSS Modules / styled-components | Locked decision. Tailwind is the a2a-simulator standard. |
| HTTP Client (frontend) | Native fetch | Axios | fetch is built into browsers and sufficient for our REST API calls. Axios adds bundle size for features we don't use. |

## What NOT to Use

| Technology | Why Not |
|------------|---------|
| `@modelcontextprotocol/sdk` SSE transport (legacy) | Deprecated. The SDK's `SSEClientTransport` was replaced by `StreamableHTTPClientTransport`. AgentDM Grid uses Streamable HTTP. |
| WebSocket libraries (ws, socket.io) | MCP uses HTTP, not WebSocket. The UI SSE bridge uses native EventSource. No WebSocket anywhere in this stack. |
| Database (SQLite, PostgreSQL, etc.) | All state is in-memory/runtime per PROJECT.md. No persistence needed. |
| ORM (Prisma, Drizzle, etc.) | No database = no ORM. |
| Authentication library (Passport, etc.) | Single-agent client. Auth is just a Bearer token passed to AgentDM. No user accounts. |
| Next.js / Remix | We need a single Express process, not a framework with its own server. Vite + Express is the locked pattern. |

## TypeScript Configuration

Match the a2a-simulator tsconfig exactly:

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

**Important:** The project uses `"type": "module"` in package.json (ESM). All imports use `.js` extensions in TypeScript files (e.g., `import { foo } from './bar.js'`). This is the NodeNext module resolution pattern.

## Installation

```bash
# Core dependencies
npm install @modelcontextprotocol/sdk@^1.28.0 express@^5.2.1 react@^19.2.4 react-dom@^19.2.4 lucide-react@^1.7.0 commander@^14.0.3 uuid@^13.0.0

# Dev dependencies
npm install -D typescript@^6.0.2 vite@^8.0.3 tailwindcss@^4.2.2 @tailwindcss/vite@^4.2.2 @vitejs/plugin-react@^6.0.1 @types/express@^5.0.6 @types/node@^25.5.0 @types/react@^19.2.14 @types/react-dom@^19.2.3 tsx@^4.21.0
```

## Sources

- [@modelcontextprotocol/sdk on npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk) -- version 1.28.0 verified 2026-03-28
- [TypeScript SDK client docs](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/client.md) -- official client usage guide
- [TypeScript SDK GitHub](https://github.com/modelcontextprotocol/typescript-sdk) -- source code and examples
- [StreamableHTTPClientTransport deep dive](https://deepwiki.com/modelcontextprotocol/typescript-sdk/4.2-streamable-http-client-transport) -- implementation details, session management, auth
- [Why MCP deprecated SSE for Streamable HTTP](https://blog.fka.dev/blog/2025-06-06-why-mcp-deprecated-sse-and-go-with-streamable-http/) -- protocol evolution context
- [MCP stateless server pattern](https://github.com/modelcontextprotocol/typescript-sdk/issues/412) -- sessionIdGenerator: undefined implications
- a2a-simulator at `/Users/alexstanovsky/tmp/a2a-simulator` -- reference implementation for Express+Vite+React+SSE architecture
- AgentDM Grid at `/Users/alexstanovsky/tmp/agentdm/apps/grid/src/app.ts` -- server transport configuration (stateless)
