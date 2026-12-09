# 0004 – Postgres only, Drizzle, migrations on server start

Date: 2026-12-09 · Status: accepted (supersedes the earlier idea of SQLite)

## Context
SQLite was considered for easy self-hosting, but Vercel has no persistent disk. Supporting two databases doubles
testing.

## Decision
Postgres only: Neon (or similar) on Vercel, `postgres:17` in Docker. Drizzle ORM with SQL migrations committed in
`web/drizzle`. The server applies pending migrations on start (`src/instrumentation.ts`).

## Consequences
- Deployers never run a migration command.
- Parallel cold starts may race on migrations; acceptable for one-garden traffic, revisit if it fails.
