# 0017 – Gardener map view

Date: 2026-12-09 · Status: accepted

## Context
Gardeners need a mobile map showing their bed, with neighbours identified by number only (ADR-0007).

## Decision
- `/map` is a server-rendered SVG page (no client JavaScript) from the published map (ADR-0013). Own beds
  (`bed_gardener`) are coloured and are links to `/bed/[id]`; neighbours (ADR-0016) are grey with their bed number;
  every other bed is grey and unlabelled.
- The payload is built from the published map and bed ids only: it never queries the user table for other people, so no
  names or e-mails can reach the page.
- `/bed/[id]` is a placeholder bed screen (number, kind, area, neighbour numbers). It is open to the bed's gardeners and
  admins; anyone else gets 404. The field book and plantings come with later issues.
- The map is fitted to the screen; pan and zoom are not included yet.

## Consequences
- A later "my bed" screen replaces the placeholder at the same URL.
