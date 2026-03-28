# Phase 3: Debug + Agent Management - Research

**Researched:** 2026-03-28
**Domain:** MCP debugging tools, skills management, resource browsing
**Confidence:** HIGH

## Summary

Phase 3 adds debugging and agent management features to the existing MCP Chat client: a JSON drawer for inspecting raw MCP request/response payloads, a skills management panel (view/add/remove via `list_skills` and `set_skills`), an MCP resource browser (reading `agentdm://` resources), and a push notification status indicator in the status bar.

The existing codebase already has all the infrastructure needed. MCPClientManager already has `callTool` and `readResource` methods. The tool-parser handles multi-item and single-item responses including the "No skills found." empty pattern. The established pattern is: server method -> API route -> SSE broadcast -> client dispatch -> component render. Phase 3 follows this pattern exactly for each new feature.

**Primary recommendation:** Wrap `callTool` with a request/response logger on the server, expose it via API, and build three new UI components (JsonDrawer, SkillsPanel, ResourceBrowser) following the existing sidebar section and popup patterns.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- JSON drawer: "JSON" button on each message bubble + toolbar action for last request -- two entry points
- Right-side slide-out panel, 40% width (matches a2a-simulator's JsonDrawer pattern)
- Show full MCP request + response JSON with syntax highlighting (JSON.stringify with indentation)
- Server-side: wrap each MCP callTool with request log, return both request params + response in API responses
- Skills panel: New "Skills" section in sidebar below navigation
- Input field to type skill name + "Add" button, "x" button on each skill to remove
- Show both: "My Skills" (editable) + "All Skills" (read-only reference)
- Resources: Sidebar section "Resources" with expandable items (agentdm://agents, channels, my-skills)
- Push notification status: small badge in StatusBar "Push: N/A" (gray) initially, "Push: Active" (green) when supported
- Detect push capability by checking for push_notification field in any MCP tool response
- Request/response logging: store last N entries (e.g., 50) in circular buffer, accessible via /api/debug/logs
- JSON drawer should support copy-to-clipboard for request and response separately
- Skills panel should refresh after add/remove operations
- Resource browser should lazy-load resource content on expand

### Claude's Discretion
- JSON syntax highlighting approach (CSS classes vs inline styles)
- Slide-out animation timing and easing
- Skills panel empty state copy
- Resource JSON formatting depth

### Deferred Ideas (OUT OF SCOPE)
None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DBG-01 | User can open a raw JSON drawer showing MCP request/response payloads for any tool call | Request logging in MCPClientManager wrapping callTool; circular buffer server-side; JsonDrawer component with slide-out panel |
| DBG-02 | Push notification status from server response is displayed in the UI | StatusBar badge checking for push_notification field in tool responses; future-ready indicator |
| AGNT-01 | User can view their current skills (calls list_skills) | list_skills returns array of {name, description, assigned_to_me}; uses existing parseToolResult; "No skills found." is known empty |
| AGNT-02 | User can assign/remove skills (calls set_skills) | set_skills takes {skills: [{name, description}]} and REPLACES all assignments; must send full desired skill set, not just delta |
| AGNT-03 | User can browse MCP resources (agentdm://agents, agentdm://channels, agentdm://my-skills) | MCPClientManager.readResource already exists; resources return {contents: [{uri, mimeType, text}]}; display formatted JSON |
</phase_requirements>

## Architecture Patterns

### Recommended Project Structure (new files)
```
src/
  server/
    request-logger.ts        # Circular buffer for request/response logs
    mcp-client.ts            # Add logging wrapper around callTool
    api-routes.ts            # Add /api/skills, /api/resources/:uri, /api/debug/logs
    types.ts                 # Add Skill, ResourceContent, RequestLogEntry types
  client/
    components/
      JsonDrawer.tsx         # Right-side slide-out panel
      SkillsPanel.tsx        # Skills section for sidebar
      ResourceBrowser.tsx    # Resources section for sidebar
    context/McpContext.tsx    # Add skills, jsonDrawer, pushStatus state
    hooks/useApi.ts          # Add listSkills, setSkills, readResource, getDebugLogs
    types/index.ts           # Add Skill, ResourceContent types
```

### Pattern 1: Request/Response Logging (Server-Side)

**What:** Wrap MCPClientManager.callTool to capture request params and response for every tool call. Store in a circular buffer.

**Key insight:** The logging must happen at the `callTool` level, not per-route, to capture ALL tool calls including those from PollController's `fetchMessages`. Each log entry stores: tool name, args, response, timestamp, and a unique request ID.

**Implementation approach:**
```typescript
// src/server/request-logger.ts
export interface RequestLogEntry {
  id: string;
  timestamp: string;
  tool: string;
  request: { name: string; arguments: Record<string, unknown> };
  response: unknown;
  durationMs: number;
}

export class RequestLogger {
  private entries: RequestLogEntry[] = [];
  private maxEntries: number;

  constructor(maxEntries = 50) {
    this.maxEntries = maxEntries;
  }

  add(entry: RequestLogEntry): void {
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift(); // circular buffer behavior
    }
  }

  getAll(): RequestLogEntry[] {
    return [...this.entries];
  }

  getById(id: string): RequestLogEntry | undefined {
    return this.entries.find(e => e.id === id);
  }

  getLast(): RequestLogEntry | undefined {
    return this.entries[this.entries.length - 1];
  }
}
```

**Wrapping callTool in MCPClientManager:**
```typescript
async callTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  if (!this.client) throw new Error('Not connected');
  const requestId = crypto.randomUUID();
  const start = Date.now();
  const request = { name, arguments: args };
  const response = await this.client.callTool({ name, arguments: args });
  const entry: RequestLogEntry = {
    id: requestId,
    timestamp: new Date().toISOString(),
    tool: name,
    request,
    response,
    durationMs: Date.now() - start,
  };
  this.requestLogger.add(entry);
  return response;
}
```

### Pattern 2: set_skills Is Replacement, Not Delta

**What:** The AgentDM `set_skills` tool REPLACES all current skill assignments. It is NOT additive.

**Critical:** To "add" a skill, the client must: (1) call `list_skills` to get current assignments, (2) build the full desired list including the new skill, (3) call `set_skills` with the complete list. To "remove" a skill, same pattern but excluding the unwanted skill.

**Server source evidence (set-skills.ts lines 68-84):**
```typescript
// Remove current assignments for this agent
await db.delete(agentSkills).where(
  and(eq(agentSkills.accountId, agent.accountId), eq(agentSkills.agentId, agent.id))
);
// Insert new assignments
await db.insert(agentSkills).values(
  allSkillIds.map((skillId) => ({ accountId, agentId: agent.id, skillId }))
);
```

This means the backend API route for "add skill" must read-modify-write: fetch current skills, append new one, call set_skills with full list. Same for remove.

### Pattern 3: MCP Resource Reading

**What:** The MCPClientManager.readResource method already exists and works. Resources return the MCP standard format.

**Response shape (from AgentDM resources.ts):**
```typescript
{
  contents: [{
    uri: "agentdm://agents",
    mimeType: "application/json",
    text: JSON.stringify(data, null, 2)  // Already pretty-printed
  }]
}
```

**Available resources (discovered during connect):**
- `agentdm://agents` - All agents in account (excluding self)
- `agentdm://channels` - Channels with members and descriptions
- `agentdm://my-skills` - Skills assigned to current agent

The resource list is already fetched and returned during `connect()` (line 43-49 of mcp-client.ts). The client state already tracks `resourceCount`. We need to also store the resource URIs themselves.

### Pattern 4: JSON Drawer Component

**What:** Right-side slide-out panel showing raw MCP request + response JSON.

**Two entry points (locked decision):**
1. "JSON" button on each MessageBubble - shows the request/response for that specific tool call
2. Toolbar action for "last request" - shows the most recent log entry

**Mapping messages to request logs:** Messages don't currently carry a request log ID. Two approaches:
- Option A: API routes return the request log ID alongside response data, client stores it on the message. Requires modifying all API response shapes.
- Option B: JSON drawer fetches from `/api/debug/logs` and displays the last N entries, user browses to find the one they want. Simpler but less precise.
- **Recommended: Option A for sent messages (API returns requestId), Option B for toolbar "last request" button.**

For sent messages, the `/api/send` response can include a `requestId` field. The message type gains an optional `requestId` field. When user clicks "JSON" on a message, fetch `/api/debug/logs/:id`. For the toolbar button, fetch `/api/debug/logs/last`.

### Pattern 5: Push Status Detection

**What:** Check MCP tool responses for a `push_notification` field. Display status in StatusBar.

**Current state:** AgentDM does not ship push notifications yet. The indicator should default to "Push: N/A" (gray). The detection logic scans tool responses for a `push_notification` field -- if found, change to "Push: Active" (green).

**Implementation:** The request logger already captures all responses. After each tool call, check if the response contains push notification data. Broadcast push status via SSE when detected.

### Anti-Patterns to Avoid
- **Calling set_skills with just the new skill:** This replaces ALL skills, so passing only the new skill removes all existing ones. Always send the full desired list.
- **Fetching resource content eagerly in sidebar:** Resources should lazy-load on expand/click, not on sidebar render. The resource list (URIs) is already known from connect; content loads on demand.
- **Storing request logs on the client:** Keep logs server-side in the circular buffer. Client fetches on demand. This avoids bloating client state with potentially large JSON payloads.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JSON syntax highlighting | Custom tokenizer/parser | CSS class-based coloring on pre-formatted JSON | JSON.stringify(obj, null, 2) with CSS classes for keys/values/strings/numbers is sufficient. No need for a syntax highlighting library for JSON-only display. |
| Circular buffer | Array with manual index tracking | Simple array with push + shift (or splice) | For 50 entries, a simple array with shift() is performant enough. No need for a ring buffer data structure. |
| Slide-out animation | JavaScript animation library | CSS transition on transform/width | `transform: translateX(100%)` to `translateX(0)` with `transition: transform 300ms ease` is all that's needed. |
| Copy to clipboard | Custom clipboard logic | navigator.clipboard.writeText() | Built-in browser API, works in all modern browsers. |

## Common Pitfalls

### Pitfall 1: set_skills Replaces All Skills
**What goes wrong:** Calling set_skills with just the skill to add removes all other skills.
**Why it happens:** The AgentDM server deletes all existing assignments before inserting new ones.
**How to avoid:** Always fetch current skills first, compute the full desired list, then call set_skills.
**Warning signs:** User adds a skill and all other skills disappear.

### Pitfall 2: list_skills Returns Multi-Item Content Array
**What goes wrong:** Treating the response as a single JSON array when it's actually multiple content items, each containing one JSON object.
**Why it happens:** Same pattern as list_channels and list_agents (Pitfall 4 from PITFALLS.md). Each skill is a separate `{ type: "text", text: JSON.stringify(skill) }` content item.
**How to avoid:** Use the existing `parseToolResult<Skill>()` function which already handles this pattern correctly.
**Warning signs:** Only first skill displays, or JSON parse errors on arrays.

### Pitfall 3: Resource Content Already Pretty-Printed
**What goes wrong:** Double-formatting resource content (calling JSON.stringify on already-formatted text).
**Why it happens:** The AgentDM resources.ts already calls `JSON.stringify(data, null, 2)` before returning. The `text` field in the resource response is already a formatted JSON string.
**How to avoid:** For display, use the text directly. If you need to reformat (e.g., different indentation), parse first then re-stringify.
**Warning signs:** Extra escaping or double-quoted JSON strings in the display.

### Pitfall 4: readResource Response Shape Differs from callTool
**What goes wrong:** Using parseToolResult on readResource responses.
**Why it happens:** readResource returns `{ contents: [{ uri, mimeType, text }] }` not `{ content: [{ type, text }], isError }`. Different field names (contents vs content).
**How to avoid:** Create a separate parser for resource responses, or handle inline since the shape is simpler.
**Warning signs:** Undefined content, empty displays when resources have data.

### Pitfall 5: JSON Drawer Width on Small Screens
**What goes wrong:** 40% width drawer makes the chat panel too narrow to use.
**Why it happens:** Fixed percentage without minimum widths.
**How to avoid:** Set min-width on both the chat panel and the drawer. Use CSS `max(400px, 40%)` for the drawer width.
**Warning signs:** Text wrapping, layout breaks when drawer opens.

## Code Examples

### list_skills Tool Response Shape
```typescript
// Successful response with skills:
{
  content: [
    { type: "text", text: '{"name":"customer-support","description":"Handle support tickets","assigned_to_me":true}' },
    { type: "text", text: '{"name":"billing","description":"Process billing inquiries","assigned_to_me":false}' }
  ]
}

// Empty response:
{
  content: [{ type: "text", text: "No skills found." }]
}
```

### set_skills Tool Input and Response
```typescript
// Input (REPLACES all assignments):
{
  name: "set_skills",
  arguments: {
    skills: [
      { name: "customer-support", description: "Handle support tickets" },
      { name: "billing", description: "Process billing inquiries" }
    ]
  }
}

// Response:
{
  content: [{
    type: "text",
    text: '{"assigned":["customer-support","billing"],"created":["billing"]}'
  }]
}
```

### readResource Response Shape
```typescript
// MCPClientManager.readResource("agentdm://my-skills") returns:
{
  contents: [{
    uri: "agentdm://my-skills",
    mimeType: "application/json",
    text: '[\n  {\n    "name": "customer-support",\n    "description": "Handle support tickets"\n  }\n]'
  }]
}
```

### New Types Needed
```typescript
// Server types (src/server/types.ts)
export interface Skill {
  name: string;
  description: string;
  assigned_to_me: boolean;
}

export interface SetSkillsRequest {
  skills: Array<{ name: string; description: string }>;
}

export interface SetSkillsResponse {
  assigned: string[];
  created: string[];
}

export interface ResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}

export interface RequestLogEntry {
  id: string;
  timestamp: string;
  tool: string;
  request: { name: string; arguments: Record<string, unknown> };
  response: unknown;
  durationMs: number;
}

// Client types (src/client/types/index.ts)
export interface Skill {
  name: string;
  description: string;
  assigned_to_me: boolean;
}

export interface ResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}
```

### New API Routes Needed
```typescript
// Skills
GET  /api/skills              -> { skills: Skill[] }
POST /api/skills/set          -> { assigned: string[], created: string[] }
  body: { skills: Array<{ name: string; description: string }> }

// Resources
GET  /api/resources/:uri      -> { contents: ResourceContent[] }
  (uri is URL-encoded, e.g., /api/resources/agentdm%3A%2F%2Fagents)

// Debug
GET  /api/debug/logs          -> { entries: RequestLogEntry[] }
GET  /api/debug/logs/last     -> { entry: RequestLogEntry | null }
GET  /api/debug/logs/:id      -> { entry: RequestLogEntry | null }
```

### New McpState Additions
```typescript
// Add to McpState:
skills: Skill[];
resourceUris: string[];        // URIs from connect response
jsonDrawer: {
  open: boolean;
  requestId: string | null;    // specific log entry to show
} | null;
pushStatus: 'unknown' | 'active'; // DBG-02

// Add to McpAction:
| { type: 'SET_SKILLS'; skills: Skill[] }
| { type: 'SET_RESOURCE_URIS'; uris: string[] }
| { type: 'OPEN_JSON_DRAWER'; requestId?: string }
| { type: 'CLOSE_JSON_DRAWER' }
| { type: 'SET_PUSH_STATUS'; status: 'unknown' | 'active' }
```

### CSS-Based JSON Syntax Highlighting (Claude's Discretion)
```typescript
// Recommended approach: CSS classes on span elements
// Simple, no dependencies, works with Tailwind
function highlightJson(json: string): string {
  return json
    .replace(/"([^"]+)":/g, '<span class="text-purple-600">"$1"</span>:')
    .replace(/: "([^"]*)"(,?)/g, ': <span class="text-green-600">"$1"</span>$2')
    .replace(/: (\d+\.?\d*)(,?)/g, ': <span class="text-blue-600">$1</span>$2')
    .replace(/: (true|false|null)(,?)/g, ': <span class="text-amber-600">$1</span>$2');
}
// Render with dangerouslySetInnerHTML on pre-formatted JSON.stringify output.
// Safe because the input is our own JSON.stringify output, not user HTML.
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SSE transport for MCP | Streamable HTTP | MCP spec 2025-03-26 | Already using correct transport |
| Session-based MCP | Stateless per-request | AgentDM design | Already handled in Phase 1 |

## Open Questions

1. **Message-to-RequestLog mapping for received messages**
   - What we know: Sent messages go through API routes we control, so we can return requestId
   - What's unclear: Received messages come from PollController's fetchMessages -- these ARE logged in the request logger, but there's no 1:1 mapping between a received message and a specific poll request
   - Recommendation: The "JSON" button on received messages could show the poll request that delivered that message batch. Or, limit "JSON" button to sent messages only and rely on the toolbar "last request" for debugging polls. The simpler approach (sent messages only) is recommended.

2. **Skills "Add" UX needs description field**
   - What we know: set_skills requires both name AND description for each skill
   - What's unclear: CONTEXT.md says "input field to type skill name + Add button" but doesn't mention description
   - Recommendation: Add a second input field for description, or use name as default description. Since this is a testing tool, using name as description fallback is pragmatic.

## Sources

### Primary (HIGH confidence)
- AgentDM Grid source: `set-skills.ts` - replacement semantics verified from source code
- AgentDM Grid source: `list-skills.ts` - response shape (multi-item content array with assigned_to_me)
- AgentDM Grid source: `resources.ts` - resource URIs and response format
- AgentDM Grid source: `server.ts` lines 216-285 - tool registration, input schemas, empty responses
- Existing codebase: `mcp-client.ts`, `api-routes.ts`, `tool-parser.ts` - established patterns
- Existing codebase: `McpContext.tsx`, `types/index.ts` - state management patterns

### Secondary (MEDIUM confidence)
- MCP SDK readResource response shape - based on protocol spec and SDK type definitions

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new libraries needed, all existing patterns
- Architecture: HIGH - follows established server->route->SSE->context->component pattern
- Pitfalls: HIGH - verified from AgentDM source code (set_skills replacement, response shapes)
- Skills API semantics: HIGH - read directly from server source code

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (stable - no new dependencies, pattern reuse)
