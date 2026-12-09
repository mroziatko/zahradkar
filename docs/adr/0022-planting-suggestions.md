# 0022 – Planting suggestions: computed on read from neighbours' plantings

Date: 2026-12-09 · Status: accepted

## Context
A gardener planning a bed wants to know which plants suit the crops next door. Neighbours (ADR-0016), plantings
(ADR-0020) and the companion table (ADR-0018) already exist; ADR-0007 forbids showing other gardeners' names.

## Decision
- Suggestions are computed on read by the pure `suggest` in `lib/plants/suggest.ts`; nothing is stored.
- Input: the bed's neighbours and their plantings (planned or planted) in one season, this year or next
  (`?season=`). Per neighbour, a plant's fit is `bad` if any crop pair is bad, else `good` if any is good, else
  `neutral` if a pair is known, else `unknown` (also when the neighbour has no plantings in that season).
- Ranking: plants with no `bad` neighbour first, then most `good` neighbours, then fewest `unknown`, then name order
  of the plant list. Verdict: `conflict` (any bad), `fit` (any good), else `neutral`.
- Page `/bed/:id/suggest`, server-rendered, same access as the bed screen. Neighbours are shown as bed number plus
  crop names, never gardeners (ADR-0007).

## Consequences
- Unknown pairs are never treated as good or bad; growing the companion table improves results without code changes.
- Not covered yet: the design's "propose this to the neighbour for approval" button and sowing-month filtering;
  both need notifications (#14) or are cut by ADR-0011.
- Own-bed history and rotation are not considered.
