# 0023 – Unmaintained bed: counter from field-book entries, anonymous remind and report

Date: 2026-12-09 · Status: accepted

## Context
ADR-0011 keeps "remind" and "tell the admin" instead of neighbours writing into another bed. ADR-0021 left "days
without an entry" to read `field_entry`; ADR-0010's notification channels are not built yet.

## Decision
- Days without an entry for a bed = whole UTC days since the newest field-book entry by anyone, or since the newest
  assignment when there is none, not counting days in the admin's winter months (default Dec-Feb). Computed on read
  (`lib/beds/unmaintained-days.ts`). Beds without gardeners are not counted.
- The admin sets the threshold (default 14 days) and winter months in `garden_settings` (`/admin/unmaintained`).
- A gardener sees the counter of the beds next to theirs on the bed screen, by bed number only (ADR-0007). Over the
  threshold they may "remind" (e-mail to the bed's gardeners) or "tell the admin" (e-mail to admins plus an open report
  on `/admin/unmaintained`, resolved by the admin). Both go through `POST /api/beds/:id/alerts`.
- Anonymous: mails and the admin page never name the sender. `bed_alert.sender_id` exists only to allow one reminder and
  one report per sender and bed per week (HTTP 429 afterwards); it is never read for display.
- Allowed only from a bed that is a neighbour (ADR-0016) of the target and only while the target is over the threshold.
- Mail is sent directly with nodemailer through `EMAIL_SERVER`; a failure is logged, the alert row stays.

## Consequences
- No push channel, retry or per-user opt-out yet; ADR-0010's notification work should take over `mail()` in `lib/beds/unmaintained.ts`.
- The mail text is bilingual (reminder) or English (admin) because recipients have no stored locale.
- The counter treats a bed with several gardeners as one: any entry resets it.
