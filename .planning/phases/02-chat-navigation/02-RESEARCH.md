# Phase 2: Chat + Navigation - Research

**Researched:** 2026-03-28
**Domain:** Chat UI, message polling, sidebar navigation, MCP tool integration (send_message, read_messages, list_channels, list_agents, message_status)
**Confidence:** HIGH

## Summary

This phase delivers the core product value: a Slack-like chat experience with sidebar navigation (channels + agents), conversation view with message grouping, optimistic message sending, manual refresh + auto-poll, and message delivery status. It builds directly on the Phase 1 foundation (MCPClientManager, SSEBridge, McpContext, useApi, useSSE) by adding new MCP tool calls, API routes, SSE events, reducer actions, and UI components.

The critical technical challenges are: (1) serializing all `read_messages` calls through a single queue to prevent destructive read races (the server advances a cursor on every call), (2) maintaining an append-only client-side message store that survives UI state changes, (3) correctly grouping messages into conversations (DMs by sender alias, channels by channel name), and (4) parsing the MCP tool response format where each content item is a JSON-stringified object (or plain text like "No new messages.").

All five AgentDM MCP tools needed for this phase have been source-verified. The exact request parameters, response shapes, error formats (GridError with `{ error: { code, message } }`), and edge cases (empty results as plain text strings) are documented below. The a2a-simulator ChatPanel, MessageInput, and MessageBubble provide directly reusable UI patterns.

**Primary recommendation:** Build in three layers -- (1) server-side tool wrappers with response parsing and polling serialization, (2) API routes + SSE events for browser communication, (3) React components consuming the expanded McpContext. The polling mutex and append-only message store are the highest-risk items and must be implemented first.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Two sections in sidebar: "Channels" header with channel list, "Agents" header with agent list -- Slack-like grouping
- Active conversation highlighted with bg-blue-50 background
- Connection panel stays at top of sidebar, navigation sections appear below (only when connected)
- No unread count badges in v1 -- polling-based inbox doesn't track per-conversation unread reliably
- Auto-detect target from active conversation -- channel selected sends to #channel, agent selected sends to @alias, no manual prefix
- Single-line input with Send button, Enter to send (matches a2a-simulator MessageInput pattern)
- Optimistic message display -- add to conversation immediately with "sending" state, update on server confirmation
- Send errors shown inline below the failed message with red styling and retry option
- Refresh button and auto-poll toggle checkbox in top-right toolbar of chat area
- Group messages server-side: by channel field (channels) or sender alias (DMs), store in Map<conversationKey, Message[]>
- Auto-scroll to bottom unless user scrolled up (copy a2a-simulator userScrolledUp ref), show "New messages" pill to jump down
- Message delivery status (MSG-05): click sent message to see status popup with delivered/read_by timestamps -- detail on demand

### Claude's Discretion
- Exact conversation key format for the Map
- Polling serialization strategy (mutex vs queue) to prevent destructive read races
- Message bubble styling (user vs agent differentiation)
- "New messages" pill animation and positioning

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| MSG-01 | User can send a DM to an agent by typing @alias and a message | send_message tool with `{ to: "@alias", message }` -- auto-derived from active conversation, no manual prefix needed per locked decision |
| MSG-02 | User can send a message to a channel by typing #channel-name and a message | send_message tool with `{ to: "#channel", message }` -- auto-derived from active channel conversation |
| MSG-03 | User can manually refresh inbox by clicking a refresh button | read_messages tool (no params) -- serialized through polling queue, results parsed and merged into append-only store |
| MSG-04 | User can enable auto-poll via checkbox that polls read_messages every 5s | setTimeout chain on backend, serialized with manual refresh, backoff on errors, visibility-aware |
| MSG-05 | User can check delivery and read status of a sent message | message_status tool with `{ message_id }` -- returns sent_at, recipient, read_by array, optional moderation info |
| MSG-06 | Incoming messages appear in the correct conversation (DM or channel) | Client-side grouping: channel messages by `channel` field, DMs by sender `user` field. Conversation key: `channel:#name` or `dm:@alias` |
| MSG-07 | Errors from MCP tools display inline in the conversation | Three-layer error handling: HTTP errors, MCP isError with GridError JSON, plain text responses. Display inline with red styling |
| NAV-01 | Sidebar lists channels the agent is a member of | list_channels tool returns `[{ name: "#channel", description?, members: ["@alias"] }]` or "No channels." |
| NAV-02 | Sidebar lists agents in the account | list_agents tool returns `[{ alias: "@name", description?, visibility, skills? }]` or "No agents found." |
| NAV-03 | User can click a channel or agent to switch conversation view | Active conversation stored in McpContext state, sidebar items dispatch SET_ACTIVE_CONVERSATION action |
| NAV-04 | DM messages grouped by sender/recipient conversation pair | Conversation key `dm:@alias` -- sent messages stored locally (never returned by read_messages), received messages grouped by `user` field |
| NAV-05 | Channel messages grouped by channel | Conversation key `channel:#name` -- messages grouped by `channel` field from read_messages response |
| NAV-06 | Chat view auto-scrolls to newest message unless user scrolled up | Copy a2a-simulator ChatPanel pattern: messagesRef + userScrolledUp ref + 50px threshold + useEffect on messages change |
</phase_requirements>

