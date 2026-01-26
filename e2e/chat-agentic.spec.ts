import { test, expect } from '@playwright/test';
import { ChatPage } from './pages/ChatPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { ToolsetsPage } from './pages/ToolsetsPage.js';

test.describe('Chat Agentic Flow', () => {
  test.describe.configure({ mode: 'serial' });

  const BODHI_SERVER_URL = 'http://localhost:22222';
  const CHAT_APP_URL = 'http://localhost:5173/chat/';
  const TOOLSET_SCOPE = process.env.INTEG_TEST_SCOPE_TOOLSET_EXA_UUID!;
  const TOOLSET_NAME = process.env.INTEG_TEST_TOOLSET_NAME!;
  const EXA_API_KEY = process.env.INTEG_EXA_API_KEY!;

  let toolsetId: string;

  test.skip(
    !TOOLSET_SCOPE || !TOOLSET_NAME || !EXA_API_KEY,
    'Skipping agentic tests - toolset env vars not configured'
  );

  test('agentic chat with toolset state changes @integration', async ({ page }) => {
    const chatPage = new ChatPage(page);
    const loginPage = new LoginPage(page, {
      authUrl: process.env.INTEG_TEST_AUTH_URL!,
      authRealm: process.env.INTEG_TEST_AUTH_REALM!,
      username: process.env.INTEG_TEST_USERNAME!,
      password: process.env.INTEG_TEST_PASSWORD!,
    });
    const toolsetsPage = new ToolsetsPage(page, BODHI_SERVER_URL);

    await test.step('Login and verify initial state', async () => {
      await page.goto('/');
      await loginPage.performOAuthLogin(/.*\/chat\//);
      await chatPage.waitForModelsLoaded();
      await chatPage.openToolsetsPopover();
      await chatPage.waitForToolsetsReady();
      const toolsetRow = page.locator(`[data-testid^="toolset-row-"]`).first();
      const isVisible = await toolsetRow.isVisible();
      expect(isVisible).toBe(true);
      toolsetId = (await toolsetRow.getAttribute('data-testid'))!.replace('toolset-row-', '');
      console.log(`Found toolset ID: ${toolsetId}`);
      const unavailableReason = await chatPage.getToolsetUnavailableReason(toolsetId);
      expect(unavailableReason).toBeNull();
      await chatPage.closeToolsetsPopover();
    });

    await test.step('Execute tool query', async () => {
      await chatPage.selectModelQwen();
      await chatPage.enableToolset(toolsetId);
      const enabledCount = await chatPage.getEnabledToolCount();
      expect(enabledCount).toBeGreaterThan(0);
      await chatPage.sendMessageAndWait('/nothink What is the latest news about AI?');
      await chatPage.waitForAgenticResponseComplete(180000);
    });

    await test.step('Verify tool call and response', async () => {
      const toolCallArgs = await chatPage.getToolCallArguments();
      expect(toolCallArgs.toLowerCase()).toContain('ai');
      const assistantMessage = await chatPage.getLastAssistantMessage();
      expect(assistantMessage.length).toBeGreaterThan(50);
    });

    await test.step('Admin disables toolset type', async () => {
      await page.goto(`${BODHI_SERVER_URL}/ui/toolsets/admin`);
      await toolsetsPage.disableToolsetType(TOOLSET_SCOPE);
      await page.goto(CHAT_APP_URL);
      await chatPage.refreshToolsets();
      const reason = await chatPage.getToolsetUnavailableReason(toolsetId);
      expect(reason).toBe('Disabled by administrator');
    });

    await test.step('User disables toolset', async () => {
      await page.goto(`${BODHI_SERVER_URL}/ui/toolsets/admin`);
      await toolsetsPage.enableToolsetTypeOnAdmin(TOOLSET_SCOPE);
      await page.goto(CHAT_APP_URL);
      await chatPage.refreshToolsets();
      let reason = await chatPage.getToolsetUnavailableReason(toolsetId);
      expect(reason).toBeNull();
      await chatPage.openToolsetsPopover();
      await page.locator(`[data-testid="toolset-expand-${toolsetId}"]`).click();
      await page.waitForTimeout(500);
      await page.locator('[data-testid="toolset-enabled-switch"]').first().click();
      await chatPage.closeToolsetsPopover();
      reason = await chatPage.getToolsetUnavailableReason(toolsetId);
      expect(reason).toBe('Disabled by user');
    });

    await test.step('User deletes toolset', async () => {
      await page.goto(`${BODHI_SERVER_URL}/ui/toolsets`);
      await toolsetsPage.deleteToolset(toolsetId);
      await page.goto(CHAT_APP_URL);
      await chatPage.refreshToolsets();
      await chatPage.openToolsetsPopover();
      const toolsetRow = page.locator(`[data-testid="toolset-row-${toolsetId}"]`);
      const isVisible = await toolsetRow.isVisible();
      expect(isVisible).toBe(false);
      await chatPage.closeToolsetsPopover();
    });

    await test.step('Recreate toolset for other tests', async () => {
      await page.goto(`${BODHI_SERVER_URL}/ui/toolsets/new`);
      await toolsetsPage.configureToolsetWithApiKey(TOOLSET_SCOPE, EXA_API_KEY, TOOLSET_NAME);
      await page.goto(CHAT_APP_URL);
      await chatPage.refreshToolsets();
      await chatPage.openToolsetsPopover();
      const toolsetRows = page.locator('[data-testid^="toolset-row-"]');
      const count = await toolsetRows.count();
      expect(count).toBeGreaterThan(0);
      await chatPage.closeToolsetsPopover();
    });
  });
});
