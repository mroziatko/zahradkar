# 0030 – Public waitlist: verified e-mail, honeypot, rate limit

Date: 2026-12-09 · Status: accepted

## Context
Issue #20: people without an account apply for a bed through a public form (ADR-0005, ADR-0007). The e-mail must be
verified by a link, spam is fought without a CAPTCHA, and consent is explicit.

## Decision
- Table `waitlist` (name, unique lowercase e-mail, preference raised/ground/shared/any, note, `consent_at`,
  `verified_at`, `token_hash`). Applicants are not users, so they cannot sign in (ADR-0005).
- The form at `/waitlist` is a plain HTML form posting to `POST /api/waitlist` (no JavaScript needed) and redirecting
  back. The consent checkbox is required server-side.
- The verification link `/waitlist/verify?token=...` carries a random token; only its SHA-256 is stored. A new
  submission for an unverified e-mail replaces the row and the token; a verified e-mail is left untouched and no mail is
  sent. The answer is the same in every case, so the form does not reveal who is on the list.
- Opening the link sets `verified_at` (GET with a side effect, accepted: the token is unguessable and the action idempotent).
- Spam: a hidden `website` field (filled in = silently dropped) and 5 submissions per hour per client address, counted in
  process memory. The client address is the last `X-Forwarded-For` entry (appended by our reverse proxy; earlier entries are client-forged), so the limit is only trustworthy behind that proxy. No CAPTCHA, no third-party script.
- The e-mail uses template `waitlistverify` (editable by the admin like the others, must contain `{url}`).

## Consequences
- The rate limit is per server process and resets on restart; a multi-instance deployment needs a shared store.
- Unverified rows are not yet purged, and the admin list, offers and retention deletion belong to later M5 issues.
