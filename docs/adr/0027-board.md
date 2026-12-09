# 0027 – Board: posts, comments and display names

Date: 2026-12-09 · Status: accepted

## Context
ADR-0007 makes the board the only place gardeners are named, under a display name they choose. `user.display_name`
existed but nothing set it. Issue #17 asks for categorised posts, pinning and comments.

## Decision
- Tables `post` (category operations/community/exchange, title, body, pinned, author) and `post_comment` (cascade on
  post). `author_id` is `ON DELETE SET NULL`: shown as "former gardener".
- Any signed-in user reads the board; writing needs a display name, set on the board itself (`PUT /api/display-name`,
  1-40 characters). Without one, posting and commenting answer 409 and the page shows the name form instead.
- Only the admin pins (`PUT /api/board/:id/pin`); pinned posts sort first, then newest. The list shows the newest 100.
- Names are never the real name: the board queries select `display_name` only, never `name` or e-mail. Display names
  are not unique; this is deliberate pseudonymity, not identity.
- Posts and comments are added, not edited or deleted; moderation (delete, edit) comes with a later issue.
- Same single-column page on mobile and desktop, reached from the Board tab (ADR-0026); no side panels from the
  canvas (pests and tasks live elsewhere, ADR-0011).

## Consequences
- The Board tab placeholder is replaced; `nav.soon` is still used by Tasks.
- Display names cannot be changed after the first choice until a profile page exists.
