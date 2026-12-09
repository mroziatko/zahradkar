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
- **Invite-only, passwordless sign-in**: an admin adds e-mails; people sign in with a link ([ADR-0005](../adr/0005-invite-only-passwordless-sign-in.md)).
- **Privacy by default**: other gardeners appear as bed numbers ([ADR-0007](../adr/0007-gdpr-bed-numbers-only.md)).
- **Map in metres as SVG**, geometry computed in code, no GIS database ([ADR-0008](../adr/0008-map-svg-in-metres.md)).

## 5. Building block view

```mermaid
C4Container
  title Containers (C4 level 2)
  Person(user, "Gardener / admin")
  System_Boundary(h, "Hriadka instance") {
    Container(web, "Web app", "Next.js 16, Node 24", "Pages, server actions, Auth.js API, migrations on start")
    ContainerDb(db, "Database", "Postgres 17", "Users, sessions; later map, beds, field book, board")
    Container(store, "Object storage", "S3-compatible / MinIO / Vercel Blob", "Photos and map underlay (planned, #2)")
  }
  System_Ext(smtp, "SMTP server")
  Rel(user, web, "HTTPS")
  Rel(web, db, "SQL", "postgres-js")
  Rel(web, store, "S3 API (planned)")
  Rel(web, smtp, "SMTP")
```

Components inside the web app (C4 level 3):

```mermaid
C4Component
  title Web app components (C4 level 3)
  Container_Boundary(web, "Web app") {
    Component(pages, "Pages", "React Server Components", "src/app: login, home, admin/people")
    Component(actions, "Server actions", "Next.js", "src/app/actions.ts and inline actions; every action re-checks the role")
    Component(auth, "Auth", "Auth.js v5", "src/auth.ts: e-mail link, optional Google, invite-only signIn callback, roles in session")
    Component(i18n, "i18n", "next-intl", "src/i18n/request.ts + messages/*.json")
    Component(dbm, "DB access", "Drizzle ORM", "src/db: schema and client")
    Component(mig, "Migrator", "instrumentation hook", "src/instrumentation.ts -> src/migrate.ts")
  }
  ContainerDb(db, "Postgres")
  Rel(pages, auth, "auth(), requireUser/requireAdmin")
  Rel(pages, actions, "form actions")
  Rel(actions, dbm, "queries")
  Rel(auth, dbm, "Drizzle adapter")
  Rel(mig, db, "applies drizzle/*.sql")
  Rel(dbm, db, "SQL")
```

| Path | Responsibility |
|---|---|
| `web/src/app` | Routes and UI. `admin/*` requires the admin role. |
| `web/src/auth.ts` | Auth.js config, role on the session, first-admin bootstrap from `ADMIN_EMAIL`. |
| `web/src/lib/session.ts` | `requireUser`, `requireAdmin` guards used by pages and actions. |
| `web/src/db` | Drizzle schema and client. Migrations in `web/drizzle`. |
| `web/messages` | UI strings per locale. |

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

## 7. Deployment view

```mermaid
C4Deployment
  title Local testing with Docker Compose
  Deployment_Node(host, "Developer machine", "Docker") {
    Container(web, "web", "image built from web/Dockerfile", "port 3000")
    ContainerDb(db, "db", "postgres:17-alpine", "port 5432, volume db-data")
    Container(mail, "mailpit", "axllent/mailpit", "SMTP 1025, UI 8025")
  }
  Rel(web, db, "SQL")
  Rel(web, mail, "SMTP")
```

| Target | How | Notes |
|---|---|---|
| Local | `docker compose up --build` | Mailpit catches all e-mail. `docker-compose.hostnet.yml` is a workaround for engines with a broken bridge network. |
| Vercel | Vercel project on `web/`, Postgres from Neon, any SMTP | Vercel Hobby is non-commercial only; check the terms. |
| Own server | Same compose file with a real SMTP server and `AUTH_SECRET` | Object storage via MinIO once photos land. |

## 8. Cross-cutting concepts

- **Authorization**: pages and server actions call `requireUser`/`requireAdmin`; a server action never trusts that the UI hid a button.
- **Privacy**: names of other gardeners are never sent to a gardener's view, only bed numbers; the board shows a self-chosen display name. Waitlist data is deleted after a retention period (planned).
- **i18n**: no locale in URLs; cookie, then browser language, then `DEFAULT_LOCALE`. Plants will be keyed by Latin name.
- **Configuration**: all through environment variables, read at request time (Auth.js lazy config), so one image fits every garden.
- **Schema changes**: edit `src/db/schema.ts`, run `npx drizzle-kit generate`, commit the SQL; it applies on next start.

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
