import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  workers: 3,
  retries: 0,
  use: { baseURL: 'http://127.0.0.1:4183', browserName: 'chromium', locale: 'ru-RU', trace: 'off', serviceWorkers: 'block' },
  webServer: [
    {
      command: 'npm run preview -- --port 4183',
      url: 'http://127.0.0.1:4183',
      reuseExistingServer: false,
    },
    { command: 'npm run dev -- --port 5183', url: 'http://127.0.0.1:5183', reuseExistingServer: false },
    {
      command: 'npm run preview -- --port 4184 --base /kitchen/',
      url: 'http://127.0.0.1:4184/kitchen/',
      reuseExistingServer: false,
    },
  ],
})
