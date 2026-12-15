# Deploying Hriadka

One deployment serves one garden. Pick one of two routes: **Vercel + Neon** (no server to look after) or **your own
server** (Docker Compose). Both need Postgres, an SMTP service for sign-in links, and an S3-compatible bucket for photos.
Migrations run by themselves on server start; there is no manual database step (ADR-0004).

## Environment reference

| Variable | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. On Neon use the pooled string with `?sslmode=require`. |
| `AUTH_SECRET` | yes | Random secret for sessions: `npx auth secret` or `openssl rand -base64 32`. Changing it signs everyone out. |
| `AUTH_URL` | yes | Public address of the app, e.g. `https://hriadka.example.org`. Sign-in links use it. |
| `AUTH_TRUST_HOST` | behind a proxy | Set `true` on your own server behind a reverse proxy (Vercel sets it itself). |
| `EMAIL_SERVER` | yes | SMTP URL, e.g. `smtps://user:password@smtp.example.org:465`. |
| `EMAIL_FROM` | yes | Sender, e.g. `Hriadka <noreply@example.org>`. |
| `ADMIN_EMAIL` | yes | This address becomes the first admin on first sign-in. Everyone else is added by an admin. |
| `DEFAULT_LOCALE` | no | `sk` (default) or `en`. |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Google sign-in appears only when both are set. |
| `S3_ENDPOINT` | yes | S3 API URL (Cloudflare R2, AWS S3, Backblaze B2, MinIO...). Vercel Blob is not supported (ADR-0012). |
| `S3_BUCKET` | yes | Bucket name. Create it first, or set `S3_CREATE_BUCKET=true` to let the app create it. |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY` | yes | Credentials with read/write on the bucket. |
| `S3_REGION` | no | Defaults to `auto` (right for R2); use the real region for AWS S3. |
| `S3_CREATE_BUCKET` | no | `true` creates the bucket at start. Only for local SeaweedFS; keep it `true` if you keep the bundled `s3` service. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | no | Turn on Web Push. Generate with `npx web-push generate-vapid-keys`. |
| `CRON_SECRET` | Vercel: yes | Guards `GET /api/cron/digest`; without it the endpoint answers 404. |
| `WAITLIST_RETENTION_MONTHS` | no | How long closed waitlist entries are kept (default 12, ADR-0032). |

## Route A: Vercel + Neon

1. **Database.** Create a project at [neon.tech](https://neon.tech) and copy the pooled connection string into `DATABASE_URL`.
2. **Bucket.** Create an S3 bucket (Cloudflare R2 has a free tier), an access key limited to it, and note the endpoint.
3. **SMTP.** Use any provider (Brevo, Mailgun, your own). Build the `EMAIL_SERVER` URL from its credentials.
4. **Vercel project.** Import the repository and set **Root Directory** to `web`. Framework is detected as Next.js.
5. **Variables.** Add every required variable from the table above, plus `CRON_SECRET` (any long random string).
   `AUTH_URL` is your final domain.
6. **Deploy.** The first request applies the migrations. Open the site, sign in as `ADMIN_EMAIL`, click the link in your mailbox.
7. **Scheduled work.** `web/vercel.json` calls `/api/cron/digest` every Monday at 06:00 UTC; Vercel sends
   `Authorization: Bearer $CRON_SECRET` itself. This sends the weekly digest, reminds the admin of unanswered
   waitlist offers and purges old waitlist entries. Serverless has no always-on process, so the cron call is the
   only trigger there.

**Vercel Hobby terms.** The Hobby plan is for personal, non-commercial use only. A garden association that collects
fees or is an organisation should check Vercel's terms and probably use the Pro plan, or take Route B. Hobby also
limits cron jobs to once a day, which is why the schedule is weekly.

## Route B: own server

1. Install Docker and Docker Compose on the server. Clone the repository.
2. Copy `docker-compose.yml` to `docker-compose.prod.yml` and edit it:
   - delete the `mailpit` service and set `EMAIL_SERVER` / `EMAIL_FROM` to your real SMTP service;
   - change `POSTGRES_PASSWORD` (and the password in `DATABASE_URL`), the SeaweedFS `AWS_ACCESS_KEY_ID` /
     `AWS_SECRET_ACCESS_KEY` (and `S3_ACCESS_KEY` / `S3_SECRET_KEY`), or point `S3_*` at an external bucket and drop `s3`;
   - set `AUTH_URL` to your public address, `AUTH_TRUST_HOST: "true"`, a long random `AUTH_SECRET` and your `ADMIN_EMAIL`;
   - delete `DEV_LOGIN` (it is ignored on a public `AUTH_URL` anyway, ADR-0034);
   - do not publish the `db` and `s3` ports (remove the `ports:` lines);
   - keep `S3_CREATE_BUCKET: "true"` if you keep the bundled `s3` service;
   - do not commit this file: it holds real secrets.
3. Start: `docker compose -f docker-compose.prod.yml up -d --build`.
4. Put a reverse proxy with HTTPS in front of port 3000 (Caddy: `hriadka.example.org { reverse_proxy localhost:3000 }`).
   HTTPS is needed for the PWA install and for push notifications.
5. Digest, reminders and purge run inside the container (hourly check). `CRON_SECRET` is optional here; set it only if
   you also call the endpoint from an external scheduler.
6. Update: `git pull && docker compose -f docker-compose.prod.yml up -d --build`. Migrations apply on start.

## Backups

- **Database.** Daily: `docker compose exec -T db pg_dump -U hriadka hriadka | gzip > hriadka-$(date +%F).sql.gz`
  (own server). On Neon use its point-in-time restore or run `pg_dump` from a scheduled job against Neon's direct (non-pooled) connection string, not the pooled `DATABASE_URL`. Use the same direct string for the restore `psql`.
- **Photos.** Copy the bucket with `rclone sync` or your provider's replication. On own-server SeaweedFS back up the
  `s3-data` volume.
- **Restore.** Create an empty database, `gunzip -c hriadka-DATE.sql.gz | psql "$DATABASE_URL"`, then start the app.
  Test a restore once before you need it. Keep backups as private as the database: they hold e-mail addresses (ADR-0007).