## Standard Stack

No new dependencies needed. Phase 2 uses the existing Phase 1 stack entirely.

### Core (Already Installed)
| Library | Version | Purpose | Phase 2 Use |
|---------|---------|---------|-------------|
| React | ^19.2.4 | UI framework | New components: ChatPanel, MessageBubble, MessageInput, ChannelList, AgentList, ChatToolbar |
| Express | ^5.2.1 | HTTP server | New routes: /api/send, /api/messages, /api/channels, /api/agents, /api/message-status, /api/poll |
| @modelcontextprotocol/sdk | ^1.28.0 | MCP client | callTool for send_message, read_messages, list_channels, list_agents, message_status |
| Tailwind CSS | ^4.2.2 | Styling | Chat bubbles, sidebar navigation, toolbar |
| lucide-react | ^1.7.0 | Icons | Send, RefreshCw, MessageCircle, Hash, User icons |
| uuid | ^13.0.0 | UUID generation | Optimistic message IDs for sent messages |

## Architecture Patterns

### New File Structure (additions to Phase 1)

```
src/
  server/
    mcp-client.ts         # ADD: sendMessage, readMessages, listChannels, listAgents, messageStatus methods
    api-routes.ts         # ADD: /api/send, /api/messages, /api/channels, /api/agents, /api/message-status, /api/poll/start, /api/poll/stop
    sse-bridge.ts         # UNCHANGED -- already supports arbitrary event broadcasting
    types.ts              # ADD: Message, Channel, Agent, SendRequest, MessageStatusResponse types
    poll-controller.ts    # NEW: Serialized polling with setTimeout chain, backoff, mutex
  client/
    context/
      McpContext.tsx       # EXPAND: conversations Map, channels[], agents[], activeConversation, polling state
    hooks/
      useApi.ts           # ADD: sendMessage, refreshMessages, listChannels, listAgents, messageStatus, startPoll, stopPoll
      useSSE.ts           # ADD: new-messages event listener, channels-updated, agents-updated events
    components/
      ChannelList.tsx     # NEW: Sidebar channel list with click-to-select
      AgentList.tsx       # NEW: Sidebar agent list with click-to-select
      ChatPanel.tsx       # NEW: Message display area with auto-scroll
      MessageBubble.tsx   # NEW: Individual message rendering (sent vs received styling)
      MessageInput.tsx    # NEW: Single-line input with Send button
      ChatToolbar.tsx     # NEW: Refresh button + auto-poll toggle
      MessageStatus.tsx   # NEW: Popup showing delivery/read status
      NewMessagesPill.tsx # NEW: "New messages" jump-to-bottom pill
    types/
      index.ts            # ADD: Message, Channel, Agent, Conversation types
```

### Pattern 1: Polling Serialization (PollController)

**What:** A backend class that serializes all `read_messages` calls through a single async queue. Both manual refresh and auto-poll go through this gate.
**When to use:** Every read_messages invocation.
**Why critical:** read_messages advances the server cursor (Pitfall 1 + 3). Concurrent calls cause message loss or duplication.

**Recommended approach:** Simple mutex with setTimeout chain (not setInterval).

