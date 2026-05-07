import path from 'node:path';
import { defineConfig } from '@playwright/test';

const playwrightDbPath = path.join(process.cwd(), '.tmp', 'playwright', 'app.db');

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'npm run start:test',
    port: 4173,
    reuseExistingServer: true,
    timeout: 30000,
    env: {
      PORT: '4173',
      TECH_KNOWLEDGE_COACH_DB_PATH: playwrightDbPath,
      OPENAI_API_KEY: ''
    }
  }
});
