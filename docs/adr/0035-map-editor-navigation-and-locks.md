# 0035 – Map editor: mouse and keyboard navigation, pan tool, locked objects

Date: 2026-12-15 · Status: accepted

## Context
On a computer the editor could only pan by dragging the empty background and zoom with the +/− buttons. The mouse
wheel scrolled the page and Ctrl + wheel zoomed the whole browser. Large objects such as the garden outline were
easy to change by accident while working on beds inside them.

## Decision
- The wheel over the canvas belongs to the map: vertical and horizontal wheel (and touchpad) scroll the view,
  Shift + wheel scrolls sideways, Ctrl/⌘ + wheel (and touchpad pinch, which browsers send as Ctrl + wheel) zooms
  around the cursor. A native non-passive listener is needed, because React's wheel listener can't prevent the
  page scroll or browser zoom.
- Keyboard, ignored while typing in a field: V select, H pan, P polygon, R rectangle, C circle, O point, L line;
  + / − / 0 zoom in, out and fit (also with Ctrl/⌘, instead of browser zoom); arrows pan (Shift = bigger steps);
  Space + drag or the middle button pans with any tool; Ctrl/⌘ + Shift + L locks or unlocks the selected object.
  Tool and zoom buttons show their key in a tooltip.
- A "Pan" tool in the toolbar: dragging only moves the view and never selects or changes objects.
- A feature may carry `locked: true` in the map document. A locked object can still be selected, to show its
  properties and to unlock it, but it has no drag handles, its property controls are disabled (one disabled
  `<fieldset>`), and Delete does not remove it. Locking is an undo step and is saved with the draft. Gardener and
  neighbour assignments are server data, not part of the document, so a lock does not cover them.
- `validateMap` accepts `locked` only as a boolean. Gardener views ignore it.

## Consequences
- The lock protects against slips in the editor only; it is not a permission. Any admin can unlock.
- Whole objects still can't be dragged to a new place; only their points move.
