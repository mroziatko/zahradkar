# Architecture decision records

Format: context, decision, consequences. Status is `accepted` unless noted. Add a new file for each decision,
numbered in order; to change a decision, add a new ADR that supersedes the old one.

| # | Decision | Status |
|---|---|---|
| [0001](0001-single-garden-self-hosted-agpl.md) | One garden per deployment, open source under AGPL-3.0 | accepted |
| [0002](0002-one-pwa.md) | One PWA for gardeners and admins | accepted |
| [0003](0003-nextjs-fullstack.md) | Next.js full-stack app in TypeScript | accepted |
| [0004](0004-postgres-drizzle-migrations-on-start.md) | Postgres only, Drizzle, migrations on server start | accepted |
| [0005](0005-invite-only-passwordless-sign-in.md) | Invite-only, passwordless sign-in | accepted |
| [0006](0006-locale-without-url-prefix.md) | Slovak and English, locale without URL prefix | accepted |
| [0007](0007-gdpr-bed-numbers-only.md) | Other gardeners are shown as bed numbers only | accepted |
| [0008](0008-map-svg-in-metres.md) | Map as SVG in metres, geometry in code | accepted; model built (#3), editor built (#4) |
| [0009](0009-bed-sections-and-plantings.md) | Beds split into free-form sections; plantings have season and status | accepted; sections built (ADR-0019), plantings built (ADR-0020) |
| [0010](0010-pluggable-notification-channels.md) | Pluggable notification channels; MVP push and e-mail | accepted; built (ADR-0024) |
| [0011](0011-mvp-scope-cuts.md) | Features left out of the first version | accepted |
| [0012](0012-s3-storage-seaweedfs.md) | S3-compatible storage; SeaweedFS for local Docker | accepted |
| [0013](0013-map-document-and-bed-table.md) | Map as one draft/published document; beds mirrored into a table | accepted |
| [0014](0014-map-editor-client-side.md) | Map editor: one client component over pure helpers, autosave by debounce | accepted |
| [0015](0015-bed-assignments.md) | Bed assignments: a link table to published beds, admin-only API | accepted |
| [0016](0016-neighbour-detection.md) | Neighbours by edge distance within a garden threshold, plus manual overrides | accepted |
| [0017](0017-gardener-map-view.md) | Gardener map: own bed linked, neighbours by number, others grey | accepted |
| [0018](0018-plant-database.md) | Plant database: Latin-keyed plants, pair table, proposals approved by the admin | accepted |
| [0019](0019-bed-sections-table.md) | Bed sections: own table, sections in map metres, mobile split editor | accepted |
| [0020](0020-plantings.md) | Plantings: season is a calendar year, section link without foreign key | accepted |
| [0021](0021-field-book.md) | Field book: entries per bed, authors named to co-gardeners only | accepted |
| [0022](0022-planting-suggestions.md) | Planting suggestions: computed on read from neighbours' plantings and the companion table | accepted |
| [0023](0023-unmaintained-bed.md) | Unmaintained bed: counter from field-book entries, anonymous remind and report | accepted |
| [0024](0024-notification-infrastructure.md) | Notifications: channel interface, per-user preferences, templates in the database, digest by timer or cron endpoint | accepted |
| [0025](0025-pwa-shell.md) | PWA shell: manifest, hand-written service worker, install button | accepted |
| [0026](0026-mobile-tab-bar.md) | Mobile tab bar: five tabs in the root layout, /bed redirects to own bed, placeholders for Board and Tasks | accepted |
| [0027](0027-board.md) | Board: posts, comments, pinning, display name chosen on the board | accepted |
| [0028](0028-pest-reports.md) | Pest reports: scope bed, point or garden, anonymous reporter, confirmations, field-book opt-in | accepted |
| [0029](0029-tasks.md) | Tasks: recurring, computed period key, claim and complete per occurrence | accepted |
| [0030](0030-public-waitlist.md) | Public waitlist: own table, e-mail verified by hashed token, honeypot and in-memory rate limit | accepted |
| [0031](0031-waitlist-offers.md) | Waitlist offers: one-click accept creates the account, reminder after 7 days instead of auto-pass | accepted |
| [0032](0032-retention-and-account-deletion.md) | Retention: closed waitlist entries purged after 12 months; account deletion keeps entries as "former gardener" | accepted |
| [0033](0033-deployment-targets.md) | Deployment: one guide for Vercel + Neon and own server, weekly Vercel cron | accepted |
| [0034](0034-local-dev-sign-in.md) | Local test sign-in without e-mail, only with DEV_LOGIN=true on an http://localhost AUTH_URL | accepted |
| [0035](0035-map-editor-navigation-and-locks.md) | Map editor: wheel and keyboard navigation, pan tool, locked objects | accepted |
