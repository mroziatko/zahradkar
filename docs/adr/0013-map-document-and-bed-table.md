# 0013 – Map as one draft/published document; beds mirrored into a table on publish

Date: 2026-12-09 · Status: accepted

## Context
The admin edits the map for a while before gardeners should see it ("draft, saved automatically" → "publish").
Beds also need stable identities: assignments, sections and the field book will reference them.

## Decision
- The map is one JSON document (`GardenMap`, coordinates in metres) in a single-row table `garden_map` with
  `draft` and `published` columns. The editor saves the whole draft; the server validates every field.
- Saves carry the `updatedAt` the editor loaded; a stale save gets `409 Conflict` instead of overwriting another admin.
- Publishing copies draft → published and mirrors beds into the `bed` table: id = the map feature id, number
  (upper-case, unique among active beds), kind, shape and area. Beds that left the map become inactive, never deleted.
- APIs: `GET /api/map` (published, any user), `GET /api/map?draft`, `PUT /api/map`, `POST /api/map/publish` (admin).

## Consequences
- Simple editor save (one request) and simple reads for gardeners (one document).
- Bed ids must stay stable in the editor: renumbering a bed keeps its id, drawing a new one makes a new id.
- The published map JSON holds bed numbers only, so sending it to gardeners reveals no names (ADR-0007).
