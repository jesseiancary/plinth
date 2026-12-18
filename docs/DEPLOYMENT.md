# Deployment

This project deploys as two independent services:

- **API** → [Railway](https://railway.com) (builds the Express server, runs it with Prisma against a
  managed Postgres).
- **Web** → [Vercel](https://vercel.com) (builds the Vite SPA, serves static files with a
  client-side-routing fallback).

Continuous deployment is driven by **each platform's native GitHub integration**: Railway and Vercel
are both connected to this repo and redeploy automatically on every push to `main` (i.e. after a PR
squash-merges). There is no GitHub Actions deploy workflow and no GitHub-side deploy secrets — each
platform holds its own credentials and pulls from GitHub directly.

Database migrations run as a **Railway pre-deploy command** (`prisma migrate deploy`), which Railway
executes against the production database _before_ the new API release starts serving traffic. A
failed migration aborts the release rather than shipping code against an unmigrated schema.

> **One-time provisioning is manual.** Creating the Railway and Vercel projects and entering live
> credentials cannot be scripted safely from this repo. Follow the checklist below once; after that,
> deploys are automatic on merge to `main`.

---

## Architecture at a glance

```
                        push to main
                             │
            ┌────────────────┴────────────────┐
            ▼                                  ▼
   Railway (GitHub integration)      Vercel (GitHub integration)
   ─────────────────────────────     ───────────────────────────
   pre-deploy: prisma migrate         vite build (SPA)
     deploy  → prod Postgres
            │  then release                    │
            ▼                                   ▼
   plinthapi-production.up.railway.app   https://<app>.vercel.app  ◀── browser
            ▲                                   │                       (single origin)
            │  /api/* proxied                   ▼
            └────────────────────────────  SPA  +  /api/* → Railway
               (vercel.json rewrite)
```

**Same-origin by design.** The browser only ever talks to the **Vercel origin**: Vercel serves the SPA
and proxies `/api/*` to the Railway API via a rewrite in [`apps/web/vercel.json`](../apps/web/vercel.json).
Because every request is same-origin from the browser's point of view, the refresh-token cookie
(`SameSite=strict`) and the double-submit CSRF cookie (read via `document.cookie`) work as first-party
cookies, and CORS is never exercised by browser traffic. Two settings make this hold:

- the `/api/:path*` rewrite **destination** in `apps/web/vercel.json` must point at the Railway API origin, and
- `VITE_API_URL` on the web build must be **empty** so the SPA calls relative `/api/*` paths.

`WEB_URL` on the API stays the Vercel origin — it's used for links in transactional emails, and remains
the production CORS allow-list entry (`apps/api/src/lib/security.ts`) as defense-in-depth for any
non-browser client. Mismatches surface as cookie/proxy failures at runtime, not as build failures.

---

## Prerequisites

- A Railway account and a Vercel account, each with permission to connect this GitHub repository.
- A transactional email setup. The app selects a transport via `EMAIL_TRANSPORT`: `smtp` (any SMTP
  provider; used by local Mailpit) or `ses` (the **AWS SES HTTPS API**). The live stack uses `ses`
  because Railway's Hobby plan blocks outbound SMTP. Production refuses to boot with the
  dev placeholder `EMAIL_FROM`, and `EMAIL_TRANSPORT=ses` requires `AWS_REGION` + IAM credentials
  (enforced in `apps/api/src/lib/env.ts`).

---

## Step 1 — Provision Railway (API + Postgres)

