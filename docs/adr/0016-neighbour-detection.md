# 0016 – Neighbour detection

Date: 2026-12-09 · Status: accepted

## Context
Neighbouring beds matter for companion planting and shared pests. Beds are polygons or circles in metres (ADR-0008),
and the admin must be able to correct what the geometry gets wrong (a path between beds, a fence).

## Decision
- Two beds are neighbours when the shortest distance between their edges is at most a garden-wide threshold
  (default 1.5 m, inclusive). Overlapping or touching beds are 0 m apart. `shapeDistance` in `lib/map/geometry.ts`
  handles polygon/polygon, circle/polygon and circle/circle.
- The threshold is one row in `garden_settings` (id 1, `neighbour_threshold_m`), 0 to 20 m.
- Neighbours are computed on read from active (published) beds, not stored; a garden has few beds, so the O(n²)
  pass is cheap. Only manual corrections are stored, in `bed_neighbour_override(bed_a, bed_b, neighbour)` with
  `bed_a < bed_b`. An override that agrees with the computed result is deleted, so changing the threshold or moving
  a bed never leaves stale rules except for genuine disagreements.
- `GET/PUT/POST /api/neighbours` is admin-only. The editor shows the setting in the empty side panel and the
  neighbours (bed numbers, manual ones marked) in the bed panel.

## Consequences
- Overrides survive republishing but are ignored while a bed is inactive.
- Gardener-facing neighbour views (later issues) can reuse `neighbourOverview` and expose bed numbers only (ADR-0007).
