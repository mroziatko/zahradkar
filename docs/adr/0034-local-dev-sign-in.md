# 0034 – Local test sign-in without e-mail

Date: 2026-12-15 · Status: accepted

## Context
Signing in locally means requesting a link and opening it from Mailpit, which slows down manual testing.
Auth.js credentials sign-in does not work with database sessions (ADR-0005).

## Decision
- With `DEV_LOGIN=true` the sign-in page shows a second form: enter an e-mail and get signed in at once.
- It keeps the invite rule: only e-mails in the database or `ADMIN_EMAIL` (created as admin on first use).
- Test accounts: one-click buttons for `ADMIN_EMAIL`, `gardener1@hriadka.local` and `gardener2@hriadka.local`;
  the two gardeners are created on first use, without a bed.
- The server action inserts a row into the Auth.js `session` table and sets the `authjs.session-token` cookie,
  so the rest of the app sees a normal database session.
- It works only when `AUTH_URL` is `http://localhost` or `http://127.0.0.1`. A production copy of
  `docker-compose.yml` that keeps `DEV_LOGIN=true` still has it off, because its `AUTH_URL` is public.
- `docker-compose.yml` and `.env.example` turn it on by default.

## Consequences
- Anyone who can reach a local instance can sign in as any invited e-mail. Acceptable on a developer machine.
- The other e2e tests keep using the e-mail link, so the real flow stays covered.
