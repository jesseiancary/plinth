# e2e screenshots (Playwright)

Playwright setup whose primary job is to produce consistent **portfolio screenshots** of the core
web screens. It drives the real, seeded app through the Caddy HTTPS proxy and also doubles as a
lightweight smoke test (the run fails if login breaks or a page's key heading never renders).

PNGs are written to `apps/web/e2e/screenshots/` and are **committed to the repo** for use in the
root README gallery — rerun the walk to refresh them when the UI changes. (Playwright traces under
`apps/web/e2e/.playwright/` stay gitignored.)

## Why it drives the real login form

- The browser can only reach the app at **`https://localhost`** (Caddy, port 443). Vite (5173) and
  the API (3000) are internal to the Docker network and not published to the host — there's no way to
  bypass the proxy. Caddy serves a self-signed cert, so the Playwright config sets
  `ignoreHTTPSErrors: true`.
- The access token is held **in memory only** (deliberately not persisted, for XSS safety), so auth
  cannot be seeded via localStorage. The spec logs in through the real form as the seeded admin, then
  navigates to each screen via UI clicks (client-side nav keeps the in-memory token alive).
- It logs in **exactly once per run** (not once per screen). The `/login` endpoint is rate-limited to
  5 attempts / 15 min / IP, so a login-per-screen design would trip the limit — and a single run
  stays well under it (you can run ~5 times per 15 min).

## Preconditions

Start and seed the Docker stack (from the repo root):

```bash
make dev-detached     # caddy + web + api + db + mailpit
make db-reset         # clean, deterministic dataset
make db-seed          # users / orgs / members / invitations / api keys
```

Install the Chromium browser binary once (runs on the host, not in a container):

```bash
pnpm --filter web e2e:install     # playwright install chromium
```

## Run

```bash
pnpm --filter web e2e:screens     # playwright test screenshots
```

Captured screens (1440×900 @2x, light theme), logged in as `admin@example.com` / `P@ssword123`
(owner of Acme — the org with the seeded invitations and API keys):

| File                 | Screen                                        |
| -------------------- | --------------------------------------------- |
| `01-login.png`       | Login page (with demo-credentials card)       |
| `02-members.png`     | Members table (role badges)                   |
| `03-invitations.png` | Invitations                                   |
| `04-api-keys.png`    | API Keys (scope badges)                       |
| `05-settings.png`    | Organization Settings (General + Danger Zone) |
| `06-security.png`    | Security Settings                             |

When done: `make stop`.

## Notes

- `pnpm --filter web e2e` runs all Playwright specs; `e2e:screens` runs just the screenshot walk.
- Vitest (the `src/**` component suite) and Playwright are kept separate — Vitest excludes `e2e/**`,
  and Playwright's `testDir` is `./e2e`.
- Screenshots are committed (for the root README gallery); only `apps/web/e2e/.playwright/` traces are
  gitignored. Rerunning `e2e:screens` overwrites the PNGs in place, so review the diff before
  committing refreshed images.
