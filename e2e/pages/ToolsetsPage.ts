import type { Page } from '@playwright/test';

export class ToolsetsPage {
  readonly page: Page;
  readonly baseUrl: string;

  selectors = {
    adminContainer: '[data-testid="admin-toolsets-page"]',
    typeToggle: (scope: string) => `button[role="switch"][data-test-scope="${scope}"]`,
    newContainer: '[data-testid="new-toolset-page"]',
    comboboxTrigger: 'button[role="combobox"]',
    typeOption: (scope: string) => `[data-test-scope="${scope}"]`,
    nameInput: '[data-testid="toolset-name-input"]',
    apiKeyInput: '[data-testid="toolset-api-key-input"]',
    enabledSwitch: '[data-testid="toolset-enabled-switch"]',
    createButton: '[data-testid="toolset-create-button"]',
    toolsetsListPage: '[data-testid="toolsets-list-page"]',
    deleteButton: (toolsetId: string) => `[data-testid="delete-toolset-${toolsetId}"]`,
    deleteConfirmButton: '[data-testid="confirm-delete-button"]',
  };

  constructor(page: Page, baseUrl: string) {
    this.page = page;
    this.baseUrl = baseUrl;
  }

  async navigateToAdmin(): Promise<void> {
    await this.page.goto(`${this.baseUrl}/ui/toolsets/admin`);
    await this.page.waitForSelector(this.selectors.adminContainer);
  }

  async navigateToNew(): Promise<void> {
    await this.page.goto(`${this.baseUrl}/ui/toolsets/new`);
    await this.page.waitForSelector(this.selectors.newContainer);
  }

  async navigateToList(): Promise<void> {
    await this.page.goto(`${this.baseUrl}/ui/toolsets`);
    await this.page.waitForSelector(this.selectors.toolsetsListPage);
  }

  async enableToolsetTypeOnAdmin(scope: string): Promise<void> {
    await this.navigateToAdmin();
    const toggle = this.page.locator(this.selectors.typeToggle(scope));
    const isEnabled = (await toggle.getAttribute('aria-checked')) === 'true';
    if (!isEnabled) {
      await toggle.click();
      await this.page.waitForTimeout(500);
    }
  }

  async disableToolsetType(scope: string): Promise<void> {
    await this.navigateToAdmin();
    const toggle = this.page.locator(this.selectors.typeToggle(scope));
    const isEnabled = (await toggle.getAttribute('aria-checked')) === 'true';
    if (isEnabled) {
      await toggle.click();
      await this.page.waitForTimeout(500);
    }
  }

  async configureToolsetWithApiKey(scope: string, apiKey: string, name?: string): Promise<void> {
    await this.navigateToNew();

    await this.page.locator(this.selectors.comboboxTrigger).click();
    await this.page.locator(this.selectors.typeOption(scope)).click();

    if (name) {
      await this.page.fill(this.selectors.nameInput, name);
    }

    await this.page.fill(this.selectors.apiKeyInput, apiKey);

    const enabledSwitch = this.page.locator(this.selectors.enabledSwitch);
    const isEnabled = (await enabledSwitch.getAttribute('aria-checked')) === 'true';
    if (!isEnabled) {
      await enabledSwitch.click();
    }

    await this.page.locator(this.selectors.createButton).click();
    await this.page.waitForURL(/.*\/toolsets$/);
  }

  async deleteToolset(toolsetId: string): Promise<void> {
    await this.navigateToList();
    await this.page.locator(this.selectors.deleteButton(toolsetId)).click();
    await this.page.locator(this.selectors.deleteConfirmButton).click();
    await this.page.waitForTimeout(500);
  }

  async isToolsetTypeEnabled(scope: string): Promise<boolean> {
    const toggle = this.page.locator(this.selectors.typeToggle(scope));
    const ariaChecked = await toggle.getAttribute('aria-checked');
    return ariaChecked === 'true';
  }
}