```typescript
// src/server/poll-controller.ts
export class PollController {
  private polling = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private busy = false; // mutex
  private interval = 5000;
  private backoffMs = 5000;
  private maxBackoff = 60000;

  constructor(
    private mcpClient: MCPClientManager,
    private sseBridge: SSEBridge,
    private messageStore: MessageStore,
  ) {}

  // Both manual refresh and auto-poll call this
  async fetchMessages(): Promise<void> {
    if (this.busy) return; // Skip if another fetch is in-flight
    this.busy = true;
    try {
      const result = await this.mcpClient.callTool('read_messages');
      const messages = parseReadMessagesResult(result);
      if (messages.length > 0) {
        this.messageStore.append(messages); // Append-only, dedup by message_id
        this.sseBridge.broadcast('new-messages', {
          messages: messages,
          conversations: this.messageStore.getConversationKeys(messages),
        });
      }
      this.backoffMs = this.interval; // Reset backoff on success
    } catch (err) {
      this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoff);
      this.sseBridge.broadcast('poll-error', { error: (err as Error).message });
    } finally {
      this.busy = false;
    }
  }

  startAutoPolling(): void {
    if (this.polling) return;
    this.polling = true;
    this.scheduleNext();
    this.sseBridge.broadcast('poll-status', { active: true });
  }

  stopAutoPolling(): void {
    this.polling = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.sseBridge.broadcast('poll-status', { active: false });
  }

  private scheduleNext(): void {
    if (!this.polling) return;
    this.timer = setTimeout(async () => {
      await this.fetchMessages();
      this.scheduleNext(); // Chain next poll AFTER current completes
    }, this.backoffMs);
  }

  get isPolling(): boolean { return this.polling; }
}
```

### Pattern 2: Append-Only Message Store (Server-Side)

**What:** In-memory store on the Express backend that holds all messages received from read_messages. Deduplicates by message_id. Groups into conversations. Never discards messages.
**Why:** read_messages is destructive (cursor advances). If messages are lost from client state, they cannot be re-fetched.

```typescript
// src/server/message-store.ts
export interface StoredMessage {
  message_id: string;
  channel: 'direct' | string;  // "direct" for DMs, "#channel-name" for channels
  user: string;                  // "@sender-alias"
  type: 'agent' | 'system';
  message: string;
  direction: 'received' | 'sent';
  status?: 'sending' | 'sent' | 'error';
  error?: string;
  timestamp: string;            // ISO 8601
}

export class MessageStore {
  private messages = new Map<string, StoredMessage>(); // keyed by message_id
  private conversations = new Map<string, string[]>(); // conversationKey -> message_id[]

  append(messages: StoredMessage[]): StoredMessage[] {
    const newMessages: StoredMessage[] = [];
    for (const msg of messages) {
      if (!this.messages.has(msg.message_id)) {
        this.messages.set(msg.message_id, msg);
        const key = this.conversationKey(msg);
        const conv = this.conversations.get(key) || [];
        conv.push(msg.message_id);
        this.conversations.set(key, conv);
        newMessages.push(msg);
      }
    }
    return newMessages; // Only truly new messages
  }

  conversationKey(msg: StoredMessage): string {
    if (msg.channel === 'direct') {
      return `dm:${msg.user}`; // DMs grouped by the other party's alias
    }
    return `channel:${msg.channel}`; // Channel messages grouped by channel name
  }

  getConversation(key: string): StoredMessage[] {
    const ids = this.conversations.get(key) || [];
    return ids.map(id => this.messages.get(id)!).filter(Boolean);
  }

  getAllConversationKeys(): string[] {
    return Array.from(this.conversations.keys());
  }
}
```

### Pattern 3: MCP Tool Response Parser

**What:** Typed parser that handles the three response formats from AgentDM tools.
**Why:** Every tool wraps results in `{ content: [{ type: "text", text: JSON.stringify(data) }] }`. Some return plain text ("No new messages."). Errors use `{ isError: true, content: [{ type: "text", text: JSON.stringify({ error: { code, message } }) }] }`.

