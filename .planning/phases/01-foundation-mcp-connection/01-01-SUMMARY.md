---
phase: 01-foundation-mcp-connection
plan: 01
subsystem: api, infra
tags: [express, mcp-sdk, sse, vite, typescript, tailwind, commander]

requires: []
provides:
  - Express server with health check, SSE bridge, MCP connect/disconnect routes
  - Project scaffold (package.json, tsconfig, vite.config, index.html)
  - MCPClientManager wrapping @modelcontextprotocol/sdk with StreamableHTTPClientTransport
  - SSEBridge for backend-to-frontend push events
  - API routes: health, connect, disconnect, events
affects: [01-02, 02-chat-ui, 03-debug-tools]

tech-stack:
  added: ["@modelcontextprotocol/sdk@^1.28.0", "express@^5.2.1", "react@^19.2.4", "vite@^8.0.3", "tailwindcss@^4.2.2", "commander@^14.0.3", "lucide-react@^1.7.0", "uuid@^13.0.0", "typescript@^6.0.2", "tsx@^4.21.0"]
  patterns: [single-process-express-vite, sse-bridge-pattern, mcp-client-manager-pattern, commander-cli-entry]

key-files:
  created:
    - package.json
    - tsconfig.json
    - vite.config.ts
    - index.html
    - src/client/index.css
    - src/server/index.ts
    - src/server/app.ts
    - src/server/sse-bridge.ts
    - src/server/mcp-client.ts
    - src/server/api-routes.ts
    - src/server/types.ts
  modified: []

key-decisions:
  - "Used explicit radix in parseInt for Commander port parsing to avoid NaN bug"
  - "SSEBridge adapted from a2a-simulator without relayStream (A2A-specific method)"
  - "MCPClientManager calls disconnect() before connect() to support reconnect with different credentials"

patterns-established:
  - "SSE Bridge: class with addClient/broadcast/destroy for server-to-browser push"
  - "App Factory: createApp(opts) returns Express app, all wiring inside"
  - "API Router: createApiRouter(manager, sseBridge) returns Router with /api/* routes"
  - "ESM .js extensions: all server imports use .js extension for NodeNext resolution"

requirements-completed: [CONN-02, CONN-03]

duration: 4min
completed: 2026-03-28
---

# Phase 01 Plan 01: Project Scaffold and MCP Connection Summary

**Express server with MCP client manager using StreamableHTTPClientTransport, SSE bridge, and full project scaffold (Vite, Tailwind, TypeScript)**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-28T15:06:46Z
- **Completed:** 2026-03-28T15:10:54Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Complete project scaffold with package.json, tsconfig, vite.config, index.html matching a2a-simulator architecture
- MCPClientManager with StreamableHTTPClientTransport, Bearer token auth, tool/resource discovery
- SSEBridge for real-time backend-to-frontend event push (heartbeat, connection status)
- API routes for health check, MCP connect/disconnect, and SSE events endpoint
- Server starts and responds to /api/health with {"status":"ok"}

## Task Commits

Each task was committed atomically:

1. **Task 1: Project scaffold** - `9696922` (feat)
2. **Task 2: MCP client manager + API routes** - `aa764d7` (feat)
3. **Bug fix: parseInt radix** - `0513313` (fix)

## Files Created/Modified
- `package.json` - Project metadata, dependencies, scripts
- `tsconfig.json` - TypeScript config with NodeNext module resolution
- `vite.config.ts` - Vite dev server with API proxy to Express backend
- `index.html` - SPA entry point for React app
- `src/client/index.css` - Tailwind CSS import
- `src/server/index.ts` - Commander CLI entry point with configurable port/name
- `src/server/app.ts` - Express app factory with SSE bridge, MCP client, SPA fallback
- `src/server/sse-bridge.ts` - SSE bridge class for backend-to-frontend push
- `src/server/mcp-client.ts` - MCP client manager wrapping SDK with connect/disconnect/callTool/readResource
- `src/server/api-routes.ts` - Express API routes (health, connect, disconnect, events)
- `src/server/types.ts` - Shared server type definitions (ConnectRequest, ConnectResponse, etc.)

## Decisions Made
- Used explicit radix in parseInt for Commander port parsing (Commander passes previousValue as second arg)
- SSEBridge adapted from a2a-simulator without relayStream method (A2A-specific, not needed for MCP)
- MCPClientManager always calls disconnect() before connect() to support reconnect with different credentials per CONN-03

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed parseInt radix for Commander port option**
- **Found during:** Task 1 verification (server start with --port flag)
- **Issue:** Commander calls processing function with (value, previousValue). parseInt("3099", 3000) returns NaN because 3000 is not a valid radix.
- **Fix:** Changed to `(val: string) => parseInt(val, 10)` with explicit radix
- **Files modified:** src/server/index.ts
- **Verification:** Server starts correctly with --port flag
- **Committed in:** 0513313

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Essential for correctness. Server would fail to start with custom port without this fix.

## Issues Encountered
- Port 3000 already in use by another process during verification; tested on alternate port to confirm functionality.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None - all code is fully functional, no placeholder data or TODO items.

## Next Phase Readiness
- Server infrastructure complete, ready for React UI in Plan 02
- SSE bridge ready for frontend EventSource consumption
- MCP client manager ready for tool calls and resource reads from UI
- All API endpoints operational for frontend integration

## Self-Check: PASSED

All 11 created files verified present. All 3 commit hashes verified in git log.

---
*Phase: 01-foundation-mcp-connection*
*Completed: 2026-03-28*
