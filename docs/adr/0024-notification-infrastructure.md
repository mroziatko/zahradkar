# 0024 – Notification infrastructure

Date: 2026-12-09 · Status: accepted

## Context
ADR-0010 chose pluggable channels with e-mail and Web Push first. ADR-0023 sends alert mail directly. Sign-in e-mail
was English only. The board and tasks do not exist yet, so only some instant categories have a trigger.

## Decision
- `lib/notify`: a `Channel` interface (`id`, `available()`, `send()`), channels `email` (nodemailer) and `push`
  (`web-push`, VAPID keys from `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`; unavailable when unset). `notify(key, userIds, vars)`
  applies each user's categories and channels and sends; one failing channel is logged and does not stop the others.
- Categories a gardener can switch: pest, task, pinned, digest. Waitlist offers always go by e-mail only. Only pest
  (on a `pests` field-book entry) and digest have a trigger today; task, pinned and waitlist wait for their features.
- Preferences live in `notification_pref` (categories, channels, pest radius in metres, 0 = whole garden). No row means
  the garden defaults in `garden_settings` (default 5 m), editable by the admin at `/admin/notifications`.
- Pest alerts go to gardeners (not the reporter) whose nearest bed is within their own radius of the reported bed
  (edge distance, `shapeDistance`). Messages name only the bed number (ADR-0007).
- Templates: built-in sk/en text in code (`templates.ts`); admin overrides in `notification_template` (key, language),
  with `{bed} {beds} {count} {url}` placeholders. Clearing both fields restores the built-in text.
- Language: `user.locale`, set when the user switches language or saves settings; fallback is the request language,
  then `DEFAULT_LOCALE`. The sign-in e-mail uses it through a custom Auth.js `sendVerificationRequest`.
- Web Push subscriptions: `push_subscription`, managed by `POST/DELETE /api/notifications/push`; the service worker is
  `public/sw.js`. Gone subscriptions (404/410) are deleted on send.
- Weekly digest = entries by others in the gardener's beds during the last 7 days. `runDigest()` runs from an hourly
  timer in the web process (`instrumentation.ts`, Mondays UTC) and from `GET /api/cron/digest` with `Bearer $CRON_SECRET` (404 when the secret
  is unset) for Vercel Cron or any external scheduler (schedule it weekly). Both go through `runDigest()`, which sends
  at most once per six days via an atomic update of `garden_settings.last_digest_at`, so they never double-send.
- Security: push endpoints are accepted only on known push services (FCM, Mozilla, Windows, Apple) so the server
  cannot be made to call internal URLs. No default VAPID keys or cron secret are committed; both are opt-in env.
- A sign-in template override must contain `{url}`, otherwise it is rejected.

## Consequences
- A new channel (Telegram, WhatsApp) is one object in `channels`; notification logic does not change.
- The timer runs in every web instance; the atomic claim prevents duplicates, but a serverless host without a
  long-lived process must use the cron endpoint.
- ADR-0023 alert mail still uses its own `mail()`; moving it to `notify()` needs a "remind" template and is left for later.
- Real push delivery is not covered by e2e (needs a browser push service); subscription handling and category
  and radius logic are.