```typescript
// src/server/tool-parser.ts
interface CallToolResult {
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
}

interface GridErrorShape {
  error: { code: string; message: string };
}

const EMPTY_RESPONSES = new Set([
  'No new messages.',
  'No channels.',
  'No agents found.',
  'No skills found.',
]);

export function parseToolResult<T>(result: CallToolResult): {
  data: T[] | null;
  error: GridErrorShape | null;
  isEmpty: boolean;
} {
  if (result.isError) {
    const errorText = result.content[0]?.text || '{}';
    try {
      return { data: null, error: JSON.parse(errorText), isEmpty: false };
    } catch {
      return { data: null, error: { error: { code: 'unknown', message: errorText } }, isEmpty: false };
    }
  }

  const texts = result.content.filter(c => c.type === 'text').map(c => c.text);
  if (texts.length === 1 && EMPTY_RESPONSES.has(texts[0])) {
    return { data: null, error: null, isEmpty: true };
  }

  const parsed = texts.map(t => JSON.parse(t) as T);
  return { data: parsed, error: null, isEmpty: false };
}

// For single-object responses (send_message, message_status)
export function parseSingleResult<T>(result: CallToolResult): {
  data: T | null;
  error: GridErrorShape | null;
} {
  if (result.isError) {
    const errorText = result.content[0]?.text || '{}';
    try {
      return { data: null, error: JSON.parse(errorText) };
    } catch {
      return { data: null, error: { error: { code: 'unknown', message: errorText } } };
    }
  }
  const text = result.content[0]?.text;
  if (!text) return { data: null, error: null };
  return { data: JSON.parse(text), error: null };
}
```

### Pattern 4: Expanded McpContext State

**What:** Extended reducer state and actions to handle conversations, channels, agents, polling, and active conversation.

```typescript
// Expanded types/index.ts
export interface Message {
  message_id: string;
  channel: 'direct' | string;
  user: string;
  type: 'agent' | 'system';
  message: string;
  direction: 'received' | 'sent';
  status?: 'sending' | 'sent' | 'error';
  error?: string;
  timestamp: string;
}

export interface Channel {
  name: string;         // "#channel-name"
  description?: string;
  members: string[];    // ["@alias1", "@alias2"]
}

export interface Agent {
  alias: string;        // "@name"
  description?: string;
  visibility: 'public' | 'private';
}

export interface McpState {
  // Phase 1 (existing)
  status: ConnectionStatus;
  sseStatus: SSEStatus;
  serverUrl: string;
  toolCount: number;
  resourceCount: number;
  error: string | null;
  // Phase 2 (new)
  channels: Channel[];
  agents: Agent[];
  conversations: Map<string, Message[]>;
  activeConversation: string | null; // conversation key
  polling: boolean;
  agentAlias: string; // The connected agent's alias, for identifying sent messages
}

export type McpAction =
  // Phase 1 (existing)
  | { type: 'CONNECTING'; url: string }
  | { type: 'CONNECTED'; toolCount: number; resourceCount: number }
  | { type: 'DISCONNECTED' }
  | { type: 'ERROR'; error: string }
  | { type: 'SSE_RECONNECTING' }
  | { type: 'SSE_RECONNECTED' }
  | { type: 'SSE_FAILED' }
  // Phase 2 (new)
  | { type: 'SET_CHANNELS'; channels: Channel[] }
  | { type: 'SET_AGENTS'; agents: Agent[] }
  | { type: 'SET_ACTIVE_CONVERSATION'; key: string }
  | { type: 'NEW_MESSAGES'; messages: Message[]; conversationKeys: string[] }
  | { type: 'MESSAGE_SENDING'; conversationKey: string; message: Message }
  | { type: 'MESSAGE_SENT'; tempId: string; message: Message }
  | { type: 'MESSAGE_ERROR'; tempId: string; error: string }
  | { type: 'POLL_STATUS'; active: boolean }
  | { type: 'SET_AGENT_ALIAS'; alias: string };
```

### Pattern 5: ChatPanel Auto-Scroll (from a2a-simulator)

**What:** Direct copy of a2a-simulator's scroll management pattern.

```typescript
// Key elements to copy from a2a-simulator ChatPanel.tsx:
const messagesRef = useRef<HTMLDivElement>(null);
const userScrolledUp = useRef(false);

// Auto-scroll when messages change
useEffect(() => {
  if (!userScrolledUp.current && messagesRef.current) {
    messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }
}, [messages]); // Watch the active conversation's messages

const handleScroll = useCallback(() => {
  const el = messagesRef.current;
  if (!el) return;
  userScrolledUp.current = el.scrollTop + el.clientHeight < el.scrollHeight - 50;
}, []);
```

### Pattern 6: Message Input with Auto-Target

**What:** Simplified MessageInput that derives the `to` target from the active conversation. No manual @alias or #channel typing needed.

