# 0008 – Map as SVG in metres, geometry in code

Date: 2026-12-09 · Status: accepted; data model and geometry built (#3), editor built (#4, ADR-0014)

## Context
Neighbour detection (1.5 m), pest alerts (5 m radius) and bed areas need real distances. A garden is a few
thousand m²; a GIS stack would be heavy for self-hosters.

## Decision
Store shapes as coordinates in metres in a local plane. The admin sets the scale by entering the real length of
one edge. Render with SVG; compute areas and distances in TypeScript. No map library, no PostGIS.
First-version tools: polygon/rectangle, circle, point objects (tree, building), path line, edge length input,
optional photo underlay to trace. No curves or freehand.

## Consequences
- Distances are approximate, which is fine at garden scale.
- No geographic coordinates; a satellite basemap would need a new ADR.
