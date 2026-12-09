# 0005 – Invite-only, passwordless sign-in

Date: 2026-12-09 · Status: accepted

## Context
Only gardeners and admins of one garden should have accounts. OAuth providers need each deployment to register
its own app; Apple sign-in needs a paid developer account.

## Decision
- Sign-in with an e-mail link (Auth.js e-mail provider); Google only when `AUTH_GOOGLE_ID/SECRET` are set; no Apple or Facebook.
- Invite-only: the `signIn` callback admits only e-mails already in the database. `ADMIN_EMAIL` bootstraps the first admin.
- Roles: `admin` and `gardener`; several admins allowed; an admin may also tend a bed. Admins can't change their own role.
- Database sessions (Auth.js Drizzle adapter).

## Consequences
- No passwords to store or reset.
- Every instance needs an SMTP server.
- Applicants without an account use the public waitlist form instead (planned).
