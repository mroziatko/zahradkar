# 0018 – Plant database and companion table

Date: 2026-12-09 · Status: accepted

## Context
Planting suggestions need plants with names, sowing/planting months and a good/bad/neutral relation between pairs.
Gardeners should be able to suggest missing plants; the admin keeps the list clean.

## Decision
- Table `plant`: id, Latin name (unique, case-insensitive), SK and EN names (optional, display falls back to the other
  language, then Latin), `sow_months` and `plant_months` as integer arrays (1-12), `status` approved/proposed,
  `proposed_by`.
- Table `plant_companion`: one row per pair with `plant_a < plant_b`, relation good/bad/neutral; no row means unknown.
  Deleting a plant cascades to its pairs.
- Seed: a hand-written starter list (15 plants, 19 pairs) in `lib/plants/seed.ts`, inserted on server start only when The seed runs in one transaction, so it is all-or-nothing and concurrent starts are harmless.
  `plant` is empty so admin edits are never overwritten. Pairings are common gardening knowledge, cross-checked with
  Wikipedia's "List of companion plants"; only facts (pairs, months) were taken, no text, so no licence terms apply.
  Months are for central Europe.
- Mutations go through one form-posting route `POST /api/plants` (`action` field), admin-only except `propose`, which
  any signed-in user may call and which creates a `proposed` plant. Forms post to it directly; the same route serves e2e.
  Safe because the session cookie is SameSite=Lax.
- Gardeners see approved plants and their own proposals; other people's proposals are never shown (ADR-0007).
  Rejecting a proposal deletes it.

## Consequences
- Month calendar and companion lists are plain server-rendered pages; the greenhouse tab and "fits neighbours" filter
  from the design come with planting suggestions.
- A bigger public dataset can be imported later with a new migration or script.