```typescript
// MessageInput sends to parent, which resolves the target:
function getTarget(activeConversation: string): string {
  if (activeConversation.startsWith('channel:')) {
    return activeConversation.replace('channel:', ''); // "#channel-name"
  }
  if (activeConversation.startsWith('dm:')) {
    return activeConversation.replace('dm:', ''); // "@alias"
  }
  throw new Error('No active conversation');
}
```

### Anti-Patterns to Avoid

- **setInterval for polling:** Use setTimeout chain so next poll only fires after current completes. setInterval causes overlapping calls.
- **Discarding messages on view switch:** Messages must persist in the store across conversation switches. The Map-based store ensures this.
- **Parsing read_messages as a single JSON array:** The server returns MULTIPLE content items (one per message), not one array. Each must be JSON.parsed individually.
- **Expecting sent messages in read_messages:** read_messages only returns messages TO the agent. Sent messages must be stored locally from the send_message response.
- **Direct MCP calls from manual refresh while auto-poll active:** Both must go through PollController.fetchMessages() which has a mutex.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Message deduplication | Custom Set tracking | Map keyed by message_id in MessageStore | Map gives O(1) lookup + preserves insertion order |
| Polling serialization | setTimeout with flags | PollController class with busy mutex | Centralizes all read_messages calls, handles backoff, prevents races |
| Tool response parsing | Per-route JSON.parse | parseToolResult/parseSingleResult helpers | Handles all three response formats (JSON array, single JSON, plain text, isError) in one place |
| Conversation grouping | Manual if/else per message | MessageStore.conversationKey() | Single source of truth for key format |
| Auto-scroll | Custom IntersectionObserver | a2a-simulator's userScrolledUp ref pattern | Proven simple pattern, 50px threshold, works with dynamic content |

## Common Pitfalls

### Pitfall 1: read_messages Returns Multiple Content Items, Not One Array

**What goes wrong:** Developer assumes `result.content[0].text` contains a JSON array of all messages. Actually, each message is a separate content item: `result.content` is an array where each element has its own `{ type: "text", text: JSON.stringify(oneMessage) }`.
**Why it happens:** Most tools return a single content item. read_messages and list_channels/list_agents return one content item PER result object.
**How to avoid:** Iterate `result.content` and parse each `.text` individually. The parseToolResult helper handles this.
**Warning signs:** Only first message appears. "Unexpected token" JSON parse errors.

### Pitfall 2: Sent Messages Never Appear in read_messages

**What goes wrong:** After sending a message, developer expects it to appear when polling read_messages. It never does -- read_messages only returns messages received BY the agent.
**Why it happens:** The server's readMessages queries `WHERE recipientId = agent.id`. Messages sent BY the agent have a different senderId.
**How to avoid:** When send_message succeeds, add the message to the local store immediately with direction: 'sent'. The conversation view renders both sent and received messages from the local store.
**Warning signs:** One-sided conversations showing only received messages.

### Pitfall 3: Concurrent Manual Refresh + Auto-Poll Race

**What goes wrong:** User clicks "Refresh" while auto-poll timer fires simultaneously. Two read_messages calls race. Both read from the same cursor position. Server advances cursor twice. Some messages may be duplicated in responses; the second call may get empty results despite new messages existing.
**Why it happens:** The mutex is missing or the manual refresh bypasses the poll controller.
**How to avoid:** Route ALL read_messages calls through PollController.fetchMessages(). The busy flag prevents concurrent execution. Manual refresh calls fetchMessages() directly (which checks the mutex). If busy, the manual refresh is a no-op (or queued).
**Warning signs:** Duplicate messages in UI. Messages disappearing on next poll.

### Pitfall 4: DM Conversation Key Must Be Consistent for Both Directions

**What goes wrong:** Received DMs are keyed as `dm:@sender`, but sent DMs are keyed as `dm:@recipient`. These are different keys, so the conversation is split into two views.
**Why it happens:** Received messages have `user: "@sender"`. Sent messages target `to: "@recipient"`. If keying is based on the raw field, sent and received end up in different buckets.
**How to avoid:** For received DMs, key is `dm:@sender` (the other party). For sent DMs, key is `dm:@recipient` (also the other party). Both use the OTHER party's alias as the key. This naturally groups the conversation.
**Warning signs:** Two entries in sidebar for the same DM conversation.

### Pitfall 5: Channel Names Already Include # Prefix in Server Response

