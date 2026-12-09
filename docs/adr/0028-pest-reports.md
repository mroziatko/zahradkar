# 0028 – Pest reports

Date: 2026-12-09 · Status: accepted

## Context
ADR-0024 alerts gardeners when a pest entry is written in a bed's field book, but the entry is private to the bed and
nobody can confirm or close it. Issue #18 asks for a shared report on a bed, a map point or the whole garden.

## Decision
- Tables `pest_report` (scope `bed|point|garden`, `bed_id`, `x`/`y` in map metres, title, note, optional photo,
  `resolved_at`) and `pest_confirmation` (one row per gardener and report, cascade).
- Every signed-in user reads and files reports (`/pests`, `/api/pests`). The reporter is never shown (ADR-0007):
  `author_id` only decides who may resolve and who may not confirm, and is `ON DELETE SET NULL`.
- Others confirm ("I see it too") once each; not the reporter, not a resolved report. The reporter or an admin resolves.
  Open reports are listed before resolved ones.
- Alerts reuse the `pest` notification category and radius (ADR-0024): bed scope from the bed's shape, point scope from
  the point (a zero-radius circle, "near bed X" names the nearest bed), garden scope to every user except the reporter
  through the new template `pestgarden` (follows the `pest` switch). Templates gained the `{title}` placeholder.
- A report photo is readable by every signed-in user (`/files/:id`), unlike a field-book photo.
- A pest field-book entry still alerts as before; its new "report to the garden" tick additionally puts the same pest
  (bed scope, same photo) on the shared list without a second alert (`report: true` on the entry POST).
- Points are picked on a plain SVG of the published map (tap), no search or snapping.

## Consequences
- Reports are never edited or deleted; the list shows the newest 200.
- A garden-wide report mails every user who has the pest category on; large gardens may want a rate limit later.
- A resolved report cannot be reopened; file a new one.
