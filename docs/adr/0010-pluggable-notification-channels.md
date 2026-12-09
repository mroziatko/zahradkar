# 0010 – Pluggable notification channels; MVP push and e-mail

Date: 2026-12-09 · Status: accepted; built (ADR-0024)

## Context
WhatsApp was requested. Its Business Cloud API needs a verified Meta business account per garden, approved
templates, per-message fees and storing phone numbers. Unofficial libraries break WhatsApp's terms.

## Decision
- Notifications go through a small channel interface. First version: Web Push and e-mail.
- Instant: pest reported within the gardener's radius (default 5 m) or garden-wide, task assigned/due, new pinned post.
  Weekly e-mail digest: co-gardener changes and new board posts. Waitlist offers: e-mail only.
- Gardeners choose categories, channels and radius. Admins edit message templates and defaults.
- WhatsApp and Telegram are later optional channels.

## Consequences
- A garden that sets up Meta or a Telegram bot can add a channel without touching notification logic.
- Scheduled work (digest, reminders) needs a cron trigger: Vercel Cron or a container cron.
