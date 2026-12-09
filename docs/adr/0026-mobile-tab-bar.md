# 0026 – Mobile tab bar

Date: 2026-12-09 · Status: accepted

## Context
Issue #16 asks for one dark five-tab bar (Map, Bed, Plants, Board, Tasks) with the field book under Bed.
Board and Tasks are built in later issues (#17, #19).

## Decision
- `TabBar` (client, for the active tab via `usePathname`) is rendered once in the root layout when a session exists, so
  every page has it. It is hidden on `/login` and the full-screen map editor `/admin/map`.
- `/bed` redirects to the gardener's first active bed (by number); with none, it shows a notice. The field book stays
  reachable from the bed screen, so the Bed tab is active on `/bed/*`.
- `/board` and `/tasks` are "coming soon" placeholders until their issues land.
- The bar is fixed at the bottom; the page gets bottom padding and the full-screen gardener map is raised above it.

## Consequences
- Admins see the same bar; with no bed of their own the Bed tab shows the notice.
- A gardener with several beds gets the first one from the Bed tab and reaches the others via the map.
- Reading the session in the root layout is cheap (JWT) and every page is already dynamic.
