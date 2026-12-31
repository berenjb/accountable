import { defineConfig } from '@playwright/test'
import { API_PORT, DB_PATH, WEB_PORT } from './e2e/helpers'

const env = { ACCOUNTABLE_DB_PATH: DB_PATH, ACCOUNTABLE_PORT: String(WEB_PORT), ACCOUNTABLE_API_PORT: String(API_PORT) }

// The tests share one database, so they run one at a time.
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 30_000,
  // GitHub keeps the HTML report of a failed run
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run --frozen uvicorn --app-dir backend app.main:app --host 127.0.0.1 --port ${API_PORT} --log-level warning`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env,
    },
    {
      command: 'node node_modules/vite/bin/vite.js frontend --logLevel warn',
      url: `http://127.0.0.1:${WEB_PORT}`,
      env,
    },
  ],
})
