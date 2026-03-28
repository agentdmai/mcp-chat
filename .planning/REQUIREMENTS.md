# Requirements: MCP Chat

**Defined:** 2026-03-28
**Core Value:** Developers can visually interact with AgentDM's MCP server through a familiar chat interface for fast testing and debugging.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Connection

- [x] **CONN-01**: User can enter AgentDM server URL, API key, and agent alias in the UI
- [x] **CONN-02**: User can connect to AgentDM Grid via MCP protocol (StreamableHTTPClientTransport)
- [x] **CONN-03**: User can disconnect and reconnect with different credentials without restart
- [x] **CONN-04**: UI displays connection status (connected, disconnected, error) with visual indicator

### Messaging

- [x] **MSG-01**: User can send a DM to an agent by typing @alias and a message
- [x] **MSG-02**: User can send a message to a channel by typing #channel-name and a message
- [x] **MSG-03**: User can manually refresh inbox by clicking a refresh button (calls read_messages)
- [x] **MSG-04**: User can enable auto-poll via checkbox that polls read_messages every 5 seconds
- [x] **MSG-05**: User can check delivery and read status of a sent message (calls message_status)
- [x] **MSG-06**: Incoming messages appear in the correct conversation (DM or channel)
- [x] **MSG-07**: Errors from MCP tools display inline in the conversation with distinct styling

### Navigation

- [x] **NAV-01**: Sidebar lists channels the agent is a member of (calls list_channels)
- [x] **NAV-02**: Sidebar or panel lists agents in the account (calls list_agents)
- [x] **NAV-03**: User can click a channel or agent to switch conversation view
- [x] **NAV-04**: DM messages are grouped by sender/recipient conversation pair
- [x] **NAV-05**: Channel messages are grouped by channel
- [x] **NAV-06**: Chat view auto-scrolls to newest message unless user scrolled up

### Debug

- [x] **DBG-01**: User can open a raw JSON drawer showing MCP request/response payloads for any tool call
- [x] **DBG-02**: Push notification status from server response is displayed in the UI (future-ready indicator)

### Agent Management

- [x] **AGNT-01**: User can view their current skills (calls list_skills)
- [x] **AGNT-02**: User can assign/remove skills (calls set_skills)
- [x] **AGNT-03**: User can browse MCP resources (agentdm://agents, agentdm://channels, agentdm://my-skills)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Enhanced Messaging

- **MSG-08**: Push notification support when AgentDM ships server-side push
- **MSG-09**: Reply-to threading (explicit replyToMessageId)
- **MSG-10**: Message search/filter within conversations

### Enhanced Debug

- **DBG-03**: Request/response history log with timeline view
- **DBG-04**: Network latency metrics display

## Out of Scope

| Feature | Reason |
|---------|--------|
| LLM/AI integration | Human-operated testing tool, not an AI agent |
| Multi-server connections | One AgentDM Grid at a time is sufficient for testing |
| Persistence / database | In-memory state; fresh start each session |
| User authentication | Single-developer tool; API key is the auth |
| Chat history export | Copy-paste from raw JSON drawer covers this |
| Mobile / responsive layout | Desktop browser testing tool only |
| Markdown rendering | Plain text shows actual payload; rich rendering hides it |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CONN-01 | Phase 1 | Complete |
| CONN-02 | Phase 1 | Complete |
| CONN-03 | Phase 1 | Complete |
| CONN-04 | Phase 1 | Complete |
| MSG-01 | Phase 2 | Complete |
| MSG-02 | Phase 2 | Complete |
| MSG-03 | Phase 2 | Complete |
| MSG-04 | Phase 2 | Complete |
| MSG-05 | Phase 2 | Complete |
| MSG-06 | Phase 2 | Complete |
| MSG-07 | Phase 2 | Complete |
| NAV-01 | Phase 2 | Complete |
| NAV-02 | Phase 2 | Complete |
| NAV-03 | Phase 2 | Complete |
| NAV-04 | Phase 2 | Complete |
| NAV-05 | Phase 2 | Complete |
| NAV-06 | Phase 2 | Complete |
| DBG-01 | Phase 3 | Complete |
| DBG-02 | Phase 3 | Complete |
| AGNT-01 | Phase 3 | Complete |
| AGNT-02 | Phase 3 | Complete |
| AGNT-03 | Phase 3 | Complete |

**Coverage:**
- v1 requirements: 22 total
- Mapped to phases: 22
- Unmapped: 0

---
*Requirements defined: 2026-03-28*
*Last updated: 2026-03-28 after roadmap creation*
