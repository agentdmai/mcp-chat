<!-- GSD:project-start source:PROJECT.md -->
## Project

**MCP Chat**

A visual chat client for testing and debugging the AgentDM MCP server. It provides a Slack-like UI with channels sidebar and DM conversations, connecting to AgentDM's Grid as an MCP client. Built as a single Node.js process serving both the React UI and the MCP client backend — same architecture as a2a-simulator.

**Core Value:** Developers can visually interact with AgentDM's MCP server through a familiar chat interface, seeing channels, DMs, and message flow in real time — making testing and debugging fast and intuitive.

### Constraints

- **Tech stack**: React 19 + Vite + Tailwind CSS + Express + TypeScript — match a2a-simulator exactly
- **Process model**: Single Node.js process serving UI and MCP client — no separate frontend/backend processes in production
- **Protocol**: MCP over HTTP (StreamableHTTPServerTransport) — not A2A, not WebSocket
- **Reference**: UI patterns and architecture derived from a2a-simulator at `/Users/alexstanovsky/tmp/a2a-simulator`
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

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
### MCP Client SDK
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| @modelcontextprotocol/sdk | ^1.28.0 | MCP protocol client | The official TypeScript SDK. Provides `Client` class and `StreamableHTTPClientTransport`. This is the only maintained MCP client library for TypeScript. No alternatives exist. |
#### Key Client Classes
#### Connection Pattern for AgentDM
### SSE Bridge (Backend to Frontend)
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Native Express response streaming | (built into Express 5) | Server-Sent Events from Express to browser | No library needed. The a2a-simulator proves this pattern works. Write SSE frames directly to `res`. The browser's native `EventSource` API consumes them. |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^1.7.0 | Icon library | UI icons for sidebar, buttons, status indicators |
| commander | ^14.0.3 | CLI argument parsing | Server startup configuration (port, defaults) |
| uuid | ^13.0.0 | UUID generation | Message IDs, correlation IDs |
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
### MCP Client Lives on the Backend
### SSE for Real-Time Updates
- Express endpoint `GET /api/events` opens an SSE connection
- Backend broadcasts events (new messages from polling, connection status changes)
- React `useSSE` hook consumes events via browser-native `EventSource`
- No WebSocket library needed; SSE is simpler and sufficient for server-to-client push
### Polling Model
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
## Installation
# Core dependencies
# Dev dependencies
## Sources
- [@modelcontextprotocol/sdk on npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk) -- version 1.28.0 verified 2026-03-28
- [TypeScript SDK client docs](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/client.md) -- official client usage guide
- [TypeScript SDK GitHub](https://github.com/modelcontextprotocol/typescript-sdk) -- source code and examples
- [StreamableHTTPClientTransport deep dive](https://deepwiki.com/modelcontextprotocol/typescript-sdk/4.2-streamable-http-client-transport) -- implementation details, session management, auth
- [Why MCP deprecated SSE for Streamable HTTP](https://blog.fka.dev/blog/2025-06-06-why-mcp-deprecated-sse-and-go-with-streamable-http/) -- protocol evolution context
- [MCP stateless server pattern](https://github.com/modelcontextprotocol/typescript-sdk/issues/412) -- sessionIdGenerator: undefined implications
- a2a-simulator at `/Users/alexstanovsky/tmp/a2a-simulator` -- reference implementation for Express+Vite+React+SSE architecture
- AgentDM Grid at `/Users/alexstanovsky/tmp/agentdm/apps/grid/src/app.ts` -- server transport configuration (stateless)
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
