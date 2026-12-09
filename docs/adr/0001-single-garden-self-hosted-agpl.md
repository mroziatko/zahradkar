# 0001 – One garden per deployment, open source under AGPL-3.0

Date: 2026-12-09 · Status: accepted

## Context
The app starts for one real garden but should be reusable by any community garden. Running a shared
multi-garden service would need tenancy, billing and an operator.

## Decision
Each garden deploys its own instance. The code has no tenant concept. The project is licensed AGPL-3.0, so
anyone who runs a modified version as a service must publish their changes.

## Consequences
- Simpler data model and authorization: everything in the database belongs to one garden.
- Deploying must be easy for volunteers (see ADR-0004).
- A hosted multi-garden offering would need a new ADR and a tenant column everywhere.
