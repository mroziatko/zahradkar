# 0032 – Retention of waitlist data and account deletion

Date: 2026-12-09 · Status: accepted

## Context
ADR-0007 promised that waitlist entries are deleted N months (default 12) after assignment or withdrawal and that
deleting an account keeps field-book entries as "former gardener" and deletes the photos. Until now entries were
deleted at once and no account could be deleted.

## Decision
- A waitlist entry is closed, not deleted, when the applicant accepts an offer or the admin removes it (withdrawal):
  `waitlist.closed_at` is set, offer fields and link hash are cleared, and the entry leaves the admin list.
  `purgeClosed` deletes entries closed more than `WAITLIST_RETENTION_MONTHS` (default 12) ago. It runs hourly in
  process and on the cron endpoint (`purged` in the response).
- Applying again with an e-mail that has a closed entry reopens it as unverified with a new verification link.
- `lib/account.ts` `deleteAccount`: deletes the user's uploaded objects from S3 first, then in one transaction their
  file rows, verification tokens, waitlist rows with that e-mail and the user. Foreign keys do the rest: `author_id`
  of field entries, posts, comments, pest reports and tasks becomes null (shown as "former gardener"), sessions,
  accounts, preferences, push subscriptions and confirmations cascade.
- A gardener deletes their own account on `/account` (confirmation checkbox); the admin can delete a gardener on the
  people page. Admins cannot be deleted (demote first), so the last admin stays and files the admin uploaded for the
  map are not lost.

## Consequences
- The waitlist consent text now says "12 months", matching the default; a deployer who changes the setting must adjust the text.
- If an S3 delete fails the account stays and the deletion can be retried; objects already deleted are skipped (404 is fine).
- Field-book text a gardener wrote stays; it may contain personal data they typed. Not scrubbed (out of scope).
