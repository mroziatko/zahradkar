# 0002 – One PWA for gardeners and admins

Date: 2026-12-09 · Status: accepted

## Context
Gardeners use phones in the garden; admins draw maps and manage people on a computer. Native apps would
require every self-hosting garden to publish to the App Store and Google Play.

## Decision
One web app installed as a PWA. Mobile layout for gardener screens, desktop layout for admin screens.
Notifications via Web Push (on iPhone only when the app is added to the home screen).

## Consequences
- One codebase, one deployment.
- iOS push needs "Add to Home Screen"; e-mail stays the fallback channel.
