import { expect, test } from '@playwright/test'

test('login repro (warm)', async ({ page }) => {
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) {
      console.log('[nav]', f.url())
    }
  })
  page.on('response', (r) => {
    if (r.url().includes('/api/')) {
      console.log('[res]', r.status(), r.url())
    }
  })
  page.on('requestfailed', (r) => {
    if (r.url().includes('/api/')) {
      console.log('[reqfailed]', r.failure()?.errorText, r.url())
    }
  })

  await page.goto('/login')
  // Let any dep-optimizer full reload settle before interacting.
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(2500)
  await page.getByLabel('Email').fill('admin@example.com')
  await page.getByLabel('Password').fill('P@ssword123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForTimeout(4000)
  console.log('[final url]', page.url())
  expect(true).toBe(true)
})
