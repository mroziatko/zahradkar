# 0015 – Bed assignments

Date: 2026-12-09 · Status: accepted

## Context
Admins assign one or more gardeners to a bed (an admin can be a gardener too), from the editor's bed panel and from
the People page. Removing someone must keep the field book with the bed (ADR-0009).

## Decision
- Table `bed_gardener(bed_id → bed, user_id → user, created_at)`, primary key (bed, user): many gardeners per bed
  and many beds per gardener. Any user, including an admin, can be assigned.
- Only beds in the `bed` table can be assigned, i.e. published beds (ADR-0013). The editor panel says "publish first"
  for a bed that was only drawn.
- Removing deletes only the link row; the bed and its future field book are untouched. Beds that leave the map turn
  inactive and keep their links. Deleting a user deletes their links.
- `GET/POST/DELETE /api/assignments` is admin-only and returns names/e-mails, which is allowed for admins (ADR-0007).
  The People page uses the same module through server actions.

## Consequences
- Gardener-facing views derive "my beds" and neighbours' bed numbers from this table without loading other users' names.
- No notifications on assignment yet (ADR-0010 channels come later).
