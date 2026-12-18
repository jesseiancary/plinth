---
title: Plinth — Multi-Tenant SaaS Starter
description: A production-grade multi-tenant SaaS foundation (auth, RBAC, invitations, API keys, documented public REST API) that doubles as a showcase of disciplined, guardrails-first AI-assisted development.

screenshots:
  - apps/web/e2e/screenshots/plinth-members.png
  - apps/web/e2e/screenshots/plinth-invitations.png
  - apps/web/e2e/screenshots/plinth-api-keys.png
  - apps/web/e2e/screenshots/plinth-settings.png
  - apps/web/e2e/screenshots/plinth-security.png
githubUrl: https://github.com/jesseiancary/plinth
liveUrl: https://plinth.jesseiancary.com
tech:
  - TypeScript
  - Node.js / Express
  - React
  - PostgreSQL / Prisma
techStack:
  - label: Backend
    items:
      - Node.js 26
      - Express 5
      - TypeScript (strict)
      - Prisma 7 (pg driver adapter)
      - Zod 4
      - PostgreSQL
  - label: Auth & security
    items:
      - JWT access + httpOnly refresh cookies
      - bcrypt
      - SHA-256 token/key hashing
      - helmet
      - CSRF double-submit cookie
      - express-rate-limit
  - label: Frontend
    items:
      - React 19
      - Vite 8
      - Tailwind CSS 4.3
      - TanStack Query 5
      - React Router 7
      - Axios
  - label: Email
    items:
      - Nodemailer (SMTP/Mailpit)
      - AWS SES v2 HTTPS API
      - React Email templates
  - label: API contract
    items:
      - OpenAPI 3.1
      - Scalar docs
      - openapi-typescript codegen
  - label: Testing & quality
    items:
      - Vitest 4
      - Supertest
      - vitest-openapi contract tests
      - React Testing Library
      - MSW
      - Playwright
  - label: Ops
    items:
      - Docker multi-stage
      - Docker Compose
      - Caddy reverse proxy
      - GitHub Actions CI/CD
      - husky + lint-staged
  - label: Architecture
    items:
      - pnpm workspaces monorepo
      - single-DB row-level tenancy
      - RBAC (owner/admin/member)
      - Claude Code AI tooling
featured: true
order: 1
date: 2026-11-28
---

## Overview

Plinth is the backend most SaaS products need before they can have customers: a multi-tenant foundation where many organizations share one system without ever seeing each other's data. It handles the unglamorous-but-critical plumbing - signing users up, verifying their email, grouping them into organizations with owner/admin/member roles, inviting teammates, issuing programmatic API keys, and exposing it all through a documented public REST API - so that a real product can be built on top of it instead of reinventing accounts and permissions from scratch.

It is built as a genuinely working product, not a demo: every endpoint is validated at runtime, covered by integration tests, and documented in a machine-readable API contract that CI keeps honest. A second, deliberate goal runs alongside the code - it is a worked example of thoughtful AI-assisted development, with a full `.claude/` system of rules, review commands, and specialized agents that enforce the project's own conventions rather than vibe-coding around them.

## Tech stack

