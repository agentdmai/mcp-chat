---
phase: 02-chat-navigation
plan: 01
subsystem: api
tags: [express, mcp, sse, polling, typescript]

# Dependency graph
requires:
  - phase: 01-foundation-mcp-connection
    provides: MCPClientManager, SSEBridge, Express app wiring, base types
provides:
  - StoredMessage, Channel, Agent, and other Phase 2 server types
  - MCP tool response parser (multi-item, single-item, error, empty)
  - Append-only message store with dedup and conversation grouping
  - Serialized poll controller with mutex and setTimeout chain
  - 7 new API routes for chat and navigation
  - SSE events for new-messages, poll-status, poll-error
affects: [02-chat-navigation, 03-debug-tools]

# Tech tracking
tech-stack:
  added: []
  patterns: [mutex polling serialization, append-only message store, parseToolResult/parseSingleResult pattern]

key-files:
  created:
    - src/server/tool-parser.ts
    - src/server/message-store.ts
    - src/server/poll-controller.ts
  modified:
    - src/server/types.ts
    - src/server/mcp-client.ts
    - src/server/api-routes.ts
    - src/server/app.ts

key-decisions:
  - "PollController uses setTimeout chain (not setInterval) for sequential polling after each fetch completes"
  - "MessageStore conversation key for DMs uses other party's alias; for channels uses channel name with # prefix"
  - "createApiRouter changed to accept options object for extensibility"

patterns-established:
  - "parseToolResult<T> for multi-item MCP responses, parseSingleResult<T> for single-item"
  - "Mutex pattern: busy flag prevents concurrent read_messages calls"
  - "All new routes check mcpClient.isConnected before proceeding"

requirements-completed: [MSG-01, MSG-02, MSG-03, MSG-04, MSG-05, MSG-06, MSG-07, NAV-01, NAV-02]

# Metrics
duration: 4min
completed: 2026-03-28
---

# Phase 2 Plan 1: Server Backend Summary

**MCP tool parser, append-only message store with dedup, serialized poll controller with mutex, and 7 new Express API routes with SSE broadcasting**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-28T16:43:15Z
- **Completed:** 2026-03-28T16:47:00Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Complete server types for Phase 2 (StoredMessage, Channel, Agent, SendRequest, SendResponse, MessageStatusResult, CallToolResult, GridError)
- Tool parser handling 3 MCP response formats (multi-item, single-item, error) plus empty responses
- Append-only message store with deduplication by message_id and conversation grouping (DM by alias, channel by name)
- Poll controller with busy mutex serializing all read_messages, setTimeout chain for sequential auto-polling, exponential backoff
- 7 new API routes: send, refresh, channels, agents, message-status, poll start/stop, plus conversations endpoint
- SSE events: new-messages, poll-status, poll-error

## Task Commits

Each task was committed atomically:

1. **Task 1: Server types, tool parser, and message store** - `53215d3` (feat)
2. **Task 2: Poll controller, MCP client methods, API routes, and SSE events** - `7848d01` (feat)

## Files Created/Modified
- `src/server/types.ts` - Added 8 Phase 2 interfaces (StoredMessage, Channel, Agent, etc.)
- `src/server/tool-parser.ts` - Generic MCP tool response parser with parseToolResult and parseSingleResult
- `src/server/message-store.ts` - Append-only in-memory store with dedup and conversation grouping
- `src/server/poll-controller.ts` - Serialized polling with mutex, setTimeout chain, backoff
- `src/server/mcp-client.ts` - Added 5 convenience methods (sendMessage, readMessages, listChannels, listAgents, messageStatus)
- `src/server/api-routes.ts` - Added 8 new routes, changed to options object pattern
- `src/server/app.ts` - Wires MessageStore and PollController into router

## Decisions Made
- PollController uses setTimeout chain (not setInterval) to ensure next poll starts only after current one completes
- MessageStore conversation key for DMs uses the other party's alias (received: sender, sent: target)
- Changed createApiRouter signature from positional args to options object for extensibility
- Disconnect handler also stops auto-polling to prevent orphaned timers

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed addSentMessage type signature**
- **Found during:** Task 2 (API routes)
- **Issue:** addSentMessage had Omit<StoredMessage, 'direction'> & { direction?: 'sent' } which was incompatible with StoredMessage type passed from api-routes
- **Fix:** Changed parameter type to accept StoredMessage directly
- **Files modified:** src/server/message-store.ts
- **Verification:** TypeScript compilation passes
- **Committed in:** 7848d01 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minor type signature fix for correctness. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All server-side API routes ready for UI consumption in Plans 02-03
- MessageStore and PollController wired and ready for SSE-driven frontend updates
- Tool parser pattern established for any future MCP tool integrations

## Self-Check: PASSED

- All 7 files verified present on disk
- Both task commits (53215d3, 7848d01) verified in git log
- TypeScript compilation passes with zero errors

---
*Phase: 02-chat-navigation*
*Completed: 2026-03-28*