1. Create a new Railway **project**.
2. Add a **PostgreSQL** database to the project (New → Database → PostgreSQL).
3. Add a **service** from this GitHub repo (New → GitHub Repo), tracking the `main` branch. In the
   service's **Settings → Build & Deploy**, configure:
   - **Builder:** Dockerfile → `docker/api.Dockerfile`. Railway builds the file's final stage
     (`production`) — the same image the CI boot smoke test exercises. No build or start command is
     needed; the image's `CMD` starts the server.
   - **Pre-deploy command:** `pnpm --filter @plinth/api db:migrate:deploy` — this applies pending
     Prisma migrations before each release goes live (see the ordering caveat below).
   - **Healthcheck path:** `/health` (recommended).

   > The pre-deploy command runs **inside** Railway's network and inside the built image (which has
   > pnpm, the Prisma CLI as a prod dependency, and `apps/api/prisma/`), so it uses the service's own
   > `DATABASE_URL` (the Postgres plugin reference / internal URL) — the database never needs to be
   > exposed publicly for migrations.

   > The same `docker/api.Dockerfile` backs local dev (`docker-compose.yml`, `development` stage),
   > isolated tests (`docker-compose.test.yml`, `development` stage), and the CI boot smoke test
   > (`production` stage) — so dev, CI, and production share one build definition. (Railway's legacy
   > config-as-code `railway.json` is deprecated and cannot be enabled for new services, so the builder
   > is selected in the dashboard.)

4. Generate a public domain for the service (Settings → Networking → Generate Domain). This is your
   **API origin** (e.g. `https://plinthapi-production.up.railway.app`).
5. Set the service's environment **variables** (Variables tab). Railway injects `PORT` and (via the
   Postgres plugin reference) `DATABASE_URL` automatically — reference the database with
   `${{ Postgres.DATABASE_URL }}` rather than pasting a connection string.

   | Variable                | Value / source                                                                 |
   | ----------------------- | ------------------------------------------------------------------------------ |
   | `NODE_ENV`              | `production`                                                                   |
   | `DATABASE_URL`          | `${{ Postgres.DATABASE_URL }}` (plugin reference)                              |
   | `JWT_SECRET`            | `openssl rand -base64 32` (≥ 32 chars)                                         |
   | `JWT_REFRESH_SECRET`    | `openssl rand -base64 32` (≥ 32 chars, different from `JWT_SECRET`)            |
   | `API_URL`               | the Railway API origin from step 4                                             |
   | `WEB_URL`               | the Vercel origin from Step 2 (must **not** be `localhost`, no trailing slash) |
   | `EMAIL_TRANSPORT`       | `ses` for the SES HTTPS API (Railway Hobby blocks SMTP); `smtp` otherwise      |
   | `AWS_REGION`            | SES region, e.g. `us-west-1` (required when `EMAIL_TRANSPORT=ses`)             |
   | `AWS_ACCESS_KEY_ID`     | IAM access key with `ses:SendEmail` (required when `EMAIL_TRANSPORT=ses`)      |
   | `AWS_SECRET_ACCESS_KEY` | matching IAM secret (required when `EMAIL_TRANSPORT=ses`)                      |
   | `EMAIL_FROM`            | a **verified** SES sender, e.g. `Plinth <noreply@yourdomain.com>`              |
   | `JWT_ACCESS_EXPIRY`     | optional, default `15m`                                                        |
   | `JWT_REFRESH_EXPIRY`    | optional, default `7d`                                                         |
   | `BCRYPT_WORK_FACTOR`    | optional, default `10`                                                         |
   | `LOG_LEVEL`             | optional, default `info`                                                       |
   | `HEALTH_CHECK_TOKEN`    | optional; `openssl rand -base64 32` to enable `GET /health/detailed`           |

   > `WEB_URL` is a chicken-and-egg with Step 2 — provision Vercel first (or set a placeholder and
   > update it once the Vercel domain exists). Changing it later triggers a redeploy.

---

## Step 2 — Provision Vercel (web)

1. Create a new Vercel **project** from this GitHub repo.
2. Set **Root Directory** to `apps/web`. Vercel reads [`apps/web/vercel.json`](../apps/web/vercel.json)
   for the framework (Vite), the monorepo-aware install/build commands, the `/api/*` proxy rewrite, and
   the SPA fallback (`/(.*) → /index.html`), so no build settings need to be entered by hand.
