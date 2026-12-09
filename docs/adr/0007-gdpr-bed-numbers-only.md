# 0007 – Other gardeners are shown as bed numbers only

Date: 2026-12-09 · Status: accepted

## Context
The design showed neighbours' names, who reported pests and who shares seedlings. Under GDPR this is personal
data shown to people who don't need it.

## Decision
- Gardeners see other gardeners only as bed numbers (e.g. "B5"), everywhere except the board.
- On the board, authors appear under a display name they choose.
- Gardeners see what grows on neighbouring beds, not their field books.
- Waitlist: explicit consent in the public form; entries deleted N months (default 12) after assignment or withdrawal.
- Deleting an account keeps field-book entries authored as "former gardener" and deletes their photos.

## Consequences
- Views for gardeners must never load other users' names; queries select bed numbers only.
- Admins still see names (they manage people).
