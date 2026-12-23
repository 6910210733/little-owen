import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4180',
    launchOptions: {
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1100, height: 700 }, locale: 'en-US' } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, locale: 'en-US', hasTouch: true, isMobile: true } },
  ],
  webServer: [
    { command: 'npx tsx server/index.ts', url: 'http://127.0.0.1:2567/health', reuseExistingServer: false },
    { command: 'npx vite build --mode e2e && npx vite preview --outDir dist-e2e --port 4180 --host 127.0.0.1', url: 'http://127.0.0.1:4180', reuseExistingServer: false },
  ],
});
