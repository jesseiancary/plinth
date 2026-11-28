import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    // Playwright writes traces, PNGs, and run metadata into apps/web/e2e/ during
    // an e2e run. That directory is inside the Vite root, so the dev server's
    // watcher would otherwise see those writes and trigger a full page reload —
    // which aborts in-flight requests (e.g. the login POST) mid-test. Exclude it.
    watch: {
      ignored: ['**/e2e/**'],
    },
    // The browser reaches this dev server through the Caddy HTTPS proxy on
    // :443 — the Vite port (5173) is internal to the Docker network and not
    // published to the host. Point the HMR websocket at the proxy so Vite can
    // push live updates to the browser; otherwise it defaults to wss://localhost:5173
    // (unreachable) and HMR silently fails, forcing a manual refresh.
    hmr: {
      clientPort: 443,
    },
  },
})
