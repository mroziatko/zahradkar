# 0031 – Waitlist offers: one-click accept, reminder instead of auto-pass

Date: 2026-12-09 · Status: accepted

## Context
Issue #21: the admin offers a free bed to the next applicant; accepting must be one click and create the account
(ADR-0005 invite-only). ADR-0011 cut automatic passing of unanswered offers.

## Decision
- Offer state lives on the `waitlist` row: `offer_bed_id`, `offer_token_hash` (SHA-256 of the link token), `offered_at`,
  `reminder_at`. One open offer per applicant; only verified applicants can be offered a bed.
- A free bed is an active bed with no gardener and no open offer pointing at it. The queue is ordered by `created_at`
  and the admin picks who gets an offer (no automatic choice).
- The offer e-mail uses the editable template `waitlist` (`{bed}`, `{url}`; `{url}` required like the sign-in template).
- `GET /waitlist/accept?token=` only redirects to a confirm page (mail scanners and link previews open links);
  the confirm button POSTs the token to `/waitlist/accept`, which runs in one transaction: creates the user (role gardener, no name copied) or reuses one
  with that e-mail, assigns the bed, deletes the waitlist row (data minimisation, ADR-0007). The user then signs in with
  the usual e-mail link. Unguessable token, single use.
- After 7 days without an answer the admin list flags the offer and each admin gets one e-mail (template
  `waitlistreminder`, e-mail only), sent by an hourly in-process timer and by the cron endpoint. The offer stays open.
- The admin can withdraw an offer or remove an entry.

## Consequences
- A unique index on `offer_bed_id` makes two concurrent offers for the same bed impossible; the loser gets an error.
- If the offer mail fails, the offer is cleared again so the admin can retry.
- An accepted bed that someone else was assigned meanwhile is shared, not refused (assignments allow several gardeners).
- Accepting now closes the entry instead of deleting it; retention deletion is ADR-0032.
