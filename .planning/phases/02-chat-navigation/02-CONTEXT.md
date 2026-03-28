# Phase 2: Chat + Navigation - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the complete chat experience: sidebar navigation with channels and agents lists, conversation view with message grouping, message input that auto-targets based on active conversation, manual refresh + auto-poll toggle, optimistic message sending, and inline error display. This is the core product value — browsing, sending, and receiving messages in a Slack-like UI.

</domain>

<decisions>
## Implementation Decisions

### Sidebar Layout & Navigation
- Two sections in sidebar: "Channels" header with channel list, "Agents" header with agent list — Slack-like grouping
- Active conversation highlighted with bg-blue-50 background
- Connection panel stays at top of sidebar, navigation sections appear below (only when connected)
- No unread count badges in v1 — polling-based inbox doesn't track per-conversation unread reliably

### Message Input & Sending
- Auto-detect target from active conversation — channel selected sends to #channel, agent selected sends to @alias, no manual prefix
- Single-line input with Send button, Enter to send (matches a2a-simulator MessageInput pattern)
- Optimistic message display — add to conversation immediately with "sending" state, update on server confirmation
- Send errors shown inline below the failed message with red styling and retry option

### Polling & Message Display
- Refresh button and auto-poll toggle checkbox in top-right toolbar of chat area
- Group messages server-side: by channel field (channels) or sender alias (DMs), store in Map<conversationKey, Message[]>
- Auto-scroll to bottom unless user scrolled up (copy a2a-simulator userScrolledUp ref), show "New messages" pill to jump down
- Message delivery status (MSG-05): click sent message to see status popup with delivered/read_by timestamps — detail on demand

### Claude's Discretion
- Exact conversation key format for the Map
- Polling serialization strategy (mutex vs queue) to prevent destructive read races
- Message bubble styling (user vs agent differentiation)
- "New messages" pill animation and positioning

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- src/server/mcp-client.ts — MCPClientManager already has connect/disconnect, needs send_message, read_messages, list_channels, list_agents, message_status tool calls added
- src/server/api-routes.ts — has /api/connect, /api/disconnect, /api/events, /api/health; needs new routes for send, read, list channels/agents, status
- src/server/sse-bridge.ts — SSEBridge already broadcasts connection-status events, can broadcast new-messages events
- src/client/context/McpContext.tsx — McpProvider with useReducer, needs new actions for messages, conversations, channels, agents
- src/client/hooks/useApi.ts — has connect/disconnect, needs send, refresh, listChannels, listAgents
- src/client/components/ConfigPanel.tsx — connection form, sidebar location established

### Established Patterns
- Server: Express routes call MCPClientManager methods, broadcast results via SSEBridge
- Client: useApi calls fetch, dispatches actions to McpContext reducer
- SSE: useSSE hook dispatches events, McpContext handles state updates
- UI: Tailwind utility classes, w-80 sidebar, flex layout

### Integration Points
- New API routes (/api/send, /api/messages, /api/channels, /api/agents, /api/message-status) added to api-routes.ts
- New MCPClientManager methods (sendMessage, readMessages, listChannels, listAgents, messageStatus)
- McpContext state expanded with conversations Map, channels array, agents array, active conversation
- Sidebar components (ChannelList, AgentList) added below ConfigPanel in App.tsx sidebar
- Chat area (ChatPanel, MessageInput, MessageBubble) added as main content area in App.tsx

</code_context>

<specifics>
## Specific Ideas

- Polling must serialize all read_messages calls (manual refresh + auto-poll) through a single queue to prevent destructive read races (research pitfall: cursor advances on every call)
- Messages from read_messages must be stored in append-only store before rendering (research pitfall: lost messages if client fails to store)
- Auto-poll checkbox should be clearly labeled "Auto-refresh (5s)" with visual indication when active
- Message delivery status popup triggered by clicking own sent messages only (not received messages)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>
