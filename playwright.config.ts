import { defineConfig, devices } from '@playwright/test'

const porta = 3018
const baseURL = `http://127.0.0.1:${porta}`

export default defineConfig({
  testDir: './e2e',
  // Os fluxos alteram o mesmo banco da demonstração: um de cada vez.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // O Next compila cada rota na primeira visita em modo dev.
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${porta}`,
    url: `${baseURL}/api/versao`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
})
