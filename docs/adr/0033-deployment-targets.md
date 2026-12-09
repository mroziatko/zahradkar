# 0033 – Deployment targets: Vercel + Neon and own server

Date: 2026-12-09 · Status: accepted

## Context
ADR-0001/0004/0012 allow a hosted and a self-hosted setup but nothing explained how to do either. In-process timers
(digest, reminders, purge) do not run on serverless.

## Decision
- One guide, `docs/deployment.md`: environment reference, Route A (Vercel + Neon + S3 + SMTP), Route B (Docker
  Compose on an own server behind an HTTPS proxy), backups. README links to it.
- `web/vercel.json` schedules `GET /api/cron/digest` weekly (Monday 06:00 UTC) so Vercel does the work the container
  does with timers. Weekly because Hobby allows one run a day at most; Vercel sends `CRON_SECRET` as bearer itself.
- The guide notes that Vercel Hobby is non-commercial only.
- A unit test fails when the app reads an environment variable that the guide does not list.

## Consequences
- Own server needs a hand-edited copy of the compose file; no separate production compose file is maintained.
- On Vercel waitlist reminders and purge run weekly, not hourly; acceptable for 7-day and 12-month periods.
