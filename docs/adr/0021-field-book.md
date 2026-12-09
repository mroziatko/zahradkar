# 0021 – Field book: entries per bed, authors named to co-gardeners only

Date: 2026-12-09 · Status: accepted

## Context
ADR-0009 gives every bed a field book (planting, care, harvest, pests; optional photo and section) that outlives
tenants. ADR-0007 hides other gardeners' names, and ADR-0012 left photo access as a shortcut.

## Decision
- Table `field_entry` (bed, optional section without foreign key like plantings, type, title, note, optional file,
  author). The entry date is its creation time. Entries are added, not edited or deleted.
- Only the bed's gardeners and the admin read or write it: page `/bed/:id/book` and `GET/POST /api/beds/:id/field-book`
  (`?type=`, `?section=` filter). Other gardeners get 404.
- The author is shown by display name (else name) only while that person still tends the bed (join on `bed_gardener`).
  Unassigning keeps the entries (ADR-0009) but they then show "former gardener", so a new tenant never learns an earlier
  tenant's name. `author_id` is `ON DELETE SET NULL` and shows the same way.
- A photo is uploaded first through `/api/files`; an entry may attach only the author's own file that no entry uses yet
  (unique `field_entry.file_id`; the plan confirmation and the insert run in one transaction).
  `/files/:id` for a file attached to an entry requires the bed's gardener or admin; a gardener's file attached to nothing
  only that gardener or the admin; admin uploads (map underlay) stay readable by any signed-in user.
- The timeline shows the newest 200 entries; paging comes when a bed needs it.
- A "planting" entry may name a planned planting of this season; it is confirmed with `confirmPlanting` (ADR-0020).

## Consequences
- Deleting an account must also delete its entry photos (ADR-0007); there is no account deletion yet, so that step
  comes with it.
- Entries cannot be corrected; add an editing issue if gardeners ask.
- Notifications and "days without an entry" (ADR-0009, ADR-0010) read `field_entry` later.
