# 0009 – Beds split into free-form sections; plantings have season and status

Date: 2026-12-09 · Status: accepted; sections built (ADR-0019), plantings built (ADR-0020)

## Context
The design used both "rows" and free-form "sections" for the same bed. Plans for next season and what is
planted now were also mixed.

## Decision
- A bed is split only into free-form sections (split line, pen shape, circle); a row is just a narrow section.
- A planting belongs to a section, has a season, and a status `planned` or `planted`. A "Planting" field-book entry
  confirms a plan.
- The field book belongs to the bed. Entry types: planting, care, harvest, pests; optional photo and section.
- Co-gardeners of a bed have equal rights; no approval flow, only notifications.
- Days without a field-book entry count across all co-gardeners and pause in winter months set by the admin.

## Consequences
- Suggestions for neighbours consider both planned and planted crops, marking plans as such.
- History survives a change of tenant, which helps crop rotation.
