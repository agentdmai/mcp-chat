---
phase: 03-debug-agent-management
plan: 03
subsystem: ui
tags: [react, typescript, skills, resources, sidebar]

requires:
  - phase: 03-debug-agent-management
    plan: 01
    provides: Skills/resources API routes, client types, useApi hooks

provides:
  - SkillsPanel component with add/remove skill functionality
  - ResourceBrowser component with lazy-load and JSON highlighting
  - Updated Sidebar with Skills and Resources sections

affects:
  - src/client/components/Sidebar.tsx (added SkillsPanel and ResourceBrowser)

tech-stack:
  added: []
  patterns: [replacement-semantics-for-skills, lazy-load-resources, inline-json-highlighting]

key-files:
  created:
    - src/client/components/SkillsPanel.tsx
    - src/client/components/ResourceBrowser.tsx
  modified:
    - src/client/components/Sidebar.tsx

decisions:
  - Used name as description fallback for skill add (per RESEARCH.md Open Question 2)
  - Inlined highlightJson in ResourceBrowser rather than shared util (JsonDrawer not yet available)
  - Hardcoded 3 resource URIs rather than reading from state (simpler, fixed for AgentDM)

metrics:
  duration: 2min
  completed: "2026-03-28T18:56:44Z"
---

# Phase 03 Plan 03: Skills Panel and Resource Browser Summary

SkillsPanel with add/remove using full-replacement set_skills semantics, ResourceBrowser with lazy-load expand and inline JSON syntax highlighting, both wired into Sidebar below AgentList.

## What Was Built

### Task 1: SkillsPanel Component (e37d9eb)

Created `src/client/components/SkillsPanel.tsx` -- a self-contained sidebar component for managing skills:

- **My Skills section**: Displays skills assigned to the agent as editable tags with X remove buttons
- **Add Skill input**: Text input with Enter key and button submission, disabled during save operations
- **All Skills section**: Read-only reference list of all available skills
- **Full replacement semantics**: Both add and remove operations compute the full desired skill list before calling `setSkills`, per AgentDM's replacement-based API
- **Re-fetch after mutations**: Skills list refreshes from server after every add/remove
- **State management**: Loading, empty ("No skills assigned" / "No skills available"), error with retry, remove-specific error with 5s auto-dismiss

### Task 2: ResourceBrowser Component and Sidebar Wiring (67177dd)

Created `src/client/components/ResourceBrowser.tsx`:

- **Three hardcoded resource URIs**: `agentdm://agents`, `agentdm://channels`, `agentdm://my-skills`
- **Expandable items**: ChevronRight icon rotates on expand, content loads below
- **Lazy-load on first expand**: Content fetched only when user clicks to expand, cached after first load
- **JSON syntax highlighting**: Inline `highlightJson` function with color-coded keys (purple), strings (green), numbers (blue), and booleans/null (amber)
- **Resource text used directly**: No double-stringify (per RESEARCH.md Pitfall 3)
- **Error handling**: Per-resource loading and error states with retry

Updated `src/client/components/Sidebar.tsx`:

- Imported and rendered `SkillsPanel` and `ResourceBrowser` below AgentList
- Both render only when `state.status === 'connected'` (inside existing conditional block)

## Deviations from Plan

None -- plan executed exactly as written.

## Decisions Made

1. **Name as description fallback**: When adding a skill, the skill name is used as the description since the UI only has a single input field (per RESEARCH.md Open Question 2 recommendation)
2. **Inline highlightJson**: The JSON highlighting function was inlined in ResourceBrowser rather than importing from a shared utility, since JsonDrawer (which would share it) is built in a different plan
3. **Hardcoded resource URIs**: Used a constant array of 3 known URIs rather than reading from McpState, since these are fixed for AgentDM

## Verification

- TypeScript compiles clean (`npx tsc --noEmit` -- no errors)
- All 10 acceptance criteria for Task 1 verified via grep
- All 10 acceptance criteria for Task 2 verified via grep

## Known Stubs

None -- all components are fully wired to their API data sources.

## Self-Check: PASSED

- All created files exist on disk
- All commit hashes verified in git log
