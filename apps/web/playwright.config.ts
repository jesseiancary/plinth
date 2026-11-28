import { defineConfig } from '@playwright/test'

// Playwright drives the real app through the Caddy HTTPS proxy on :443. The
// Vite (5173) and API (3000) ports are internal to the Docker network and not
// published to the host, so the browser must go through https://localhost. The
// cert is Caddy's self-signed localhost cert, hence ignoreHTTPSErrors.
//
// The Docker stack is started and seeded manually (see e2e/README.md) — there
// is intentionally no `webServer` block, which would try to boot a server
// Playwright doesn't own.
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.playwright',
  // Screenshots are a single sequential walk through seeded data; parallelism
  // and retries would only muddy the DB state and the output.
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    baseURL: 'https://localhost',
    ignoreHTTPSErrors: true,
    colorScheme: 'light',
    // 1440x900 @1x PNGs for the portfolio. The app has no dark mode, so light only.
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    // Capture a trace (into the ignored e2e/.playwright/) whenever a run fails —
    // useful since this spec doubles as a smoke test and retries are off.
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium' }],
})
