# Plinth

[![CI](https://github.com/jesseiancary/plinth/actions/workflows/ci.yml/badge.svg)](https://github.com/jesseiancary/plinth/actions/workflows/ci.yml)

A production-grade **multi-tenant SaaS starter** - authentication, role-based access control, team invitations, API keys, and a fully documented public REST API - built as a portfolio project that also showcases disciplined, guardrails-first AI-assisted development.

## Screenshots

The React dashboard, captured by the Playwright screenshot harness (`apps/web/e2e/screenshots.spec.ts`) driving the real seeded app through the Caddy HTTPS proxy.

![Members](apps/web/e2e/screenshots/plinth-members.png)

![Invitations](apps/web/e2e/screenshots/plinth-invitations.png)

![API Keys](apps/web/e2e/screenshots/plinth-api-keys.png)

![Settings](apps/web/e2e/screenshots/plinth-settings.png)

![Security](apps/web/e2e/screenshots/plinth-security.png)

## Overview

Plinth is the foundation most SaaS products need before they can have customers: a multi-tenant backend where many organizations share one system without ever seeing each other's data, plus a React dashboard to drive it. It handles the critical plumbing - sign-up with email verification, JWT sessions, owner/admin/member roles, team invitations, programmatic API keys, and a documented public REST API - so a real product can be built on top instead of reinventing accounts and permissions.

It is a genuinely working product, not a mockup: every endpoint is validated at runtime with Zod, covered by integration tests, and documented in an OpenAPI 3.1 contract that CI keeps in sync with the implementation. A deliberate second goal runs alongside the code - demonstrating thoughtful AI-assisted development via a full `.claude/` system of rules, review commands, and specialized agents (see [AI_DEVELOPMENT.md](AI_DEVELOPMENT.md)).

## Features

- **Authentication** - register, login, refresh, logout, and `/auth/me`, built from first principles (no auth library): JWT access tokens with httpOnly refresh-cookie rotation via a `tokenVersion`, bcrypt password hashing.
- **Email verification & password reset** - accounts are materialized only after a single-use, SHA-256-hashed token is verified (enumeration-safe by construction); password reset invalidates all existing sessions.
- **Multi-tenancy & RBAC** - single-database row-level isolation keyed on `organizationId`, an owner/admin/member role model, and a composable `requireRole()` guard. Org CRUD, member management, and owner-transfer with last-owner protection.
- **Invitations** - create/validate/accept/list/revoke org invites with 72-hour single-use hashed tokens, including a public `/invite/:token` acceptance page.
- **API keys** - generate (plaintext shown once, stored as a SHA-256 hash), scope to 13 granular permissions, list, and revoke, with fire-and-forget `lastUsedAt` tracking.
- **Documented public API** - all 22 endpoints specified in OpenAPI 3.1, served interactively via Scalar at `/docs`, and compiled into a shared `@plinth/types` package for the frontend.
- **React dashboard** - feature-organized pages for members, invitations, settings, API keys, and security, built on TanStack Query with cursor pagination and explicit loading/error/empty states.

See [docs/ROADMAP.md](docs/ROADMAP.md) for the full phase-by-phase build history.

## Tech stack

### Backend

- **Runtime:** Node.js 26 + TypeScript (strict mode, ESM)
- **Framework:** Express 5 with a full middleware stack (helmet, CORS, cookie-parser, morgan, rate limiting, CSRF)
- **Database:** PostgreSQL + Prisma 7 (via the `pg` driver adapter)
- **Validation:** Zod 4 - every request body, query param, and env var validated at runtime
- **Email:** dual transport - Nodemailer/SMTP (Mailpit) in dev, AWS SES v2 HTTPS API in prod - rendering React Email templates
- **API docs:** OpenAPI 3.1 + Scalar UI

### Frontend

- **Framework:** React 19 + Vite 8
- **Styling:** Tailwind CSS 4.3 (CSS-first `@theme` config)
- **Data fetching:** TanStack Query 5 (all server state)
- **Routing:** React Router 7
- **HTTP:** Axios with interceptors for transparent token refresh

### Testing & quality

- **API:** Vitest 4 + Supertest (integration-first) + `vitest-openapi` contract tests
- **Frontend:** React Testing Library + MSW
- **E2E:** Playwright (portfolio screenshots + smoke test)
- **Linting/format:** ESLint + Prettier, enforced via Husky + lint-staged

### Ops & architecture

- **Monorepo:** pnpm workspaces (`apps/api`, `apps/web`, `packages/types`, `packages/openapi`,
  `packages/validation`)
- **Local dev:** Docker Compose with a Caddy reverse proxy (production-parity HTTPS)
- **CI/CD:** GitHub Actions multi-job CI pipeline; continuous deployment via Railway and Vercel native GitHub integrations, with migrations gated by a Railway pre-deploy command

## Getting started

All development runs inside Docker containers - **no local Node.js or pnpm installation required.**

### Prerequisites

- Docker 24+ and Docker Compose v2
- Make (standard on macOS/Linux)

### Setup

```bash
# Clone
git clone https://github.com/jesseiancary/plinth.git
cd plinth

# First-time setup: creates .env files (with auto-generated secrets),
# builds images, runs migrations, and seeds the database
make setup

# Start all services (db + api + web + caddy + mailpit) with hot reload
make dev
```

That's it. `make setup` generates cryptographically secure credentials via `openssl` and wires them into the `.env` files, so there's nothing to fill in by hand.

### Services

| URL                          | Service                  |
| ---------------------------- | ------------------------ |
| `https://localhost`          | Web frontend             |
| `https://localhost/api/v1/*` | REST API                 |
| `https://localhost/health`   | API health check         |
| `https://localhost/docs`     | Scalar API documentation |

Caddy serves a self-signed certificate for `localhost`, so your browser will show a one-time security warning - this is expected in local development.

### Seeded login

The seed script (`apps/api/prisma/seed.ts`) creates a ready-to-use account:

- **Email:** `admin@example.com`
- **Password:** `P@ssword123`
- **Org:** Acme Corporation (`acme`), with the admin user as **owner**

## Development

```bash
make help            # list all commands
make dev             # start all services with logs
make dev-detached    # start in the background
make stop            # stop all services

make test            # run API + web tests
make test-docker     # run tests in an isolated, CI-parity environment
make check           # lint + format + typecheck

make db-migrate      # run Prisma migrations
make db-seed         # seed the database
make db-reset        # reset the database (destructive)
make db-studio       # open Prisma Studio
```

All `make` targets delegate to `pnpm` inside the containers; `pnpm` scripts work directly too if you prefer. See [docs/MAKEFILE.md](docs/MAKEFILE.md) and [docs/DOCKER.md](docs/DOCKER.md) for details.

### Refreshing the screenshots

The dashboard images above are produced by the Playwright harness against the live seeded app:

```bash
make dev-detached && make db-reset && make db-seed   # running, deterministic stack
pnpm --filter web e2e:install                        # one-time: install Chromium
pnpm --filter web e2e:screens                        # overwrites PNGs in apps/web/e2e/screenshots/
```

See [apps/web/e2e/README.md](apps/web/e2e/README.md) for how and why it drives the real login form.

## Testing & CI

- **Integration-first** API tests through the HTTP layer (Supertest), with an 80% coverage threshold enforced in CI.
- **OpenAPI contract tests** (`vitest-openapi`) and a dedicated `openapi-validate` CI job catch any drift between the spec and the implementation.
- **GitHub Actions CI** runs a multi-job pipeline on every PR: lint, typecheck, API tests, web tests, OpenAPI validation, secret scanning, build, Docker build, and security audits.
- **Branch protection:** every change lands via PR with passing checks; squash-merge, auto-delete branch.

Continuous deployment is designed around each platform's native GitHub integration — Railway (API)
and Vercel (frontend) redeploy on every push to `main`, with migrations gated by a Railway pre-deploy
`prisma migrate deploy` command. One-time provisioning is manual and not yet performed, so live
deployment is not yet enabled; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [docs/PORTFOLIO.md](docs/PORTFOLIO.md) - hiring-manager-facing engineering writeup
- [CLAUDE.md](CLAUDE.md) - project context and conventions (source of truth for AI development)
- [AI_DEVELOPMENT.md](AI_DEVELOPMENT.md) - the thoughtful, guardrails-first AI workflow
- [docs/ROADMAP.md](docs/ROADMAP.md) - phase-by-phase build history
- [docs/DOCKER.md](docs/DOCKER.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/SECURITY.md](docs/SECURITY.md) · [docs/LOGGING.md](docs/LOGGING.md)
- [packages/openapi/README.md](packages/openapi/README.md) - API specification & type generation

## License

MIT

## Contributing

This is a portfolio project and is not currently accepting contributions. Feel free to fork and adapt it for your own use.
