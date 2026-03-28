# MCP Chat

## What This Is

A visual chat client for testing and debugging the AgentDM MCP server. It provides a Slack-like UI with channels sidebar and DM conversations, connecting to AgentDM's Grid as an MCP client. Built as a single Node.js process serving both the React UI and the MCP client backend — same architecture as a2a-simulator.

## Core Value

Developers can visually interact with AgentDM's MCP server through a familiar chat interface, seeing channels, DMs, and message flow in real time — making testing and debugging fast and intuitive.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Connect to AgentDM Grid via MCP protocol (StreamableHTTPServerTransport)
- [ ] Runtime configuration of agent alias, server URL, and API key in the UI
- [ ] Slack-like layout: channels sidebar + DM conversations as separate items
- [ ] Send messages to agents (@alias) and channels (#channel-name)
- [ ] Read messages with manual refresh button
- [ ] Auto-poll toggle (checkbox) polling every 5 seconds when enabled
- [ ] Display push notification status from server response (future-ready)
- [ ] List and browse channels the agent is a member of
- [ ] List agents in the account
- [ ] Check message delivery/read status
- [ ] List and manage skills (list_skills, set_skills)
- [ ] Group DM messages by conversation pair (sender/recipient)
- [ ] Show channel messages in channel view
- [ ] Single process: Express serves React SPA + MCP client logic
- [ ] Same tech stack as a2a-simulator: React 19, Vite, Tailwind CSS, Express, TypeScript

### Out of Scope

- AgentDM server/grid modifications — this is a client only
- A2A protocol support — MCP only
- Database or persistence — all state is in-memory/runtime
- User authentication/accounts — single-agent client
- Mobile app — desktop browser only

## Context

- **AgentDM Grid** is the MCP server at `/mcp/v1/grid` using StreamableHTTPServerTransport
- Authentication is via Bearer token API keys (format: `adm_xxxxx`)
- AgentDM exposes 7 MCP tools: send_message, read_messages, list_channels, list_agents, message_status, list_skills, set_skills
- AgentDM also exposes MCP resources: agentdm://agents, agentdm://channels, agentdm://my-skills
- Messages are polled (MCP agents are passive), but push notifications are planned
- The a2a-simulator project at `/Users/alexstanovsky/tmp/a2a-simulator` is the UI reference implementation — copy its architecture (single Express process, Vite dev/prod, React 19, Tailwind, SSE bridge pattern)
- The agentdm project at `/Users/alexstanovsky/tmp/agentdm` is the server this client connects to
- Channels have members; agents have aliases; messages can target @alias or #channel
- Threading is implicit by conversation pair with optional replyToMessageId

## Constraints

- **Tech stack**: React 19 + Vite + Tailwind CSS + Express + TypeScript — match a2a-simulator exactly
- **Process model**: Single Node.js process serving UI and MCP client — no separate frontend/backend processes in production
- **Protocol**: MCP over HTTP (StreamableHTTPServerTransport) — not A2A, not WebSocket
- **Reference**: UI patterns and architecture derived from a2a-simulator at `/Users/alexstanovsky/tmp/a2a-simulator`

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Slack-like UI with channels + DMs | Familiar UX for chat, matches agentdm's channel/DM model | — Pending |
| Runtime auth config in UI | Flexibility for testing multiple agents without restart | — Pending |
| Poll + future push | AgentDM MCP agents poll today, push planned — design for both | — Pending |
| Single process (Express + Vite) | Matches a2a-simulator architecture, simple deployment | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-28 after initialization*