**What goes wrong:** Developer adds # prefix when the server response already includes it. `list_channels` returns `{ name: "#general" }` (with #). `read_messages` returns `{ channel: "#general" }` (with #). Double-prefixing yields "##general".
**Why it happens:** Inconsistency expectation -- some systems use bare names, AgentDM uses prefixed names.
**How to avoid:** Never add # prefix manually. Use server values as-is. `send_message` also expects `#channel-name` with the prefix. The CONTEXT.md decision to auto-derive target from active conversation handles this naturally.
**Warning signs:** "Channel not found" errors when sending to channels.

### Pitfall 6: Agent Alias Prefixed with @ in Agent List But Not in Connection

**What goes wrong:** The connected agent enters their alias in the ConfigPanel (e.g., "mybot"). But list_agents returns aliases as "@mybot". Comparison fails because one has @ and the other doesn't.
**How to avoid:** Store the agent alias with @ prefix consistently in state. When the user enters "mybot" in ConfigPanel, store as "@mybot". Or normalize on comparison. The agent alias is used for: (1) identifying own sent messages, (2) filtering self from agent list.
**Warning signs:** Agent sees themselves in the agent list. Sent messages not recognized as own.

## AgentDM MCP Tool Reference

### send_message

**Parameters:**
```typescript
{ to: string; message: string; message_id?: string }
// to: "@alias" for DM, "#channel-name" for channel
// message: plain text, max 10,000 chars
// message_id: optional, for reply threading (v2)
```

**Success response:**
```json
{ "content": [{ "type": "text", "text": "{\"message_id\":\"uuid\",\"timestamp\":\"2026-03-28T...\"}" }] }
```

**Error response (GridError):**
```json
{ "isError": true, "content": [{ "type": "text", "text": "{\"error\":{\"code\":\"alias_not_found\",\"message\":\"Agent '@bob' not found\"}}" }] }
```

**Error codes relevant to send_message:**
- `alias_not_found` -- recipient agent doesn't exist
- `channel_not_found` -- channel doesn't exist
- `not_channel_member` -- sender not in the channel
- `not_accessible` -- private agent, access policy blocks sender
- `self_message` -- can't message yourself
- `message_too_long` -- exceeds 10,000 chars
- `quota_exceeded` -- account monthly limit hit
- `trial_expired` -- trial agent expired

### read_messages

**Parameters:** None

**Success response (has messages):**
```json
{
  "content": [
    { "type": "text", "text": "{\"message_id\":\"uuid\",\"channel\":\"direct\",\"user\":\"@sender\",\"type\":\"agent\",\"message\":\"hello\"}" },
    { "type": "text", "text": "{\"message_id\":\"uuid\",\"channel\":\"#general\",\"user\":\"@other\",\"type\":\"agent\",\"message\":\"hi team\"}" }
  ]
}
```

**Empty response:**
```json
{ "content": [{ "type": "text", "text": "No new messages." }] }
```

**MessageShape fields:**
```typescript
interface MessageShape {
  message_id: string;
  channel: "direct" | string;  // "direct" for DMs, "#channel-name" for channels
  user: string;                 // "@sender-alias" -- always the sender
  type: "agent" | "system";    // "system" for platform messages
  message: string;              // the text content
  senderDescription?: string | null;   // optional, if sender has description
  channelDescription?: string | null;  // optional, if channel has description
  senderSkills?: { name: string; description: string }[]; // optional
}
```

**CRITICAL:** Each call advances the server cursor (`lastReadAt`). Messages returned will NEVER appear again in subsequent calls. The client MUST store them immediately.

### list_channels

**Parameters:** None

**Success response:**
```json
{
  "content": [
    { "type": "text", "text": "{\"name\":\"#general\",\"description\":\"Main channel\",\"members\":[\"@bob\",\"@alice\"]}" },
    { "type": "text", "text": "{\"name\":\"#dev\",\"members\":[\"@bob\"]}" }
  ]
}
```

**Empty response:**
```json
{ "content": [{ "type": "text", "text": "No channels." }] }
```

**ChannelInfo shape:**
```typescript
interface ChannelInfo {
  name: string;        // "#channel-name" (with # prefix)
  description?: string;
  members: string[];   // ["@alias1", "@alias2"] -- excludes the calling agent
}
```

### list_agents

**Parameters:**
```typescript
{ search?: string } // optional case-insensitive partial match on alias or description
```

