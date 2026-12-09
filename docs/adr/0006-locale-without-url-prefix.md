# 0006 – Slovak and English, locale without URL prefix

Date: 2026-12-09 · Status: accepted

## Context
The first garden is Slovak; other gardens may not be. Links in e-mails and shared URLs should not depend on language.

## Decision
next-intl without i18n routing. Locale comes from the `locale` cookie, then the browser's language, then
`DEFAULT_LOCALE`, then `sk`. Strings live in `web/messages/{sk,en}.json`. Plants will be keyed by their Latin name
with names per language.

## Consequences
- Adding a language is a new JSON file and an entry in `locales`.
- Pages are always dynamic (they read cookies), which suits an authenticated app anyway.
