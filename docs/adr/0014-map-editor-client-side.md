# 0014 – Map editor: one client component over pure helpers, autosave by debounce

Date: 2026-12-09 · Status: accepted

## Context
Issue #4 needs a desktop editor for the map document of ADR-0013 with the first-version tools of ADR-0008/0011.

## Decision
- The editor is one client component at `/admin/map` (server page checks `requireAdmin`). It renders the map as
  SVG in metres (the viewBox is a window in metres) and talks to the existing `/api/map` and `/api/files` routes.
  No drawing or state library.
- All logic that is not rendering lives in `lib/map/editor.ts` (history, edge length, add/remove points, handles,
  view fitting) and is unit-tested.
- Undo/redo keeps up to 100 whole-map snapshots; a drag is one step. Maps are small, so snapshots beat patches.
- Autosave: 700 ms after the last change the whole draft is saved with the `updatedAt` it was based on. Saves are
  queued so they never overlap; a draft that fails `validateMap` is not sent and the problems are shown. Publishing saves first.
- Editing is by clicking and typing, on pointer events (mouse and touch). The editor is built for a desktop screen.
- The photo underlay is uploaded through `/api/files`; its width is typed in metres and it can be moved and made
  translucent. `height` is `10 × width` with `xMinYMin meet`, so the image keeps its aspect ratio without storing it.
- Setting an edge length moves only that edge's end point; the neighbouring edges change accordingly.

## Consequences
- Dragging is not snapped to a grid and there is no whole-map scale tool in the UI yet (`scaleMap` exists in code);
  the underlay width serves the tracing case.
- No curves, freehand, rotation of shapes or underlay (ADR-0011).
- Browser interaction is covered by unit tests of the helpers and by e2e tests of the page and API, not by a browser driver.
