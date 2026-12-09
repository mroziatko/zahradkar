# 0025 – PWA shell

Date: 2026-12-09 · Status: accepted

## Context
ADR-0002 chose one PWA. The service worker so far only showed push messages (ADR-0024) and was registered from the
notification settings page only. The issue mentions Serwist.

## Decision
- Web app manifest from `app/manifest.ts` (standalone, theme `#2e6b3e`, 192/512 px PNG icons in `public/icons`;
  180 px apple-touch-icon in the layout metadata).
- `public/sw.js` stays hand-written, about 20 lines: it precaches only `/offline.html` and serves it when a navigation
  fails. It caches no pages or API answers, because everything is per user and must not leak between sign-ins.
  Serwist is not used: it adds a build plugin and a precache manifest for no gain while there is no offline data.
- `app/Pwa.tsx` registers the worker from the root layout (every page) and shows an install button on `beforeinstallprompt`.
  (The notification page still registers the same worker.)
- Push subscription per device already exists (ADR-0024); this ADR adds the notification icon.

## Consequences
- Offline use shows only a static notice; real offline reading of the map or field book needs a later decision on
  what may be cached per user.
- Bump `CACHE` in `sw.js` when `offline.html` changes.
- iOS offers no install button; users add the app through the share sheet.
