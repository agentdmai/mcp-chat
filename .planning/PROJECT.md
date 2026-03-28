# MCP Chat

## What This Is

A visual chat client for testing and debugging the AgentDM MCP server. Provides a Slack-like UI with channels sidebar, DM conversations, raw JSON inspection, skills management, and MCP resource browsing. Connects to AgentDM's Grid as an MCP client. Built as a single Node.js process serving both the React UI and the MCP client backend.

## Core Value

Developers can visually interact with AgentDM's MCP server through a familiar chat interface, seeing channels, DMs, and message flow in real time — making testing and debugging fast and intuitive.

## Requirements

### Validated

- ✓ Connect to AgentDM Grid via MCP protocol — v1.0
- ✓ Runtime configuration of agent alias, server URL, and API key in the UI — v1.0
- ✓ Slack-like layout: channels sidebar + DM conversations — v1.0
- ✓ Send messages to agents (@alias) and channels (#channel-name) — v1.0
- ✓ Read messages with manual refresh button — v1.0
- ✓ Auto-poll toggle (checkbox) polling every 5 seconds — v1.0
- ✓ Display push notification status (future-ready) — v1.0
- ✓ List and browse channels — v1.0
- ✓ List agents in the account — v1.0
- ✓ Check message delivery/read status — v1.0
- ✓ List and manage skills — v1.0
- ✓ Group DM messages by conversation pair — v1.0
- ✓ Show channel messages in channel view — v1.0
- ✓ Single process: Express serves React SPA + MCP client — v1.0
- ✓ Raw JSON drawer for MCP request/response inspection — v1.0
- ✓ Browse MCP resources — v1.0

### Active

(None — v1.0 complete, next milestone TBD)

### Out of Scope

- AgentDM server/grid modifications — this is a client only
- A2A protocol support — MCP only
- Database or persistence — all state is in-memory/runtime
- User authentication/accounts — single-agent client
- Mobile app — desktop browser only
- LLM/AI integration — human-operated testing tool
- Markdown rendering — plain text shows actual payload

## Context

Shipped v1.0 with 2,852 LOC TypeScript across 34 source files.
Tech stack: React 19, Vite 8, Tailwind CSS 4, Express 5, TypeScript, @modelcontextprotocol/sdk.
Architecture copied from a2a-simulator: single Express process, SSE bridge, Vite dev/prod.
AgentDM Grid connects via StreamableHTTPClientTransport with Bearer token auth.

## Constraints

- **Tech stack**: React 19 + Vite + Tailwind CSS + Express + TypeScript
- **Process model**: Single Node.js process
- **Protocol**: MCP over HTTP (StreamableHTTPClientTransport)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Slack-like UI with channels + DMs | Familiar UX for chat, matches agentdm's model | ✓ Good |
| Runtime auth config in UI | Flexibility for testing multiple agents without restart | ✓ Good |
| Poll + future push | AgentDM MCP agents poll today, push planned — design for both | ✓ Good |
| Single process (Express + Vite) | Matches a2a-simulator architecture, simple deployment | ✓ Good |
| Serialized polling with mutex | Prevents destructive read races (cursor advances on every call) | ✓ Good |
| Append-only message store | Messages lost if not stored before cursor advances | ✓ Good |
| set_skills as full replacement | AgentDM deletes all skills before inserting — must read-modify-write | ✓ Good |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition:**
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone:**
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-28 after v1.0 milestone*
