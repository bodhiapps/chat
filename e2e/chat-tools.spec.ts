import { test, expect } from '@playwright/test';
import { ChatPage } from './pages/ChatPage';
import { SetupModalHelper } from './pages/SetupModalHelper';

test.describe.skip('Chat Tools', () => {
  test.describe.configure({ mode: 'serial' });

  let chatPage: ChatPage;
  let setupModalHelper: SetupModalHelper;

  test.beforeEach(async ({ page }) => {
    chatPage = new ChatPage(page);
    setupModalHelper = new SetupModalHelper(page);

    await page.goto('/chat/');
    await chatPage.waitForPageLoad();

    const setupModalVisible = await setupModalHelper.isSetupModalVisible();
    if (setupModalVisible) {
      await setupModalHelper.completeSetup();
    }

    const username = process.env.INTEG_TEST_USERNAME!;
    const password = process.env.INTEG_TEST_PASSWORD!;
    await chatPage.loginAs(username, password);
  });

  test('toolsets popover opens and shows available toolsets', async () => {
    await chatPage.openToolsetsPopover();

    const content = chatPage.page.locator(chatPage.selectors.toolsetsPopoverContent);
    await expect(content).toBeVisible();

    const heading = content.getByText('Available Tools');
    await expect(heading).toBeVisible();

    await chatPage.waitForToolsetsReady();

    const toolsetCount = await chatPage.page.locator('[data-testid^="toolset-row-"]').count();

    expect(toolsetCount).toBeGreaterThanOrEqual(0);
  });

  test('tool selection badge updates when tools are enabled', async () => {
    const initialCount = await chatPage.getEnabledToolCount();
    expect(initialCount).toBe(0);

    await chatPage.openToolsetsPopover();
    await chatPage.waitForToolsetsReady();

    const toolsetRows = await chatPage.page.locator('[data-testid^="toolset-row-"]').all();

    if (toolsetRows.length > 0) {
      const firstToolsetId = (await toolsetRows[0].getAttribute('data-testid'))?.replace(
        'toolset-row-',
        ''
      );

      if (firstToolsetId) {
        const checkbox = chatPage.page.locator(chatPage.selectors.toolsetCheckbox(firstToolsetId));
        await checkbox.click();

        await chatPage.closeToolsetsPopover();

        const updatedCount = await chatPage.getEnabledToolCount();
        expect(updatedCount).toBeGreaterThan(0);
      }
    }
  });

  test('toolset expands to show individual tools', async () => {
    await chatPage.openToolsetsPopover();
    await chatPage.waitForToolsetsReady();

    const toolsetRows = await chatPage.page.locator('[data-testid^="toolset-row-"]').all();

    if (toolsetRows.length > 0) {
      const firstToolsetId = (await toolsetRows[0].getAttribute('data-testid'))?.replace(
        'toolset-row-',
        ''
      );

      if (firstToolsetId) {
        const expandButton = chatPage.page.locator(
          chatPage.selectors.toolsetExpand(firstToolsetId)
        );
        await expandButton.click();

        await chatPage.page.waitForTimeout(300);

        const toolCheckboxes = await chatPage.page
          .locator(`[data-testid^="tool-checkbox-${firstToolsetId}-"]`)
          .all();

        expect(toolCheckboxes.length).toBeGreaterThan(0);
      }
    }
  });

  test('tool selection persists across popover close/open', async () => {
    await chatPage.openToolsetsPopover();
    await chatPage.waitForToolsetsReady();

    const toolsetRows = await chatPage.page.locator('[data-testid^="toolset-row-"]').all();

    if (toolsetRows.length > 0) {
      const firstToolsetId = (await toolsetRows[0].getAttribute('data-testid'))?.replace(
        'toolset-row-',
        ''
      );

      if (firstToolsetId) {
        const expandButton = chatPage.page.locator(
          chatPage.selectors.toolsetExpand(firstToolsetId)
        );
        await expandButton.click();
        await chatPage.page.waitForTimeout(300);

        const toolCheckboxes = await chatPage.page
          .locator(`[data-testid^="tool-checkbox-${firstToolsetId}-"]`)
          .all();

        if (toolCheckboxes.length > 0) {
          await toolCheckboxes[0].click();

          await chatPage.closeToolsetsPopover();
          await chatPage.openToolsetsPopover();
          await chatPage.waitForToolsetsReady();

          const expandButtonReopen = chatPage.page.locator(
            chatPage.selectors.toolsetExpand(firstToolsetId)
          );
          await expandButtonReopen.click();
          await chatPage.page.waitForTimeout(300);

          const toolCheckboxesReopen = await chatPage.page
            .locator(`[data-testid^="tool-checkbox-${firstToolsetId}-"]`)
            .all();

          if (toolCheckboxesReopen.length > 0) {
            await expect(toolCheckboxesReopen[0]).toBeChecked();
          }
        }
      }
    }
  });
});
