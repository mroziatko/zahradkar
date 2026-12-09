# 0019 – Bed sections: own table, sections in map metres, mobile split editor

Date: 2026-12-09 · Status: accepted

## Context
ADR-0009 says a bed is split into free-form sections (split line, pen shape, circle) and plantings will belong to a
section. Issue #9 builds the editor and needs a place to store sections.

## Decision
- Table `bed_section` (id, bed id, position, shape, area): sections are rows, not part of the map document, because
  gardeners (not only the admin) edit them and plantings will reference their ids. Letters A, B, … come from `position`.
- A shape is a polygon or circle in the same map metres as the bed. A bed without rows is one section: the whole bed.
- `PUT /api/beds/:id/sections` replaces the whole list (last write wins; co-gardeners are equals, ADR-0009). The server
  validates it (`validateSections`): 1 to 26 sections, ids unique within the bed (primary key is bed id + section id, so beds never collide), every polygon point on the bed and every circle wholly on it (1 cm tolerance), minimum area.
  `GET` and `PUT` are allowed for the bed's gardeners and the admin; others get 404.
- The split line cuts the selected polygon section into two by half-plane clipping. Pen shapes and circles are added as
  new sections; they may overlap another section (a circle "inside" B), and areas are not subtracted from each other.
- Publishing a map in which a bed has another shape removes that bed's sections, since they would no longer lie on it.
- The editor is one client component at `/bed/[id]/split` (mobile layout of the design), with the pure logic in
  `lib/map/sections.ts` and the shared undo helpers of ADR-0014. Straight lines only (ADR-0011).

## Consequences
- Plantings (later issue) can reference `bed_section.id`; saving sections regenerates rows, so that issue must keep
  ids stable (the editor does) and decide what happens to plantings of a deleted section.
- Overlapping sections are possible; summed areas can exceed the bed's area.
- A concave bed cut into more than two pieces by one line stays as one piece per side.
