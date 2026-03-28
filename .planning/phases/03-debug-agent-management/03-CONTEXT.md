# Phase 3: Debug + Agent Management - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver debugging and agent management features that complete the toolkit: raw JSON drawer for inspecting MCP request/response payloads, skills management panel (view/add/remove), MCP resource browser, and push notification status indicator. These features make the tool significantly better than raw MCP Inspector for AgentDM testing.

</domain>

<decisions>
## Implementation Decisions

### Raw JSON Drawer
- "JSON" button on each message bubble + toolbar action for last request — two entry points
- Right-side slide-out panel, 40% width (matches a2a-simulator's JsonDrawer pattern)
- Show full MCP request + response JSON with syntax highlighting (JSON.stringify with indentation)
- Server-side: wrap each MCP callTool with request log, return both request params + response in API responses

### Skills Management Panel
- New "Skills" section in sidebar below navigation — consistent with sidebar pattern
- Input field to type skill name + "Add" button, "×" button on each skill to remove
- Show both: "My Skills" (editable) + "All Skills" (read-only reference) — leverages list_skills and set_skills

### MCP Resources & Push Status
- Sidebar section "Resources" with expandable items (agentdm://agents, channels, my-skills) — click to view formatted JSON in main area
- Push notification status: small badge in StatusBar "Push: N/A" (gray) initially, "Push: Active" (green) when supported
- Detect push capability by checking for push_notification field in any MCP tool response

### Claude's Discretion
- JSON syntax highlighting approach (CSS classes vs inline styles)
- Slide-out animation timing and easing
- Skills panel empty state copy
- Resource JSON formatting depth

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- src/client/components/MessageStatusPopup.tsx — popup pattern reusable for JSON drawer trigger
- src/client/components/Sidebar.tsx — sidebar container, add new sections
- src/client/components/StatusBar.tsx — status bar, add push indicator
- src/server/mcp-client.ts — MCPClientManager, add readResource method + request logging
- src/server/api-routes.ts — add resource and skills endpoints

### Established Patterns
- Server: MCPClientManager methods → API routes → SSE broadcast
- Client: useApi methods → dispatch to McpContext → render in components
- Sidebar sections: header + list pattern (ChannelList, AgentList)

### Integration Points
- JSON drawer: new component, triggered from MessageBubble and ChatToolbar
- Skills panel: new SkillsPanel component in Sidebar
- Resources: new ResourceBrowser component in Sidebar + main area display
- Push status: extend StatusBar component
- Request logging: middleware in MCPClientManager wrapping callTool

</code_context>

<specifics>
## Specific Ideas

- Request/response logging should store the last N entries (e.g., 50) in a circular buffer on the server, accessible via /api/debug/logs
- JSON drawer should support copy-to-clipboard for request and response separately
- Skills panel should refresh after add/remove operations
- Resource browser should lazy-load resource content on expand (not on sidebar render)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>
