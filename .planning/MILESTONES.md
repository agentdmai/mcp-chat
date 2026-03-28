# Milestones

## v1.0 MCP Chat MVP (Shipped: 2026-03-28)

**Phases completed:** 3 phases, 10 plans, 20 tasks

**Key accomplishments:**

- Express server with MCP client manager using StreamableHTTPClientTransport, SSE bridge, and full project scaffold (Vite, Tailwind, TypeScript)
- React connection UI with sidebar ConfigPanel, 4-state status indicator, SSE-driven live updates, and connect/disconnect lifecycle
- MCP tool parser, append-only message store with dedup, serialized poll controller with mutex, and 7 new Express API routes with SSE broadcasting
- Expanded client state with conversations/channels/agents and Sidebar navigation with ChannelList and AgentList components
- Complete chat messaging UI with optimistic send, auto-scroll, message bubbles (sent/received/error), and toolbar with refresh and auto-poll controls
- Message delivery status popup with read receipts, retry for failed sends, and agent alias wiring to complete Phase 2 chat experience
- Removed double-@ display defect in DM conversation title, message sender labels, and input placeholder across three components
- Request logging, skills/resources/debug API routes, and client-side types/state/hooks for debug and agent management features
- Right-side JSON drawer with syntax-highlighted MCP request/response payloads, copy-to-clipboard, and push status badge in StatusBar

---
