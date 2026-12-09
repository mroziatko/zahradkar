# 0029 – Tasks: recurring, one assignee or none, completion per occurrence

Date: 2026-12-09 · Status: accepted

## Context
Issue #19 asks for recurring tasks (daily, weekly, monthly, seasonal) that have one assignee or none, can be claimed by
anyone, are completed per occurrence, and are shown to gardeners as "Mine" and "Open" while the admin manages them.

## Decision
- Tables `task` (title, note, recurrence, nullable `assignee_id`, `ON DELETE SET NULL`) and `task_completion`
  (primary key task + period, cascade on task). No row is generated per occurrence: the current occurrence is a
  computed key (`lib/tasks/period.ts`: `2026-12-09`, `2026-W50`, `2026-12`, `2026-winter`), and a completion row means
  "done in that period". A new period is therefore open again without a timer.
- Weeks are ISO weeks, seasons are meteorological (winter = Dec-Feb, named after its starting year), all in UTC.
- Claim is an atomic `UPDATE ... WHERE assignee_id IS NULL`; a taken task answers 409. Only the assignee can release.
  The assignee completes; anyone may complete an unassigned task. Completing twice in a period answers 409.
- Only the admin creates, assigns and deletes (`/admin/tasks`, `/api/tasks`). Names stay hidden (ADR-0007): gardeners
  see only their own and unassigned tasks; the admin sees assignees by e-mail.
- Task groups and reminders are out of scope (ADR-0011).

## Consequences
- The Tasks tab placeholder is replaced; `nav.soon` is no longer used.
- Completion history is kept per period but not yet shown; deleting a task deletes its history.
- Garden time zone is UTC until configurable (`shortcut:` comment in `lib/tasks/tasks.ts`).
