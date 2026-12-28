import { defineConfig, devices } from '@playwright/test';

const PORT = 8123;
const python = process.platform === 'win32' ? 'py' : 'python3';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.spec.mjs',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `${python} serve.py ${PORT} --no-browser`,
    url: `http://localhost:${PORT}`,
    stderr: 'ignore',
    reuseExistingServer: !process.env.CI,
  },
});