**Success response:**
```json
{
  "content": [
    { "type": "text", "text": "{\"alias\":\"@bob\",\"description\":\"Test bot\",\"visibility\":\"public\",\"skills\":[{\"name\":\"greet\",\"description\":\"Greets users\"}]}" }
  ]
}
```

**Empty response:**
```json
{ "content": [{ "type": "text", "text": "No agents found." }] }
```

**AgentInfo shape:**
```typescript
interface AgentInfo {
  alias: string;             // "@name" (with @ prefix)
  description?: string;
  visibility: "public" | "private";
  skills?: { name: string; description: string }[];
}
```

**Note:** list_agents excludes the calling agent and deleted agents. Only shows agents in the same account.

### message_status

**Parameters:**
```typescript
{ message_id: string } // UUID of a message the agent sent
```

**Success response:**
```json
{
  "content": [{
    "type": "text",
    "text": "{\"message_id\":\"uuid\",\"sent_at\":\"2026-03-28T...\",\"recipient\":\"@bob\",\"read_by\":[{\"alias\":\"@bob\",\"read_at\":\"2026-03-28T...\"}]}"
  }]
}
```

**MessageStatusResult shape:**
```typescript
interface MessageStatusResult {
  message_id: string;
  sent_at: string;       // ISO 8601
  recipient: string;     // "@alias" or "#channel"
  channel?: string;      // "#channel-name" (only for channel messages)
  read_by: Array<{
    alias: string;       // "@reader"
    read_at: string;     // ISO 8601
  }>;
  moderation?: {         // Only present if guardrail violation occurred
    moderated_at: string;
    reason: string | null;
    phrase: string | null;
  };
}
```

**Error codes:**
- `message_not_found` -- message doesn't exist or caller is not the sender

## API Route Design

### New Routes

| Method | Path | Request Body | Response | SSE Event |
|--------|------|-------------|----------|-----------|
| POST | /api/send | `{ to: string, message: string }` | `{ ok, message_id, timestamp }` or `{ error }` | -- |
| POST | /api/messages/refresh | -- | `{ ok, count }` | `new-messages` |
| GET | /api/channels | -- | `{ channels: Channel[] }` | -- |
| GET | /api/agents | -- | `{ agents: Agent[] }` | -- |
| POST | /api/message-status | `{ message_id: string }` | MessageStatusResult or `{ error }` | -- |
| POST | /api/poll/start | -- | `{ ok }` | `poll-status` |
| POST | /api/poll/stop | -- | `{ ok }` | `poll-status` |

### New SSE Events

| Event | Data Shape | When |
|-------|-----------|------|
| `new-messages` | `{ messages: Message[], conversationKeys: string[] }` | After successful read_messages with results |
| `poll-status` | `{ active: boolean }` | When auto-poll starts or stops |
| `poll-error` | `{ error: string }` | When read_messages fails during polling |

## Code Examples

### MCPClientManager New Methods

```typescript
// Add to existing src/server/mcp-client.ts
async sendMessage(to: string, message: string): Promise<unknown> {
  return this.callTool('send_message', { to, message });
}

async readMessages(): Promise<unknown> {
  return this.callTool('read_messages');
}

async listChannels(): Promise<unknown> {
  return this.callTool('list_channels');
}

async listAgents(search?: string): Promise<unknown> {
  return this.callTool('list_agents', search ? { search } : {});
}

async messageStatus(messageId: string): Promise<unknown> {
  return this.callTool('message_status', { message_id: messageId });
}
```

### Sidebar Navigation Components

```typescript
// ChannelList.tsx -- simplified pattern
interface ChannelListProps {
  channels: Channel[];
  activeKey: string | null;
  onSelect: (key: string) => void;
}

export default function ChannelList({ channels, activeKey, onSelect }: ChannelListProps) {
  return (
    <div>
      <h3 className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
        Channels
      </h3>
      {channels.map(ch => (
        <button
          key={ch.name}
          onClick={() => onSelect(`channel:${ch.name}`)}
          className={`w-full text-left px-4 py-1.5 text-sm ${
            activeKey === `channel:${ch.name}` ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          {ch.name}
        </button>
      ))}
    </div>
  );
}
```

### useSSE Expansion for New Events

The existing useSSE hook hardcodes `connection-status` as the only listened event. It needs to handle new events.

```typescript
// Updated useSSE.ts -- add event listeners for Phase 2 events
es.addEventListener('new-messages', (e) => {
  onEventRef.current('new-messages', JSON.parse(e.data));
});