- **Backend** - Node.js 26 and Express 5 in strict TypeScript, with Prisma 7 (using the `pg` driver adapter) over PostgreSQL and Zod 4 validating every request body, query param, and environment variable at runtime.
- **Auth & security** - Manually rolled JWT access tokens with httpOnly refresh-cookie rotation, bcrypt password hashing, SHA-256 hashing for invitation tokens and API keys, plus helmet security headers, a double-submit-cookie CSRF layer, and per-endpoint rate limiting.
- **Frontend** - React 19 with Vite 8, Tailwind CSS 4.3 (CSS-first `@theme` config), TanStack Query 5 for all server state, React Router 7, and Axios with interceptors that transparently refresh expired tokens.
- **Email** - A dual-transport email service: Nodemailer against SMTP/Mailpit in development and the AWS SES v2 HTTPS API in production (Railway's Hobby plan blocks outbound SMTP), rendering React Email templates.
- **API contract** - A hand-written OpenAPI 3.1 spec as the source of truth, served interactively via Scalar at `/docs` and compiled into shared TypeScript types with `openapi-typescript`.
- **Testing & quality** - Integration-first API tests with Vitest 4 and Supertest, automated OpenAPI contract tests via `vitest-openapi`, React Testing Library with MSW for the frontend, and a Playwright harness for end-to-end screenshots.
- **Ops** - Multi-stage Docker builds, Docker Compose with a Caddy reverse proxy for production-parity local HTTPS, a GitHub Actions CI pipeline (~11 gated jobs), and platform-native continuous deployment on Railway and Vercel with migrations gated by a Railway pre-deploy command.
- **Architecture** - A pnpm-workspaces monorepo (`apps/api`, `apps/web`, `packages/types`, `packages/openapi`, `packages/validation`) built on single-database row-level tenancy, an owner/admin/member RBAC model, and a bespoke Claude Code tooling layer.

## What I built

- **Single-database multi-tenancy with strict isolation.** Every tenant-scoped resource carries an `organizationId`, and all Prisma queries filter by `req.tenantId` derived from the JWT or API key - never from client input - so cross-tenant access is structurally impossible rather than merely discouraged (see `apps/api/src/routes/members.ts` and the `requireRole()` middleware).
- **A complete authentication system, hand-rolled.** Register, login, refresh, logout, and `/auth/me` endpoints implement JWT access tokens plus httpOnly refresh cookies with rotation via a `tokenVersion` field, built deliberately without an auth library to demonstrate the mechanics (`apps/api/src/routes/auth.ts`).
- **Email verification via a pending-registration model.** Accounts are not materialized until a single-use, SHA-256-hashed token is verified; unverified sign-ups have no `User` row yet, which makes duplicate-registration handling enumeration-safe by construction, and a full password-reset flow invalidates all sessions on use.
- **Invitation and RBAC flows with the hard edge cases covered.** Org invitations (create, validate, accept, list, revoke) with 72-hour single-use hashed tokens, plus owner-transfer, last-owner protection, and self-demotion rules - the authorization corners that are easy to get subtly wrong.
- **API key management for programmatic access.** Keys are shown in plaintext exactly once, stored only as SHA-256 hashes, scoped to 13 granular permissions, and support revocation and fire-and-forget `lastUsedAt` tracking (`apps/api/src/routes/api-keys.ts`).
- **A documented public REST API.** All 22 endpoints are specified in OpenAPI 3.1 with realistic examples and error codes, served through Scalar, and compiled into a shared `@plinth/types` package consumed by the frontend.
- **A React dashboard for the whole surface.** Feature-organized pages for members, invitations, org settings, and API keys - with cursor pagination, role badges, and show-once key modals - plus a public `/invite/:token` acceptance page, all built on TanStack Query with explicit loading/error/empty states.

## Engineering decisions & challenges

- **Tenant isolation as a non-negotiable invariant.** Rather than trusting any client-supplied organization identifier, the API sources `organizationId` exclusively from authenticated context and follows a deliberate 404-vs-403 matrix so the system never leaks whether an org a caller can't access even exists - the difference between "you can't do that" and "that isn't here."
- **Keeping the API contract from drifting.** The OpenAPI spec is hand-written and the backend uses hand-written Zod schemas (chosen over generated validators for better error messages and refinement control), so the two could silently diverge; `vitest-openapi` contract tests and a dedicated CI `openapi-validate` job catch drift on every PR.
- **Enumeration-safe auth without sacrificing UX.** The pending-registration refactor solves a real tension - you want to tell a legitimate user "check your email" and tell an attacker nothing - by deferring account creation until verification and sending an "account already exists" notice to the real inbox owner instead of returning a distinguishing error.
- **Production-parity local development.** Local dev runs behind Caddy with auto-generated HTTPS, mirroring the production reverse-proxy/ALB pattern so that cookie `Secure`/`SameSite` behavior, CSRF, and HMR-through-proxy all behave the same locally as in production - bugs that only appear over HTTPS surface on the laptop, not in prod.
- **A migrate-gated deployment pipeline.** Continuous deployment runs through Railway's and Vercel's native GitHub integrations rather than a hand-rolled Actions workflow; a Railway pre-deploy command runs Prisma `migrate deploy` as a gating step before the new API release starts serving traffic — a failed migration aborts the release — so the database schema is never ahead of or behind the code that depends on it.
- **AI development treated as an engineering discipline.** The `.claude/` directory encodes the project's conventions as always-active rules, 15 slash commands, auto-loaded skills, and specialized review agents (code-reviewer, security-auditor, db-architect) each with persistent memory - using AI as an enforced guardrail system, documented in `AI_DEVELOPMENT.md`, rather than ad-hoc generation.

## Outcome

Plinth ships a working multi-tenant SaaS backend and dashboard across eight phases - database and API foundation, authentication, multi-tenancy core, OpenAPI documentation, a React frontend, the AI tooling showcase, a testing pass, and email/verification infrastructure - all built through a strict PR-only workflow behind a GitHub Actions CI pipeline of roughly eleven gated jobs (lint, typecheck, tests, OpenAPI validation, secret scanning, and security audits). Deployment to Railway and Vercel is designed around each platform's native GitHub integration, with migrations gated by a Railway pre-deploy command; one-time provisioning is manual, so it is not yet live. The project demonstrates the skills a product engineer is actually hired for: secure multi-tenant data modeling, authentication and authorization built from first principles, contract-driven API design, integration-first testing, and the operational discipline to keep all of it consistent as it grows.
