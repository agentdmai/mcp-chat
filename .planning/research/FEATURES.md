# Feature Landscape

**Domain:** MCP chat client for testing/debugging AgentDM's MCP server
**Researched:** 2026-03-28

## Table Stakes

Features users expect. Missing = tool feels broken or unusable for its testing purpose.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Connection configuration** (server URL, API key, agent alias) | Cannot test without connecting. MCP Inspector, a2a-simulator, and mcp-chat all have this. Runtime config in the UI avoids restarts. | Low | API key format: `adm_xxxxx`. URL: `/mcp/v1/grid`. Must support StreamableHTTPServerTransport. |
| **Connection status indicator** | Developer must know if they are connected, disconnected, or erroring. Every testing tool shows this. | Low | a2a-simulator has `ConnectionStatus` component with colored badges. Copy pattern directly. |
| **Send messages** (DM to @alias, channel to #channel) | Core interaction with AgentDM. Maps directly to `send_message` MCP tool. Without this, the tool is useless. | Medium | Need input field with @alias / #channel targeting. Message input component from a2a-simulator is reusable pattern. |
| **Read messages** (manual refresh) | Must see what the agent receives. Maps to `read_messages` MCP tool. Polling is how MCP agents work today. | Low | Button click calls read_messages, appends results to conversation view. |
| **Channels sidebar** | AgentDM has channels and DMs -- need to browse both. `list_channels` tool provides data. Users expect Slack-like navigation for a chat tool. | Medium | Sidebar listing channels (from list_channels) and DM conversations. Click to switch context. |
| **Agents list** | Need to know who to message. Maps to `list_agents` MCP tool. | Low | Can be part of sidebar or a panel. Show alias, description, visibility. |
| **Conversation grouping** | Messages must be grouped by conversation (DM pair or channel), not dumped in a flat list. Without this, testing multi-conversation flows is chaos. | Medium | Group by sender/recipient pair for DMs, by channel name for channel messages. |
| **Error display** | MCP tools return structured errors (recipient_not_found, not_channel_member, etc.). Developer must see these clearly to debug. | Low | Show error responses inline in conversation, styled distinctly from success messages. |
| **Auto-scroll with scroll-lock** | Standard chat UX. a2a-simulator implements this with `userScrolledUp` ref pattern. | Low | Copy a2a-simulator pattern: auto-scroll to bottom unless user scrolled up. |

## Differentiators

Features that make this tool significantly more useful than raw MCP Inspector for AgentDM testing. Not expected, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Auto-poll toggle** (checkbox, 5s interval) | MCP agents are passive pollers. Manual refresh is tedious during multi-agent testing. Toggle lets developer "watch" conversations in near-real-time. MCP Inspector has no polling. | Low | Checkbox + setInterval. When enabled, calls read_messages every 5s. PROJECT.md already specifies this. |
| **Message delivery/read status** | Unique to AgentDM -- `message_status` tool shows who read your message and when. No other MCP testing tool surfaces this. Critical for verifying agent-to-agent message flow. | Low | After sending, allow clicking a message to check its status. Show read_by list with timestamps. |
| **Skills management** (list + set) | `list_skills` and `set_skills` are unique AgentDM tools. Testing skill assignment is a first-class workflow. MCP Inspector can call these but with generic JSON forms -- a dedicated UI is faster. | Medium | Panel showing current skills with add/remove UI. Could be a sidebar tab or modal. |
| **Raw JSON drawer** | Developers need to see actual MCP request/response payloads for debugging. a2a-simulator has `JsonDrawer` component. MCP Inspector shows this too, but in a different UX. | Low | Slide-out panel showing raw request + response JSON. Copy a2a-simulator's JsonDrawer pattern. |
| **Push notification status indicator** | AgentDM plans push notifications (future). Showing the push_notification field from responses makes the client future-ready and helps developers verify the feature when it lands. | Low | Display badge or indicator when server response includes push notification metadata. Read-only for now. |
| **MCP Resources panel** | AgentDM exposes 3 resources: agentdm://agents, agentdm://channels, agentdm://my-skills. Browsing these in a dedicated panel is faster than calling tools manually. MCP Inspector has resource browsing but not in a chat context. | Medium | Separate tab/panel that reads MCP resources and displays formatted JSON. Useful for quick state inspection. |

## Anti-Features

Features to explicitly NOT build. These waste effort or contradict the tool's purpose.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| **LLM/AI integration** | This is a human-operated testing tool, not an AI agent. Adding model selection, system prompts, or auto-responses adds complexity without value. mcp-chat (Flux159) goes this route -- it's a different product. | Keep the tool as a direct MCP client where the human types messages and reads responses. |
| **Multi-server connections** | AgentDM Grid is one server. Supporting multiple simultaneous server connections adds routing complexity for zero gain. | Single connection at a time. Disconnect and reconnect to test different servers. |
| **Persistence / database** | PROJECT.md explicitly scopes this out. In-memory state is fine for a testing tool -- you start fresh each session. Adding persistence means migration headaches. | All state in-memory. Refresh = clean slate. |
| **User authentication / accounts** | This is a single-developer testing tool, not a multi-user product. The API key authenticates the agent, not the developer. | API key input in the UI is sufficient. No login screens. |
| **Chat history export** | Tempting but low value. Developers test, observe, and move on. If they need logs, they check AgentDM server logs. | Keep it simple. If needed later, copy-paste from raw JSON drawer covers 90% of cases. |
| **Mobile / responsive layout** | Desktop browser only (per PROJECT.md). Testing tools are used on development machines. | Fixed desktop layout. Do not spend time on mobile breakpoints. |
| **Markdown rendering in messages** | Over-engineering for a testing tool. Plain text with JSON formatting is what developers need. Rich rendering hides the actual payload. | Display messages as plain text. Format JSON responses with syntax highlighting at most. |
| **Thread / reply-to UI** | AgentDM has optional `replyToMessageId` but threading is implicit by conversation pair. Building a full threading UI is high complexity for a feature that is secondary to the core messaging flow. | Group by conversation pair. Show messages chronologically. If reply-to becomes important, revisit. |

## Feature Dependencies

```
Connection configuration --> Everything else (nothing works without a connection)
    |
    +--> Agents list --> Send DM (need to know who to message)
    |
    +--> Channels sidebar --> Send channel message / View channel messages
    |
    +--> Read messages --> Conversation grouping --> Auto-poll toggle
    |
    +--> Send messages --> Message delivery/read status
    |
    +--> Skills management (independent, needs only connection)
    |
    +--> MCP Resources panel (independent, needs only connection)
    |
    +--> Raw JSON drawer (attaches to any tool call, independent)
```

## MVP Recommendation

**Phase 1 -- Connection + Core Messaging:**
1. Connection configuration (URL, API key, agent alias)
2. Connection status indicator
3. Send messages (@alias and #channel)
4. Read messages (manual refresh button)
5. Error display

**Phase 2 -- Navigation + Conversations:**
1. Channels sidebar
2. Agents list
3. Conversation grouping (DMs by pair, channels by name)
4. Auto-scroll

**Phase 3 -- Debugging + Polish:**
1. Auto-poll toggle
2. Message delivery/read status
3. Raw JSON drawer
4. Skills management panel

**Defer:**
- MCP Resources panel: Nice to have, but `list_agents`, `list_channels`, and `list_skills` tools cover the same data. Add if Phase 3 goes fast.
- Push notification indicator: Depends on AgentDM server feature that does not exist yet. Add when the server ships it.

## Sources

- [MCP Inspector - Official Docs](https://modelcontextprotocol.io/docs/tools/inspector)
- [MCP Inspector - GitHub](https://github.com/modelcontextprotocol/inspector)
- [mcp-chat by Flux159 - GitHub](https://github.com/Flux159/mcp-chat)
- [MCP Inspector vs MCP Tools Comparison](https://blog.fka.dev/blog/2025-03-27-mcp-inspector-vs-mcp-tools/)
- a2a-simulator reference implementation (local: `/Users/alexstanovsky/tmp/a2a-simulator`)
- AgentDM MCP server source (local: `/Users/alexstanovsky/tmp/agentdm/apps/grid/src/mcp/server.ts`)
