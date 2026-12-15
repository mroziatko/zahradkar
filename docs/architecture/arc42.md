# Hriadka – architecture (arc42)

Diagrams follow the [C4 model](https://c4model.com) and are written in Mermaid, so GitHub renders them.
Decisions live in [`docs/adr`](../adr), behaviour in [`docs/features`](../features) (Gherkin).
Work is tracked in [GitHub issues](https://github.com/mroziatko/zahradkar/issues).

## 1. Introduction and goals

Hriadka is an open-source app for one community garden: a map of beds, each bed's field book, neighbours,
planting suggestions, a board, pest alerts, tasks and a waitlist. Each garden deploys its own instance.

| Priority | Quality goal | Meaning |
|---|---|---|
| 1 | Easy to self-host | A volunteer, not a developer, deploys it: `docker compose up` or Vercel + hosted Postgres. |
| 2 | Privacy (GDPR) | Gardeners see other gardeners only as bed numbers; personal data has retention rules. |
| 3 | Usable on a phone in the garden | One PWA; mobile layout for gardeners, desktop layout for admins. |
| 4 | Small and maintainable | Few moving parts; one database; no service a garden must sign up for besides SMTP. |

Stakeholders: gardeners (mobile users), garden admins (desktop), people on the waitlist (public form), deployers
(volunteers running an instance), contributors (open-source developers).

## 2. Constraints

- License AGPL-3.0 ([ADR-0001](../adr/0001-single-garden-self-hosted-agpl.md)).
- Must run on Vercel (no persistent disk) and on a plain Docker host ([ADR-0004](../adr/0004-postgres-drizzle-migrations-on-start.md)).
- No native apps: they would need every garden to publish to app stores ([ADR-0002](../adr/0002-one-pwa.md)).
- UI in Slovak and English from the start ([ADR-0006](../adr/0006-locale-without-url-prefix.md)).

## 3. Context and scope

```mermaid
C4Context
  title System context (C4 level 1)
  Person(gardener, "Gardener", "Tends a bed, writes the field book, reads the board")
  Person(admin, "Garden admin", "Draws the map, manages people, beds and the waitlist")
  Person(applicant, "Applicant", "Wants a bed; joins the waitlist")
  System(hriadka, "Hriadka", "One instance per garden")
  System_Ext(smtp, "SMTP server", "Sign-in links, notifications, offers")
  System_Ext(google, "Google sign-in", "Optional OAuth provider")
  System_Ext(push, "Browser push services", "Web Push delivery (planned)")

  Rel(gardener, hriadka, "Uses", "HTTPS, phone")
  Rel(admin, hriadka, "Manages", "HTTPS, desktop")
  Rel(applicant, hriadka, "Signs up", "public form")
  Rel(hriadka, smtp, "Sends e-mail", "SMTP")
  Rel(hriadka, google, "Delegates sign-in", "OAuth, optional")
  Rel(hriadka, push, "Sends notifications", "Web Push")
```

## 4. Solution strategy

- **One full-stack Next.js app** (TypeScript) serves pages, server actions and the auth API ([ADR-0003](../adr/0003-nextjs-fullstack.md)).
- **Postgres only**, accessed with Drizzle; migrations run on server start, so no deploy step is needed ([ADR-0004](../adr/0004-postgres-drizzle-migrations-on-start.md)).
- **Invite-only, passwordless sign-in**: an admin adds e-mails; people sign in with a link ([ADR-0005](../adr/0005-invite-only-passwordless-sign-in.md)). Locally, `DEV_LOGIN=true` adds a sign-in without e-mail ([ADR-0034](../adr/0034-local-dev-sign-in.md)).
- **Privacy by default**: other gardeners appear as bed numbers ([ADR-0007](../adr/0007-gdpr-bed-numbers-only.md)).
- **Map in metres as SVG**, geometry computed in code, no GIS database ([ADR-0008](../adr/0008-map-svg-in-metres.md)).

## 5. Building block view

```mermaid
C4Container
  title Containers (C4 level 2)
  Person(user, "Gardener / admin")
  System_Boundary(h, "Hriadka instance") {
    Container(web, "Web app", "Next.js 16, Node 24", "Pages, server actions, Auth.js API, migrations on start")
    ContainerDb(db, "Database", "Postgres 17", "Users, sessions, file metadata, garden map, beds, bed sections, plantings, field-book entries, plants and companion pairs")
    Container(store, "Object storage", "S3-compatible; SeaweedFS locally", "Photos and map underlay (ADR-0012)")
  }
  System_Ext(smtp, "SMTP server")
  System_Ext(push, "Browser push service", "FCM, Mozilla autopush, APNs")
  Rel(user, web, "HTTPS")
  Rel(web, db, "SQL", "postgres-js")
  Rel(web, store, "S3 API", "aws4fetch")
  Rel(web, smtp, "SMTP")
  Rel(web, push, "Web Push (VAPID)", "web-push")
```

Components inside the web app (C4 level 3):

```mermaid
C4Component
  title Web app components (C4 level 3)
  Container_Boundary(web, "Web app") {
    Component(pages, "Pages", "React Server Components", "src/app: login, home, map (gardener map), bed/[id], bed/[id]/book (field book), admin/people, admin/map (server page), plants, admin/plants")
    Component(api, "API routes", "Route handlers", "api/files, files/[id], api/map, api/map/publish; each checks the session")
    Component(editor, "Map editor", "React client component", "/admin/map: draws shapes in metres, autosaves the draft, publishes; wheel and keyboard navigation, locks (ADR-0014, ADR-0035)")
    Component(map, "Map model", "TypeScript", "src/lib/map: types, geometry, validation, draft/publish store")
    Component(storage, "Storage", "aws4fetch", "src/lib/storage.ts; src/lib/upload.ts checks images, 10 MB")
    Component(actions, "Server actions", "Next.js", "src/app/actions.ts and inline actions; every action re-checks the role")
    Component(auth, "Auth", "Auth.js v5", "src/auth.ts: e-mail link, optional Google, invite-only signIn callback, roles in session")
    Component(i18n, "i18n", "next-intl", "src/i18n/request.ts + messages/*.json")
    Component(dbm, "DB access", "Drizzle ORM", "src/db: schema and client")
    Component(mig, "Migrator", "instrumentation hook", "src/instrumentation.ts -> src/migrate.ts")
  }
  ContainerDb(db, "Postgres")
  System_Ext(smtp, "SMTP server")
  Rel(pages, auth, "auth(), requireUser/requireAdmin")
  Rel(pages, actions, "form actions")
  Rel(actions, dbm, "queries")
  Rel(auth, dbm, "Drizzle adapter")
  Rel(mig, db, "applies drizzle/*.sql")
  Rel(dbm, db, "SQL")
  Rel(api, map, "validate, save, publish")
  Rel(editor, api, "GET/PUT /api/map, POST publish, upload underlay")
  Rel(api, storage, "put/get objects")
  Rel(map, dbm, "garden_map, bed")
  Rel(editor, api, "GET/POST/DELETE /api/assignments (bed panel)")
  Rel(api, dbm, "bed_gardener")
  Rel(editor, api, "GET/PUT/POST /api/neighbours (threshold, manual pairs)")
  Rel(api, dbm, "garden_settings, bed_neighbour_override")
  Rel(pages, api, "plant forms POST /api/plants (propose, CRUD, approve, companions)")
  Rel(api, dbm, "plant, plant_companion")
  Rel(pages, dbm, "suggestions page reads neighbours, planting, plant_companion (ADR-0022)")
  Rel(pages, api, "field book: POST /api/beds/:id/field-book; photo via POST /api/files (ADR-0021)")
  Rel(api, dbm, "field_entry")
  Rel(mig, dbm, "seedPlants on empty plant table")
  Rel(pages, api, "split editor (/bed/[id]/split) PUT /api/beds/[id]/sections")
  Rel(api, dbm, "bed_section")
  Rel(pages, api, "bed screen: /api/beds/[id]/plantings")
  Rel(api, dbm, "planting")
  Rel(pages, api, "bed screen: POST /api/beds/[id]/alerts (remind, tell admin; ADR-0023)")
  Rel(api, dbm, "bed_alert, field_entry, garden_settings")
  Rel(api, smtp, "reminder / report e-mail (nodemailer)")
  Component(notify, "Notifications", "TypeScript", "src/lib/notify: channel interface (e-mail, Web Push), templates, preferences, pest radius, weekly digest (ADR-0024)")
  Rel(pages, notify, "field book pest entry -> reportPest")
  Rel(auth, notify, "localized sign-in e-mail")
  Rel(api, notify, "POST /api/notifications/push; GET /api/cron/digest (CRON_SECRET)")
  Rel(mig, notify, "hourly timer -> runDigest (Mondays)")
  Rel(notify, dbm, "notification_pref, push_subscription, notification_template, garden_settings")
  Rel(notify, smtp, "e-mail channel")
  Component(board, "Board", "TypeScript", "src/lib/board, app/board: posts, comments, pinning, display name (ADR-0027)")
  Rel(pages, api, "board: /api/board, /api/board/[id]/comments, /api/board/[id]/pin (admin), PUT /api/display-name")
  Rel(api, board, "validate, store")
  Rel(board, dbm, "post, post_comment, user.display_name")
  Component(pests, "Pest reports", "TypeScript", "src/lib/pests, app/pests: report on a bed, a map point or garden-wide, confirm, resolve (ADR-0028)")
  Rel(pages, api, "pests: GET/POST /api/pests, POST /api/pests/[id]/confirm, PUT /api/pests/[id]/resolve; pest field-book entry with report=true")
  Rel(api, pests, "validate, store")
  Rel(pests, dbm, "pest_report, pest_confirmation")
  Rel(pests, notify, "alertPest: radius or whole garden")
  Component(tasks, "Tasks", "TypeScript", "src/lib/tasks, app/tasks, app/admin/tasks: recurring tasks, claim, complete per occurrence (ADR-0029)")
  Rel(pages, api, "tasks: GET/POST /api/tasks, PUT/DELETE /api/tasks/[id] (admin), POST/DELETE /api/tasks/[id]/claim, POST /api/tasks/[id]/complete")
  Rel(api, tasks, "validate, store")
  Rel(tasks, dbm, "task, task_completion")
  Component(waitlist, "Waitlist", "TypeScript", "src/lib/waitlist, app/waitlist: public form, e-mail verification link (ADR-0030)")
  Rel(pages, api, "waitlist: public POST /api/waitlist (form), GET /waitlist/verify?token=")
  Rel(api, waitlist, "validate, rate limit, store")
  Rel(waitlist, dbm, "waitlist")
  Rel(waitlist, notify, "verification e-mail template")
  Component(offers, "Waitlist offers", "TypeScript", "src/lib/waitlist/offers.ts, app/admin/waitlist, app/waitlist/accept: queue, offer a free bed, one-click accept, 7-day reminder (ADR-0031)")
  Rel(offers, dbm, "waitlist, bed, bed_gardener, user")
  Rel(offers, notify, "offer e-mail (waitlist template), admin reminder (waitlistreminder)")
  Component(account, "Account and retention", "TypeScript", "src/lib/account.ts, app/account, purgeClosed in offers.ts: delete account, anonymize authorship, purge closed waitlist entries (ADR-0032)")
  Rel(account, dbm, "user (cascades), file, waitlist")
  Rel(account, storage, "delete photo objects")
```

| Path | Responsibility |
|---|---|
| `web/src/app` | Routes and UI. `admin/*` requires the admin role. |
| `web/src/auth.ts` | Auth.js config, role on the session, first-admin bootstrap from `ADMIN_EMAIL`. |
| `web/src/lib/beds/assignments.ts` | Assign and remove gardeners of a bed (`bed_gardener`), used by `/api/assignments` and the People page (ADR-0015). |
| `web/src/lib/beds/neighbours.ts`, `lib/map/neighbours.ts` | Neighbours: edge distance (`shapeDistance`), threshold setting and manual overrides; computed on read (ADR-0016). |
| `web/src/lib/plants`, `app/plants`, `app/admin/plants`, `app/api/plants` | Plant database: parsing (`parse.ts`), store, starter seed; gardener list/search/propose, admin CRUD, approve, companion pairs (ADR-0018). |
| `web/src/lib/plants/suggest.ts`, `lib/beds/suggest.ts`, `app/bed/[id]/suggest` | Planting suggestions: pure ranking by neighbours' crops and the companion table, page per bed and season (ADR-0022). |
| `web/src/lib/beds/unmaintained.ts`, `unmaintained-days.ts`, `app/admin/unmaintained`, `app/api/beds/[id]/alerts` | Unmaintained-bed counter (days since the last field-book entry, winter months paused), anonymous reminder and report to the admin, admin settings and open reports (ADR-0023). |
| `web/src/app/manifest.ts`, `app/Pwa.tsx`, `public/sw.js`, `public/offline.html`, `public/icons` | PWA shell: web app manifest, install button, service worker with offline page and Web Push display (ADR-0025). |
| `web/src/app/TabBar.tsx`, `app/bed/page.tsx`, `app/tasks` | Mobile tab bar rendered by the root layout for signed-in users; `/bed` redirects to the own bed; Tasks tab (ADR-0026). |
| `web/src/lib/pests`, `app/pests`, `app/api/pests` | Pest reports: bed, map point or garden-wide, optional photo, confirmations, resolve by reporter or admin, alert by radius or everyone (ADR-0028). |
| `web/src/lib/waitlist`, `app/waitlist`, `app/api/waitlist` | Public waitlist form linked from the sign-in page: validation and honeypot (`parse.ts`), in-memory rate limit, verification token (only its hash is stored), verify route (ADR-0030). |
| `web/src/lib/account.ts`, `app/account` | Account deletion: photos removed from S3 and the database, the user row deleted, authorship nulled by foreign keys ("former gardener"); admins refused (ADR-0032). Closed waitlist entries are purged after `WAITLIST_RETENTION_MONTHS` (default 12) by `purgeClosed`. |
| `web/src/lib/waitlist/offers.ts`, `app/admin/waitlist`, `app/waitlist/accept` | Admin queue, free beds, offer with hashed one-click token, accept (creates user, assigns bed, closes entry), withdraw, 7-day reminder to admins by hourly timer and cron endpoint (ADR-0031). |
| `web/src/lib/tasks`, `app/tasks`, `app/admin/tasks`, `app/api/tasks` | Recurring tasks: period key per recurrence (`period.ts`), claim/release/complete, "Mine" and "Open" lists for gardeners, admin create/assign/delete (ADR-0029). |
| `web/src/lib/board`, `app/board`, `app/api/board`, `app/api/display-name` | Board: categorised posts, comments, admin pinning; authors by self-chosen display name only (ADR-0027). |
| `web/src/lib/notify`, `app/notifications`, `app/admin/notifications`, `app/api/notifications/push`, `app/api/cron/digest`, `public/sw.js` | Notification infrastructure: `Channel` interface with e-mail and Web Push, built-in and admin-edited templates, per-user categories/channels/pest radius with garden defaults, localized sign-in e-mail, weekly digest (ADR-0024). |
| `web/src/lib/session.ts` | `requireUser`, `requireAdmin` guards used by pages and actions. |
| `web/src/db` | Drizzle schema and client. Migrations in `web/drizzle`. |
| `web/src/app/map`, `web/src/app/bed/[id]`, `web/src/lib/beds/gardener.ts` | Gardener map (server-rendered SVG: own bed linked, neighbours by number, others grey) and the bed screen (sections with plantings, `lib/beds/plantings.ts`, ADR-0020); bed numbers only (ADR-0017). |
| `web/src/app/admin/map` | Admin map editor (client component, SVG): tools, properties, undo/redo, autosave, publish, photo underlay; wheel/keyboard navigation, pan tool and locked objects (ADR-0035). |
| `web/src/app/bed/[id]/split`, `web/src/lib/map/sections.ts`, `web/src/lib/beds/sections.ts`, `web/src/app/api/beds` | Mobile split editor (client component), split/validation logic, section store and API; sections are rows in `bed_section` (ADR-0019). |
| `web/src/lib/map` | Map document types, geometry (area, perimeter, scale), validation of browser input, draft/publish store. |
| `web/src/lib/storage.ts`, `upload.ts` | S3 client and upload rules. |
| `web/messages` | UI strings per locale. |
| `web/e2e` | End-to-end tests against a running stack (`npm run e2e`); unit tests sit next to the code as `*.test.ts` (`npm test`). |

## 6. Runtime view

Sign-in with an e-mail link ([sign-in.feature](../features/sign-in.feature)):

```mermaid
sequenceDiagram
  actor U as User
  participant W as Web app (Auth.js)
  participant D as Postgres
  participant M as SMTP
  U->>W: POST e-mail on /login
  W->>D: is the e-mail invited or ADMIN_EMAIL?
  alt not invited
    W-->>U: /login?error=AccessDenied
  else invited
    W->>D: store verification token
    W->>M: send link
    W-->>U: /login?type=email ("check your inbox")
    U->>W: open link
    W->>D: consume token, create session (first sign-in of ADMIN_EMAIL sets role admin)
    W-->>U: redirect to /
  end
```

Publishing the map ([map-model.feature](../features/map-model.feature), [map-editor.feature](../features/map-editor.feature), ADR-0013, ADR-0014). The editor sends `PUT` automatically 700 ms after the last change and `POST publish` only after a successful save:

```mermaid
sequenceDiagram
  actor A as Admin
  participant W as Web app
  participant D as Postgres
  A->>W: GET /api/map?draft
  W-->>A: draft + updatedAt
  A->>W: PUT /api/map {map, baseUpdatedAt}
  W->>W: validate every field
  W->>D: lock row; is updatedAt still baseUpdatedAt?
  alt someone saved meanwhile
    W-->>A: 409 Conflict
  else
    W->>D: store draft, new updatedAt
    A->>W: POST /api/map/publish
    W->>D: published = draft; deactivate all beds; upsert beds on the map (id, number, kind, shape, area)
    W-->>A: publishedAt, bed count
  end
```

## 7. Deployment view

```mermaid
C4Deployment
  title Local testing with Docker Compose
  Deployment_Node(host, "Developer machine", "Docker") {
    Container(web, "web", "image built from web/Dockerfile", "port 3000")
    ContainerDb(db, "db", "postgres:17-alpine", "port 5432, volume db-data")
    Container(mail, "mailpit", "axllent/mailpit", "SMTP 1025, UI 8025")
    Container(s3, "s3", "chrislusf/seaweedfs", "S3 API 8333, volume s3-data")
  }
  Rel(web, db, "SQL")
  Rel(web, mail, "SMTP")
  Rel(web, s3, "S3 API")
```

| Target | How | Notes |
|---|---|---|
| Local | `docker compose up --build` | Mailpit catches all e-mail. Web Push needs `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` and `CRON_SECRET` (guards the digest endpoint) are optional, with no committed defaults. `docker-compose.hostnet.yml` is a workaround for engines with a broken bridge network. |
| Vercel | Vercel project on `web/`, Postgres from Neon, any SMTP, an S3 bucket (R2, S3, B2…) | Vercel Hobby is non-commercial only; check the terms. Vercel Blob is not supported (ADR-0012). `web/vercel.json` calls the cron endpoint weekly. Full guide: [deployment.md](../deployment.md), ADR-0033. |
| Own server | Edited copy of the compose file with a real SMTP server, `AUTH_SECRET`, own S3 credentials and an HTTPS reverse proxy | Change the SeaweedFS credentials; timers run in the container. Backups: [deployment.md](../deployment.md). |

## 8. Cross-cutting concepts

- **Authorization**: pages and server actions call `requireUser`/`requireAdmin`; a server action never trusts that the UI hid a button.
- **Privacy**: names of other gardeners are never sent to a gardener's view, only bed numbers; the board shows a self-chosen display name. The display name is set on the board and is the only name any query on `post`/`post_comment` selects. The public waitlist form is the only unauthenticated write: it needs explicit consent, a honeypot and a rate limit, and stores only name, e-mail, preference and note. Closed waitlist entries are deleted after 12 months and a deleted account loses its photos and authorship (ADR-0032).
- **i18n**: no locale in URLs; cookie, then browser language, then `DEFAULT_LOCALE`. Plants will be keyed by Latin name.
- **Configuration**: all through environment variables, read at request time (Auth.js lazy config), so one image fits every garden.
- **Untrusted input**: everything from the browser is validated on the server: the map field by field (`validateMap`), uploads by their first bytes, not the declared type.
- **Concurrent edits**: whole-document saves carry the version they were based on; a stale save gets 409 (ADR-0013).
- **Schema changes**: edit `src/db/schema.ts`, run `npx drizzle-kit generate`, commit the SQL; it applies on next start.

Reminding a neighbour (ADR-0023):

```mermaid
sequenceDiagram
  actor G as Neighbour
  participant W as Web app
  participant D as Postgres
  participant M as SMTP
  G->>W: POST /api/beds/:id/alerts {kind}
  W->>D: does G tend a bed next to :id? days without entry over the threshold? sent this week already?
  W->>D: insert bed_alert (sender kept for rate limit only)
  W->>M: bcc the bed's gardeners (remind) or the admins (admin), no sender
  W-->>G: 201
```

Sending a notification (ADR-0024):

```mermaid
sequenceDiagram
  participant F as Feature (e.g. pest entry)
  participant N as notify()
  participant D as Postgres
  participant C as Channels
  F->>N: key, recipients, vars
  N->>D: user locale, preferences (or garden defaults), template overrides
  loop each recipient
    N->>N: category enabled? radius ok?
    N->>C: send on each enabled channel (waitlist: e-mail only)
  end
  Note over C: e-mail via SMTP, push via Web Push; a failing channel is logged
```

Weekly digest: the web process checks hourly and calls `runDigest` on Mondays (UTC); `runDigest` sends at most once per six days (atomic claim on `garden_settings.last_digest_at`), also when called from `GET /api/cron/digest` (`CRON_SECRET`; on Vercel, schedule Vercel Cron weekly).

Installability: the browser reads `/manifest.webmanifest` and the root layout's icons; `Pwa.tsx` (rendered in the root layout) registers `/sw.js` on every page and shows an install button when `beforeinstallprompt` fires. The service worker answers a failed navigation with `/offline.html` and never caches pages (they are per user). Push subscriptions are stored per device (`push_subscription`, ADR-0024).

Navigation: the root layout reads the session and renders `TabBar` (Map, Bed, Plants, Board, Tasks) after the page content; it is hidden on `/login` and `/admin/map`. The Bed tab links `/bed`, which redirects to the first active bed of the user (ADR-0026).

Joining the waitlist (ADR-0030):

```mermaid
sequenceDiagram
  actor A as Applicant
  participant W as Web (/waitlist)
  participant D as Postgres
  participant M as Mail
  A->>W: POST /api/waitlist (name, e-mail, preference, note, consent)
  W->>W: honeypot, validation, rate limit
  W->>D: upsert unverified row (token hash)
  W->>M: verification link
  A->>W: GET /waitlist/verify?token=...
  W->>D: set verified_at
```

Offer and accept (ADR-0031):

```mermaid
sequenceDiagram
  actor Adm as Admin
  actor A as Applicant
  participant W as Web
  participant D as Postgres
  participant M as Mail
  Adm->>W: offer free bed (server action)
  W->>D: set offer bed, token hash, offered_at
  W->>M: offer e-mail with /waitlist/accept?token=...
  A->>W: GET /waitlist/accept?token=... (confirm page only)
  A->>W: POST /waitlist/accept (confirm)
  W->>D: tx: create user, assign bed, delete waitlist row
  W-->>A: redirect, sign in by e-mail link
  Note over W,Adm: after 7 days unanswered: hourly timer mails admins once
```

## 9. Architecture decisions

See [`docs/adr`](../adr/README.md).

## 10. Quality requirements

| Scenario | Expected |
|---|---|
| A volunteer deploys a new garden | Runs with one compose file and a `.env`; no manual DB step. |
| A stranger enters their e-mail on the sign-in page | No account is created; they are told to ask the admin. |
| A gardener opens an admin URL | Redirected to home; admin server actions refuse. |
| A gardener views a neighbour | Sees the bed number and its plants, never the neighbour's name or field book. |

## 11. Risks and technical debt

| Item | Impact | Mitigation |
|---|---|---|
| Migrations run on every cold start; parallel starts may race | Failed start on Vercel under load | Move to a release step if it happens (`shortcut:` comment in `src/migrate.ts`). |
| Sign-in e-mail uses Auth.js's default English text | Slovak users get an English e-mail | Localized template with the notifications work ([#14](https://github.com/mroziatko/zahradkar/issues/14)). |
| Some Docker engines (Kiri/WSL2) have no bridge networking | Local build/run fails | Host-network builder + `docker-compose.hostnet.yml`, documented in README. |
| `next-auth` v5 is still beta | API changes on upgrade | Pin the version; upgrade deliberately. |
| A new kind of upload could be served to the wrong people | `/files/:id` allows only the bed's gardeners and admin for field-book photos, and only the uploader and admin for a gardener's unattached upload; files the admin uploaded (map underlay) are open to any signed-in user | `files/[id]/route.ts` (ADR-0021); a public file kind needs an explicit rule there. |
| SeaweedFS ignores its S3 config file; auth only via env credentials | A misconfigured deployment allows anonymous S3 access | `e2e/storage.e2e.ts` asserts wrong credentials are refused. |

## 12. Glossary

| Term (SK) | English | Meaning |
|---|---|---|
| Záhon | Bed | A plot one or more gardeners rent. Identified by a number such as B4. |
| Úsek | Section | Free-form part of a bed with one crop. |
| Poľná kniha | Field book | Log of a bed: planting, care, harvest, pests. Belongs to the bed, not the person. |
| Sused | Neighbour | A bed whose edge is within 1.5 m (configurable) of another, plus manual overrides. |
| Správca | Admin | Manages the map, people and waitlist; may also tend a bed. |
| Čakáreň | Waitlist | People waiting for a bed. |
| Nástenka | Board | Garden-wide posts. |
