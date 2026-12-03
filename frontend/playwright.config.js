import { defineConfig, devices } from '@playwright/test';

/**
 * Configuração do Playwright.
 *
 * webServer: o Playwright sobe o Vite (`npm run dev`) automaticamente antes
 * do teste e derruba depois. Se o dev server já estiver rodando na porta 5173,
 * ele reaproveita (reuseExistingServer) em vez de abrir outro.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 90_000 },
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

