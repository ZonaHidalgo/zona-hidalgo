import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  reporter: process.env.GITHUB_ACTIONS ? [['dot'], ['github']] : undefined,
  workers: 2,
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
    },
    ...(process.env.TODOS_LOS_NAVEGADORES
      ? (['firefox', 'webkit'] as const).map((browserName) => ({
          name: browserName,
          use: { browserName },
        }))
      : []),
  ],
  use: {
    baseURL: 'http://127.0.0.1:4322/zona-hidalgo/',
    locale: 'es-MX',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4322 --ignore-lock',
    url: 'http://127.0.0.1:4322/zona-hidalgo/',
    reuseExistingServer: false,
  },
});
