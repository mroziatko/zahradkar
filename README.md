# Hriadka

Open-source app for a community garden: map of beds, field book, neighbours, board, tasks and waitlist.
One deployment serves one garden. License: AGPL-3.0.

Docs: [architecture (arc42 + C4)](docs/architecture/arc42.md) · [decisions (ADR)](docs/adr/README.md) ·
[behaviour (Gherkin)](docs/features) · progress in [issues](https://github.com/mroziatko/zahradkar/issues) and
[milestones](https://github.com/mroziatko/zahradkar/milestones).

## Run locally with Docker

```sh
docker compose up --build
```

| Service | URL | What it is |
|---|---|---|
| web | http://localhost:3000 | the app |
| mailpit | http://localhost:8025 | catches every e-mail, including sign-in links |
| db | localhost:5432 | Postgres (`hriadka` / `hriadka`) |
| s3 | localhost:8333 | SeaweedFS S3 API for photos (`hriadka` / `hriadka-local-secret`) |

Sign in as `admin@hriadka.local` (set `ADMIN_EMAIL` to change it), open Mailpit and click the link.
That address becomes the first admin; everyone else must be added by an admin under **People**.

Quicker, without e-mail: the sign-in page has **Test accounts** buttons (on while `DEV_LOGIN=true` and
`AUTH_URL` is `http://localhost`, the Docker default; see [ADR-0034](docs/adr/0034-local-dev-sign-in.md)).

| Account | Role | Note |
|---|---|---|
| `admin@hriadka.local` | admin | the `ADMIN_EMAIL` |
| `gardener1@hriadka.local` | gardener | created on first sign-in, no bed until an admin assigns one |
| `gardener2@hriadka.local` | gardener | same |

No passwords: one click signs you in. The form below the buttons signs in any other invited e-mail.

Parts can run on their own: `docker compose up db mailpit s3` starts the services without the app.

Tests: `npm test` in `web/` runs unit tests; `npm run e2e` runs end-to-end tests against the running stack.

### If containers can't reach the network

Some Docker engines (seen on Kiri/WSL2) have a broken bridge network: the image build times out on
docker.io or npm, and `web` can't reach `db`. Build with a host-network builder and run `web` on the host network:

```sh
docker buildx create --name hriadka-host --driver docker-container --driver-opt network=host --driver-opt default-load=true
BUILDX_BUILDER=hriadka-host docker compose -f docker-compose.yml -f docker-compose.hostnet.yml up --build
```

## Develop without rebuilding the image

```sh
docker compose up -d db mailpit
cd web
cp .env.example .env.local   # set AUTH_SECRET
npm install
npm run dev
```

Database migrations run automatically on server start. After changing `web/src/db/schema.ts`, run
`npx drizzle-kit generate` in `web/` to create a new migration.

## Deploying

Step-by-step guide for Vercel + Neon and for your own server, with environment reference and backups: [docs/deployment.md](docs/deployment.md).
Note: the Vercel Hobby plan is for personal, non-commercial use only.

## Configuration

See `web/.env.example`. Optional notification settings: `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` turn on Web Push (generate with `npx web-push generate-vapid-keys`); `CRON_SECRET` enables `GET /api/cron/digest` (send `Authorization: Bearer <secret>`, call it weekly). Neither has a default. Set `CRON_SECRET` for both `docker compose up` and `npm run e2e` to run the digest e2e check. `WAITLIST_RETENTION_MONTHS` (default 12) sets how long closed waitlist entries are kept (ADR-0032). Google sign-in appears only when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.
