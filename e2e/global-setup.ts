import { BodhiServerManager, resolveTestHfHome } from './utils/index.js';
import { chromium } from '@playwright/test';
import { ToolsetsPage } from './pages/ToolsetsPage.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let bodhiServer: BodhiServerManager | null = null;

async function configureToolsets(bodhiServerUrl: string): Promise<void> {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Navigate to bodhi server's embedded UI and perform OAuth login
    await page.goto(`${bodhiServerUrl}/ui/chat/`);

    // Click the first auth action button (OAuth login)
    await page.click('[data-testid="auth-card-action-0"]');

    // Fill in Keycloak login form
    await page.waitForSelector('#username');
    await page.fill('#username', process.env.INTEG_TEST_USERNAME!);
    await page.fill('#password', process.env.INTEG_TEST_PASSWORD!);
    await page.click('#kc-login');

    // Wait for redirect back to chat UI
    await page.waitForURL(`${bodhiServerUrl}/ui/chat/`);

    const toolsetsPage = new ToolsetsPage(page, bodhiServerUrl);
    const scope = process.env.INTEG_TEST_SCOPE_TOOLSET_EXA_UUID!;
    const apiKey = process.env.INTEG_EXA_API_KEY!;
    const name = process.env.INTEG_TEST_TOOLSET_NAME!;

    await toolsetsPage.enableToolsetTypeOnAdmin(scope);
    await toolsetsPage.configureToolsetWithApiKey(scope, apiKey, name);

    console.log(`[global-setup] Toolset "${name}" configured with scope ${scope}`);
  } catch (error) {
    console.error('[global-setup] Failed to configure toolsets:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

export default async function globalSetup() {
  console.log('[global-setup] Starting Bodhi server for e2e tests...');

  config({ path: path.resolve(__dirname, '.env.test.local'), quiet: true });

  const requiredEnvVars = [
    'INTEG_TEST_AUTH_URL',
    'INTEG_TEST_AUTH_REALM',
    'INTEG_TEST_CLIENT_ID',
    'INTEG_TEST_CLIENT_SECRET',
    'INTEG_TEST_USERNAME',
    'INTEG_TEST_PASSWORD',
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(', ')}. ` +
        `Please create e2e/.env.test from e2e/.env.example and fill in the values.`
    );
  }

  const hfHome = resolveTestHfHome({ testDir: __dirname });

  bodhiServer = new BodhiServerManager({
    hf_home: hfHome,
    port: 22222,
    appStatus: 'ready',
    authUrl: process.env.INTEG_TEST_AUTH_URL!,
    authRealm: process.env.INTEG_TEST_AUTH_REALM!,
    clientId: process.env.INTEG_TEST_CLIENT_ID!,
    clientSecret: process.env.INTEG_TEST_CLIENT_SECRET!,
    host: '127.0.0.1',
    timeout: 30000,
    logLevel: 'debug',
    logToStdout: true,
  });

  try {
    const bodhiServerUrl = await bodhiServer.start();
    console.log(`[global-setup] Bodhi server started at ${bodhiServerUrl}`);

    const hasToolsetConfig =
      process.env.INTEG_EXA_API_KEY &&
      process.env.INTEG_TEST_SCOPE_TOOLSET_EXA_UUID &&
      process.env.INTEG_TEST_TOOLSET_NAME;

    if (hasToolsetConfig) {
      console.log('[global-setup] Configuring toolsets for E2E tests...');
      await configureToolsets(bodhiServerUrl);
      console.log('[global-setup] Toolsets configured successfully');
    } else {
      console.log('[global-setup] Skipping toolset configuration (env vars not set)');
    }
  } catch (error) {
    console.error('[global-setup] Failed to start Bodhi server:', error);
    throw error;
  }

  return async () => {
    console.log('[global-teardown] Stopping Bodhi server...');
    if (bodhiServer) {
      await bodhiServer.stop();
      console.log('[global-teardown] Bodhi server stopped');
    }
  };
}
