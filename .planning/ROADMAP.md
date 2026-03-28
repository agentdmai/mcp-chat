# Roadmap: MCP Chat

## Overview

MCP Chat delivers a Slack-like debugging client for AgentDM's MCP server in three phases: first establish the project skeleton and MCP connection layer (the foundation everything depends on), then build the core chat experience with sidebar navigation and messaging, and finally add debugging tools and agent management features that make the tool significantly better than raw MCP Inspector.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Foundation + MCP Connection** - Project scaffold, SSE bridge, MCP client, and connection UI
- [ ] **Phase 2: Chat + Navigation** - Sidebar, conversations, messaging, polling, and auto-scroll
- [ ] **Phase 3: Debug + Agent Management** - Raw JSON inspection, message status, skills management

## Phase Details

### Phase 1: Foundation + MCP Connection
**Goal**: Developer can connect to an AgentDM Grid server and see connection status, with all foundational infrastructure (Express+Vite pipeline, SSE bridge, typed MCP client) in place
**Depends on**: Nothing (first phase)
**Requirements**: CONN-01, CONN-02, CONN-03, CONN-04
**Success Criteria** (what must be TRUE):
  1. User can enter server URL, API key, and agent alias in a configuration panel and submit to connect
  2. UI displays a live connection status indicator (connected, disconnected, error) that updates in real time via SSE
  3. User can disconnect and reconnect with different credentials without restarting the application
  4. MCP tool and resource discovery completes on successful connection (verified by console or status bar output)
**Plans:** 2 plans
Plans:
- [x] 01-01-PLAN.md — Project scaffold + Express server + SSE bridge + MCP client + API routes
- [x] 01-02-PLAN.md — React UI shell + connection panel + status indicator + SSE integration
**UI hint**: yes

### Phase 2: Chat + Navigation
**Goal**: Developer can browse channels and agents, select conversations, send and receive messages, and follow chat flow with auto-poll and auto-scroll
**Depends on**: Phase 1
**Requirements**: MSG-01, MSG-02, MSG-03, MSG-04, MSG-05, MSG-06, MSG-07, NAV-01, NAV-02, NAV-03, NAV-04, NAV-05, NAV-06
**Success Criteria** (what must be TRUE):
  1. Sidebar lists channels and agents; clicking one switches the conversation view
  2. User can send a DM to an agent (@alias) and send a message to a channel (#channel) from the message input
  3. User can click a refresh button to fetch new messages, and can toggle auto-poll (5s interval) via checkbox
  4. Incoming messages appear in the correct conversation (DMs grouped by sender/recipient pair, channel messages grouped by channel)
  5. MCP tool errors display inline in the conversation with distinct error styling
**Plans:** 5 plans
Plans:
- [x] 02-01-PLAN.md — Server backend: types, tool parser, message store, poll controller, API routes
- [x] 02-02-PLAN.md — Client state expansion + sidebar navigation (channels/agents)
- [x] 02-03-PLAN.md — Chat UI: message bubbles, input, toolbar, auto-scroll, optimistic send
- [x] 02-04-PLAN.md — Message status popup, retry logic, agent alias wiring, visual verification
- [x] 02-05-PLAN.md — Gap closure: fix double-@ prefix display defect in MessageBubble, MessageInput, ChatToolbar
**UI hint**: yes

### Phase 3: Debug + Agent Management
**Goal**: Developer can inspect raw MCP payloads, check message delivery status, and manage agent skills -- completing the debugging toolkit
**Depends on**: Phase 2
**Requirements**: DBG-01, DBG-02, AGNT-01, AGNT-02, AGNT-03
**Success Criteria** (what must be TRUE):
  1. User can open a raw JSON drawer showing the MCP request/response payload for any tool call
  2. User can check delivery and read status of any sent message
  3. User can view current skills and assign/remove skills from a dedicated panel
  4. Push notification status field from server responses is displayed in the UI (future-ready placeholder)
**Plans:** 3 plans
Plans:
- [x] 03-01-PLAN.md — Server types, request logger, MCPClient logging wrapper, API routes, client types/state/hooks
- [ ] 03-02-PLAN.md — JSON drawer component, message/toolbar JSON buttons, push status badge
- [x] 03-03-PLAN.md — Skills management panel, resource browser, sidebar wiring
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation + MCP Connection | 2/2 | Complete | 2026-03-28 |
| 2. Chat + Navigation | 5/5 | Complete | 2026-03-28 |
| 3. Debug + Agent Management | 0/3 | Planning complete | - |
