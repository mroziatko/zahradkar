# 0020 – Plantings: season is a calendar year, section link without foreign key

Date: 2026-12-09 · Status: accepted

## Context
ADR-0009 gives every planting a section, a season and a status `planned` or `planted`, and says a field-book
"Planting" entry confirms a plan. The field book (a later issue) does not exist yet.

## Decision
- Table `planting` (id, bed id, section id, plant id, season, status). A season is a calendar year; the bed screen
  works with this year and the next.
- `section_id` has no foreign key: a never-split bed has a virtual whole-bed section that is not a row (ADR-0019).
  Saving sections deletes plantings of sections that are gone; republishing a bed with another shape deletes all its
  plantings together with its sections.
- Rules (`parsePlanting`): season is this or next year; `planted` only in this year; plant must be approved.
- `GET/POST/PATCH/DELETE /api/beds/:id/plantings` with the same access as sections (the bed's gardeners and the admin).
  `PATCH` confirms a plan (this year only). The bed screen calls it with a "Mark planted" button.
- Plantings are deleted when their plant is deleted.

## Consequences
- The field-book "Planting" entry (#11) must call `confirmPlanting` instead of adding its own path.
- Crop history is lost when a bed is redrawn or a section deleted; acceptable until rotation advice needs it.
- Neighbour suggestions can read `planting` for planned and planted crops.