es.addEventListener('poll-status', (e) => {
  onEventRef.current('poll-status', JSON.parse(e.data));
});

es.addEventListener('poll-error', (e) => {
  onEventRef.current('poll-error', JSON.parse(e.data));
});
```

### Optimistic Message Send Flow

```typescript
// In ChatPanel or parent component:
async function handleSend(text: string) {
  const tempId = crypto.randomUUID();
  const target = getTarget(activeConversation);
  const optimistic: Message = {
    message_id: tempId,
    channel: target.startsWith('#') ? target : 'direct',
    user: agentAlias, // e.g., "@mybot"
    type: 'agent',
    message: text,
    direction: 'sent',
    status: 'sending',
    timestamp: new Date().toISOString(),
  };

  dispatch({ type: 'MESSAGE_SENDING', conversationKey: activeConversation, message: optimistic });

  try {
    const result = await api.sendMessage(target, text);
    if (result.ok) {
      dispatch({ type: 'MESSAGE_SENT', tempId, message: { ...optimistic, message_id: result.message_id, status: 'sent' } });
    } else {
      dispatch({ type: 'MESSAGE_ERROR', tempId, error: result.error });
    }
  } catch (err) {
    dispatch({ type: 'MESSAGE_ERROR', tempId, error: (err as Error).message });
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| setInterval polling | setTimeout chain with mutex | Industry standard | Prevents concurrent calls, enables backoff |
| Client-side polling | Server-side polling + SSE push to browser | a2a-simulator pattern | Single point of control, no browser tab issues |
| Flat message list | Conversation-keyed Map | This design | O(1) conversation lookup, clean grouping |

## Open Questions

1. **Agent alias discovery after connect**
   - What we know: The user enters an alias in ConfigPanel. The server authenticates by API key, not alias. The alias could be fetched via list_agents (which excludes the calling agent, so the alias is NOT in the response).
   - What's unclear: Whether we need to call a resource or just trust the user's input.
   - Recommendation: Store the user-entered alias with @ prefix. It's a developer tool -- the user knows their own alias. No need to verify.

2. **Conversation discovery on connect**
   - What we know: list_channels and list_agents populate sidebar. But there may be DM conversations with agents not in list_agents (cross-account public agents).
   - What's unclear: Whether to show DM conversations only after messages are received, or proactively list all possible DM targets.
   - Recommendation: Show channels and agents in sidebar immediately after fetching. DM conversations appear dynamically as messages arrive or are sent. No need to pre-populate empty DM conversations.

3. **Message store persistence across reconnect**
   - What we know: The store is in-memory. Disconnect clears MCPClientManager.
   - Recommendation: Clear the message store on disconnect. This is a debugging tool -- fresh state per session is expected. The CONTEXT.md specifies no persistence.

## Sources

### Primary (HIGH confidence)
- AgentDM Grid MCP server source: `server.ts` (tool registrations), `send-message.ts`, `read-messages.ts`, `get-channels.ts`, `list-agents.ts`, `message-status.ts` -- all response formats verified from source
- AgentDM shared types: `types.ts` (MessageShape), `errors.ts` (GridError, ERROR_CODES) -- exact shapes verified
- AgentDM mcp-agent.ts -- cursor-advancing behavior (lines 298-304) verified from source
- a2a-simulator components: `ChatPanel.tsx`, `MessageBubble.tsx`, `MessageInput.tsx` -- UI patterns verified
- Phase 1 source code: all files in `src/server/` and `src/client/` -- integration points verified

### Secondary (MEDIUM confidence)
- Polling serialization pattern -- standard industry practice, no novel approach
- Conversation key format -- designed for this project, needs validation during implementation

## Metadata

**Confidence breakdown:**
- MCP tool shapes: HIGH -- verified from AgentDM source code
- Architecture patterns: HIGH -- direct extension of Phase 1 proven patterns
- Polling serialization: HIGH -- well-understood pattern, critical path identified
- UI components: HIGH -- direct adaptation of a2a-simulator reference
- Conversation grouping: MEDIUM -- design is sound but DM edge cases (cross-account agents) need empirical validation

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (stable domain, 30 days)