3. **Point the API proxy at Railway.** In `apps/web/vercel.json`, edit the `/api/:path*` rewrite
   `destination` (committed as the placeholder `https://your-railway-api.up.railway.app`) to the Railway
   API origin from Step 1.4. This is what makes `https://<app>.vercel.app/api/*` reach the API on one
   origin. (Vercel does not interpolate env vars into `vercel.json`, so this value is committed, not an
   env var.)
4. Set the build-time environment variable (Settings → Environment Variables, **Production**):

   | Variable       | Value                                                               |
   | -------------- | ------------------------------------------------------------------- |
   | `VITE_API_URL` | **empty string** — the SPA then calls relative `/api/*` (see below) |

   Leave `VITE_API_URL` empty so the browser talks only to the Vercel origin and Vercel proxies `/api/*`
   to Railway (keeps cookies first-party — see "Same-origin by design" above). It is inlined at build
   time, so a change requires a rebuild/redeploy. (Do **not** set it to the Railway origin — that would
   reintroduce the cross-site cookie problem.)

5. Your Vercel domain (e.g. `https://plinth.vercel.app` or a custom domain) is the **`WEB_URL`** you set
   on Railway in Step 1. Go back and confirm the two match.

---

## Step 3 — First deploy

Both platforms are connected to `main`, so a push (or merge) to `main` triggers both deploys
automatically. Trigger the first one by merging a PR to `main`, or use each dashboard's **Deploy** /
**Redeploy** button.

1. Watch the Railway deployment: the pre-deploy step runs `prisma migrate deploy`, then the release
   starts. Watch the Vercel deployment build and promote to production in parallel.
2. Verify:
   - `GET https://<api-origin>/health` (the Railway origin) returns `200`.
   - `GET https://<app-origin>/api/v1/...` (the Vercel origin) reaches the API — confirms the
     `vercel.json` `/api/*` proxy destination is correct.
   - The Vercel site loads, and signup → verify-email → login works end to end (check your email
     provider's activity log, or Mailpit locally — see [DOCKER.md](./DOCKER.md)).
   - In browser devtools, API calls go to the **Vercel origin** (relative `/api/*`, no cross-origin
     requests) and a state-changing action (e.g. create org / invite) succeeds — confirming the
     first-party refresh + CSRF cookies work and silent token refresh keeps the session alive.

---

## Migrate → release ordering caveat

Railway runs the pre-deploy `prisma migrate deploy` **before** the new API release starts serving, so
there is a brief window where the **new schema** is serving the **old binary** (the currently-live
release keeps handling traffic until the new one is healthy). For most migrations this is harmless, but
two migrations in this project's history are sensitive and are worth understanding if you deploy an
older revision:

- **`add_email_verification_to_users` (original PR 2):** backfills `emailVerified = true` only for rows
  that exist when it runs. A user who registers through the _old_ binary during the cutover window lands
  `emailVerified = false` with no verification email, and hits `403 EMAIL_NOT_VERIFIED` once the new code
  is live.
- **`add_pending_registrations` (follow-up, see the migration under
  `apps/api/prisma/migrations/`):** adds the
  `pending_registrations` table, **deletes any `emailVerified = false` users** (plus their solely-owned
  personal orgs), and **drops** `User.verificationTokenHash` / `verificationExpiresAt`. The DELETE is
  destructive: a user created unverified through the _old_ binary after this migration runs would be
  swept on a later run or left unable to log in. The two verification code paths (User-column vs
  pending-registration) must never run against the same schema.

**Mitigation:** deploy during a low-traffic window and keep the migrate→release gap small (the
pre-deploy command runs immediately before the release). For a high-stakes cutover, briefly pause
registrations. Because a failed pre-deploy migration aborts the release, Railway will not ship code
against an unmigrated schema.

---

## Rollback

- **Web:** Vercel → Deployments → promote a previous production deployment.
- **API:** Railway → the service's Deployments → redeploy a previous build.
- **Database:** Prisma migrations are forward-only; there is no automatic down-migration. To undo a
  schema change, write a new corrective migration and deploy it (do not hand-edit the production
  schema). Restore from a Railway Postgres backup only as a last resort.
