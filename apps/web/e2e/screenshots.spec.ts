import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'

// Portfolio screenshot walk. Logs in ONCE as the seeded admin (owner of Acme,
// which carries the invitations + API keys), then walks every core screen in a
// single session via client-side navigation, capturing each at 1440x900 @2x.
// Also doubles as a smoke test: it fails if login breaks or a key heading never
// renders.
//
// Why one login + client-side nav (not a login per screen): the /login endpoint
// is rate-limited to 5 attempts / 15 min / IP, and the access token is in-memory
// only. Logging in once and clicking through (no page reload) keeps that token
// alive and stays well under the limit.
//
// Preconditions (see README.md): the Docker stack must be running and seeded —
//   make dev-detached && make db-reset && make db-seed
// PNGs land in apps/web/e2e/screenshots/.

const SCREENSHOTS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'screenshots')

// Seeded credentials from apps/api/prisma/seed.ts. admin@example.com owns Acme
// and sees every admin-only screen (Invitations, API Keys, Danger Zone).
const EMAIL = 'admin@example.com'
const PASSWORD = 'P@ssword123'

const shoot = async (page: Page, name: string) => {
  // Don't wait on networkidle: the Vite HMR websocket keeps a connection open
  // behind the Caddy proxy, so the network never goes idle. Each step already
  // awaits the page's key heading; here we wait for any React Query loading
  // spinner (role="status", aria-label="Loading") to clear so data has painted.
  await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0)
  await page.screenshot({ path: join(SCREENSHOTS_DIR, `${name}.png`), fullPage: true })
}

test('portfolio screenshots', async ({ page }) => {
  await mkdir(SCREENSHOTS_DIR, { recursive: true })

  // 1. Login page — captured before authenticating (shows the demo-credentials card).
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

  // Log in once; the post-login redirect lands on the members page.
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/orgs\/[^/]+\/members/)

  // 2. Members
  await expect(page.getByRole('heading', { name: 'Members', level: 1 })).toBeVisible()
  await shoot(page, 'plinth-members')

  // 3. Invitations
  await page.getByRole('link', { name: 'Invitations' }).click()
  await expect(page.getByRole('heading', { name: 'Invitations', level: 1 })).toBeVisible()
  await shoot(page, 'plinth-invitations')

  // 4. API Keys
  await page.getByRole('link', { name: 'API Keys' }).click()
  await expect(page.getByRole('heading', { name: 'API Keys', level: 1 })).toBeVisible()
  await shoot(page, 'plinth-api-keys')

  // 5. Settings (General + Danger Zone)
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Organization Settings', level: 1 })).toBeVisible()
  await shoot(page, 'plinth-settings')

  // 6. Security
  await page.getByRole('button', { name: 'User menu' }).click()
  await page.getByRole('menuitem', { name: 'Security Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Security Settings', level: 1 })).toBeVisible()
  await shoot(page, 'plinth-security')
})
