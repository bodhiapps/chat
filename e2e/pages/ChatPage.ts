import { Page, expect } from '@playwright/test';
import { SettingsSection } from './SettingsSection';

export class ChatPage {
  readonly settingsSection: SettingsSection;

  constructor(public page: Page) {
    this.settingsSection = new SettingsSection(page);
  }

  selectors = {
    appTitle: '[data-testid="app-title"]',
    settingsButton: '[data-testid="btn-settings"]',
    appSettingsButton: '[data-testid="btn-app-settings"]',
    loginButton: '[data-testid="btn-auth-login"]',
    logoutButton: '[data-testid="btn-auth-logout"]',
    authSection: '[data-testid="section-auth"]',
    authName: '[data-testid="span-auth-name"]',
    modelSelector: '[data-testid="model-selector"]',
    refreshModelsBtn: '[data-testid="btn-refresh-models"]',
    chatInput: '[data-testid="chat-input"]',
    sendButton: '[data-testid="send-button"]',
    newChatButton: '[data-testid="btn-new-chat"]',
    userMessage: '[data-testid="message-user"]',
    assistantMessage: '[data-testid="message-assistant"]',
    streamingIndicator: '[data-testid="streaming-indicator"]',
    chatArea: '[data-testid="chat-area"]',
    conversationSidebar: '[data-testid="conversation-sidebar"]',
    newConversationButton: '[data-testid="btn-new-conversation"]',
    showSidebarButton: '[data-testid="btn-show-sidebar"]',
    hideSidebarButton: '[data-testid="btn-hide-sidebar"]',
    conversationItem: '[data-testid="conversation-item"]',
    deleteConversationButton: '[data-testid="btn-delete-conversation"]',
    pinConversationButton: '[data-testid="btn-pin-conversation"]',
    searchConversationsButton: '[data-testid="btn-search-conversations"]',
    searchModal: '[data-testid="search-modal"]',
    searchInput: '[data-testid="search-input"]',
    searchResultGroup: '[data-testid="search-result-group"]',
    searchResultMessage: '[data-testid="search-result-message"]',
    sidebarLoginPrompt: '[data-testid="sidebar-login-prompt"]',
    codeBlock: '.markdown-content pre code',
    codeBlockHeader: '.code-block-header',
    copyCodeButton: '.copy-code-btn',
    previewCodeButton: '.preview-code-btn',
    htmlPreviewDialog: '[data-testid="html-preview-dialog"]',
    latexFormula: '.katex',
    markdownTable: '.markdown-content table',
    thinkingBlock: '[data-testid="thinking-block"]',
    thinkingBlockToggle: '[data-testid="thinking-block-toggle"]',
    thinkingBlockContent: '[data-testid="thinking-block-content"]',
    // Message action buttons
    messageActions: '[data-testid="message-actions"]',
    copyMessageButton: '[data-testid="btn-copy-message"]',
    editMessageButton: '[data-testid="btn-edit-message"]',
    deleteMessageButton: '[data-testid="btn-delete-message"]',
    copySuccessIcon: '[data-testid="copy-success-icon"]',
    // Edit mode
    editTextarea: '[data-testid="edit-message-textarea"]',
    // Delete confirmation
    deleteMessageDialog: '[data-testid="delete-message-dialog"]',
    deleteConfirmButton: '[data-testid="btn-confirm-delete"]',
    deleteCancelButton: '[data-testid="btn-cancel-delete"]',
    deleteCascadeCount: '[data-testid="delete-cascade-count"]',
    // Mobile kebab menu
    messageKebabMenu: '[data-testid="message-kebab-menu"]',
    messageActionsDropdown: '[data-testid="message-actions-dropdown"]',
    // Toolsets
    toolsetsPopoverTrigger: '[data-testid="toolsets-popover-trigger"]',
    toolsetsPopoverContent: '[data-testid="toolsets-popover-content"]',
    toolsetsBadge: '[data-testid="toolsets-badge"]',
    toolsetRow: (id: string) => `[data-testid="toolset-row-${id}"]`,
    toolsetCheckbox: (id: string) => `[data-testid="toolset-checkbox-${id}"]`,
    toolsetExpand: (id: string) => `[data-testid="toolset-expand-${id}"]`,
    toolCheckbox: (toolsetId: string, toolName: string) =>
      `[data-testid="tool-checkbox-${toolsetId}-${toolName}"]`,
    toolCall: (id: string) => `[data-testid="tool-call-${id}"]`,
    toolCallToggle: (id: string) => `[data-testid="tool-call-toggle-${id}"]`,
    toolCallStatus: (id: string) => `[data-testid="tool-call-status-${id}"]`,
    // Settings
    maxToolIterationsInput: '[data-testid="settings-max-tool-iterations"]',
    toolTimeoutInput: '[data-testid="settings-tool-timeout"]',
  };

  async waitForPageLoad(): Promise<void> {
    await this.page.locator(this.selectors.appTitle).waitFor();
  }

  async clickSettings(): Promise<void> {
    await this.page.locator(this.selectors.settingsButton).click();
  }

  async clickLoginAndWaitForRedirect(): Promise<void> {
    await this.page.locator(this.selectors.loginButton).click();
    await this.page.waitForURL(/.*/);
  }

  async waitForAuthenticated(): Promise<void> {
    await this.page
      .locator(`${this.selectors.authSection}[data-teststate="authenticated"]`)
      .waitFor();
  }

  async waitForUnauthenticated(): Promise<void> {
    await this.page
      .locator(`${this.selectors.authSection}[data-teststate="unauthenticated"]`)
      .waitFor();
  }

  async fillKeycloakLogin(username: string, password: string): Promise<void> {
    await this.page.waitForSelector('#username');
    await this.page.fill('#username', username);
    await this.page.fill('#password', password);
    await this.page.click('#kc-login');
    await this.page.waitForURL(/.*\/chat\//);
  }

  async selectModel(modelName: string): Promise<void> {
    await this.page.locator(this.selectors.modelSelector).fill(modelName);
  }

  async waitForModelsLoaded(): Promise<void> {
    await this.page.locator(this.selectors.refreshModelsBtn).waitFor({ state: 'visible' });
    await this.page.waitForFunction(() => {
      const selector = document.querySelector('[data-testid="model-selector"]');
      return selector && !selector.textContent?.includes('No models');
    });
  }

  async sendMessage(message: string): Promise<void> {
    const messageCountBefore = await this.getMessageCount();
    await this.page.locator(this.selectors.chatInput).fill(message);
    await this.page.locator(this.selectors.sendButton).click();
    await this.page
      .locator(`${this.selectors.userMessage}[data-test-index="${messageCountBefore}"]`)
      .waitFor({ state: 'visible' });
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async verifyLastUserMessage(expectedText: string): Promise<void> {
    await this.page
      .locator(this.selectors.chatArea + '[data-teststate="idle"]')
      .waitFor({ state: 'visible', timeout: 120000 });
    const messageCount = await this.getMessageCount();
    const lastUserIndex = messageCount - 2;
    const lastUserMessage = this.page.locator(
      `${this.selectors.userMessage}[data-test-index="${lastUserIndex}"]`
    );
    await lastUserMessage.scrollIntoViewIfNeeded();
    await lastUserMessage.getByText(expectedText, { exact: false }).waitFor({ state: 'visible' });
  }

  async verifyLastAssistantMessage(expectedText: string): Promise<void> {
    await this.page
      .locator(this.selectors.chatArea + '[data-teststate="idle"]')
      .waitFor({ state: 'visible', timeout: 120000 });
    const messageCount = await this.getMessageCount();
    const lastAssistantIndex = messageCount - 1;
    const lastAssistantMessage = this.page.locator(
      `${this.selectors.assistantMessage}[data-test-index="${lastAssistantIndex}"]`
    );
    await lastAssistantMessage.scrollIntoViewIfNeeded();
    await lastAssistantMessage
      .getByText(new RegExp(expectedText, 'i'))
      .waitFor({ state: 'visible' });
  }

  async waitForResponse(timeout = 120000): Promise<string> {
    await this.page
      .locator(this.selectors.chatArea + '[data-teststate="idle"]')
      .waitFor({ timeout });
    const messages = await this.page.locator(this.selectors.assistantMessage).all();
    const lastMessage = messages[messages.length - 1];
    return (await lastMessage.textContent()) || '';
  }

  async getLastAssistantResponse(): Promise<string> {
    const messages = await this.page.locator(this.selectors.assistantMessage).all();
    const lastMessage = messages[messages.length - 1];
    return (await lastMessage.textContent()) || '';
  }

  countWords(text: string): number {
    return text
      .trim()
      .split(/\s+/)
      .filter(word => word.length > 0).length;
  }

  containsAnyWord(text: string, words: string[]): boolean {
    const lowerText = text.toLowerCase();
    return words.some(word => lowerText.includes(word.toLowerCase()));
  }

  async clickNewChat(): Promise<void> {
    await this.page.locator(this.selectors.newChatButton).click();
  }

  async isSidebarVisible(): Promise<boolean> {
    return await this.page.locator(this.selectors.conversationSidebar).isVisible();
  }

  async clickShowSidebar(): Promise<void> {
    await this.page.locator(this.selectors.showSidebarButton).click();
  }

  async clickHideSidebar(): Promise<void> {
    await this.page.locator(this.selectors.hideSidebarButton).click();
  }

  async clickNewConversation(): Promise<void> {
    await this.page.locator(this.selectors.newConversationButton).click();
    await this.page.locator('[data-testid="chat-area"][data-test-message-count="0"]').waitFor();
  }

  async getConversationCount(): Promise<number> {
    return await this.page.locator(this.selectors.conversationItem).count();
  }

  async getConversationTitles(): Promise<string[]> {
    const items = await this.page.locator(this.selectors.conversationItem).all();
    const titles: string[] = [];
    for (const item of items) {
      const text = await item.textContent();
      titles.push(text?.trim() || '');
    }
    return titles;
  }

  async clickConversationByIndex(index: number): Promise<void> {
    const conversationItem = this.page.locator(this.selectors.conversationItem).nth(index);
    const chatId = await conversationItem.getAttribute('data-test-chat-id');
    await conversationItem.click();
    await this.waitForConversationLoaded(chatId || '');
  }

  async waitForConversationLoaded(expectedChatId?: string): Promise<void> {
    await this.page
      .locator('[data-testid="chat-container"][data-teststate="ready"]')
      .waitFor({ state: 'visible' });
    const selector = expectedChatId
      ? `[data-testid="chat-area"][data-test-chat-id="${expectedChatId}"]`
      : '[data-testid="chat-area"]:not([data-test-chat-id=""])';
    await this.page.locator(selector).waitFor({ state: 'visible' });
  }

  async deleteConversationByIndex(index: number): Promise<void> {
    const countBefore = await this.getConversationCount();
    const item = this.page.locator(this.selectors.conversationItem).nth(index);
    await item.hover();
    await item.locator(this.selectors.deleteConversationButton).click();
    await this.page
      .locator(
        `[data-testid="conversation-sidebar"][data-test-conversation-count="${countBefore - 1}"]`
      )
      .waitFor();
  }

  async getMessageCount(): Promise<number> {
    const userCount = await this.page.locator(this.selectors.userMessage).count();
    const assistantCount = await this.page.locator(this.selectors.assistantMessage).count();
    return userCount + assistantCount;
  }

  async clickLogout(): Promise<void> {
    await this.page.locator(this.selectors.logoutButton).click();
  }

  async waitForLoggedOut(): Promise<void> {
    await this.page
      .locator(`${this.selectors.authSection}[data-teststate="unauthenticated"]`)
      .waitFor();
  }

  async pinConversationByIndex(index: number): Promise<void> {
    const item = this.page.locator(this.selectors.conversationItem).nth(index);
    await item.hover();
    await item.locator(this.selectors.pinConversationButton).click();
    await this.page
      .locator(`${this.selectors.conversationItem}[data-teststate="pinned"]`)
      .waitFor({ state: 'visible' });
  }

  async unpinConversationByIndex(index: number): Promise<void> {
    const item = this.page.locator(this.selectors.conversationItem).nth(index);
    await item.hover();
    await item.locator(this.selectors.pinConversationButton).click();
    await this.page
      .locator(`${this.selectors.conversationItem}[data-teststate="pinned"]`)
      .waitFor({ state: 'hidden' });
  }

  async getPinnedCount(): Promise<number> {
    const scrollArea = this.page.locator('div[data-test-pinned-count]');
    const count = await scrollArea.getAttribute('data-test-pinned-count');
    return parseInt(count || '0', 10);
  }

  async isConversationPinned(index: number): Promise<boolean> {
    const item = this.page.locator(this.selectors.conversationItem).nth(index);
    const state = await item.getAttribute('data-teststate');
    return state === 'pinned';
  }

  async openSearchModal(): Promise<void> {
    await this.page.locator(this.selectors.searchConversationsButton).click();
    await this.page.locator(this.selectors.searchModal).waitFor({ state: 'visible' });
  }

  async searchConversations(query: string): Promise<void> {
    await this.page.locator(this.selectors.searchInput).fill(query);
    await this.page.waitForTimeout(350);
  }

  async getSearchResultCount(): Promise<number> {
    return await this.page.locator(this.selectors.searchResultGroup).count();
  }

  async clickSearchResult(groupIndex: number, messageIndex: number): Promise<string> {
    const group = this.page.locator(this.selectors.searchResultGroup).nth(groupIndex);
    const conversationId = (await group.getAttribute('data-conversation-id')) || '';
    const message = group.locator(this.selectors.searchResultMessage).nth(messageIndex);
    await message.click();
    await this.page.locator(this.selectors.searchModal).waitFor({ state: 'hidden' });
    await this.waitForConversationLoaded(conversationId);
    return conversationId;
  }

  async closeSearchModal(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await this.page.locator(this.selectors.searchModal).waitFor({ state: 'hidden' });
  }

  async isSidebarLoginPromptVisible(): Promise<boolean> {
    return await this.page.locator(this.selectors.sidebarLoginPrompt).isVisible();
  }

  async isSearchButtonDisabled(): Promise<boolean> {
    return await this.page.locator(this.selectors.searchConversationsButton).isDisabled();
  }

  async isNewChatButtonDisabled(): Promise<boolean> {
    return await this.page.locator(this.selectors.newConversationButton).isDisabled();
  }

  async openSettings(): Promise<void> {
    await this.page.locator(this.selectors.appSettingsButton).click();
    await this.settingsSection.expectOpen();
  }

  async loginAs(username: string, password: string): Promise<void> {
    await this.waitForUnauthenticated();
    await this.clickLoginAndWaitForRedirect();
    await this.fillKeycloakLogin(username, password);
    await this.waitForAuthenticated();
    await this.waitForModelsLoaded();
  }

  async isDarkMode(): Promise<boolean> {
    const html = this.page.locator('html');
    const classList = await html.getAttribute('class');
    return classList?.includes('dark') || false;
  }

  async hasCodeBlockWithLanguage(language: string): Promise<boolean> {
    const codeBlocks = await this.page.locator(this.selectors.codeBlock).all();
    for (const block of codeBlocks) {
      const classList = await block.getAttribute('class');
      if (classList?.includes(`language-${language}`)) {
        return true;
      }
    }
    return false;
  }

  async clickCopyButtonForCodeBlock(index: number = 0): Promise<void> {
    const copyButtons = await this.page.locator(this.selectors.copyCodeButton).all();
    await copyButtons[index].click();
  }

  async clickPreviewButtonForCodeBlock(index: number = 0): Promise<void> {
    const previewButtons = await this.page.locator(this.selectors.previewCodeButton).all();
    await previewButtons[index].click();
    await this.page.locator(this.selectors.htmlPreviewDialog).waitFor({ state: 'visible' });
  }

  async closeHtmlPreviewDialog(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await this.page.locator(this.selectors.htmlPreviewDialog).waitFor({ state: 'hidden' });
  }

  async hasLatexFormula(): Promise<boolean> {
    const count = await this.page.locator(this.selectors.latexFormula).count();
    return count > 0;
  }

  async hasMarkdownTable(): Promise<boolean> {
    return await this.page.locator(this.selectors.markdownTable).isVisible();
  }

  async getTableCellText(row: number, col: number): Promise<string> {
    const cell = this.page
      .locator(`${this.selectors.markdownTable} tr`)
      .nth(row)
      .locator('th, td')
      .nth(col);
    return (await cell.textContent()) || '';
  }

  async hasThinkingBlock(): Promise<boolean> {
    return await this.page.locator(this.selectors.thinkingBlock).isVisible();
  }

  async toggleThinkingBlock(): Promise<void> {
    await this.page.locator(this.selectors.thinkingBlockToggle).click();
  }

  async isThinkingBlockExpanded(): Promise<boolean> {
    return await this.page.locator(this.selectors.thinkingBlockContent).isVisible();
  }

  // ===== Message Action Methods =====

  async hoverMessage(index: number): Promise<void> {
    // Need to hover the grandparent container that has the hover handlers
    // Structure: outer div (with hover) > inner div > message bubble
    const message = this.page.locator(
      `${this.selectors.userMessage}[data-test-index="${index}"], ${this.selectors.assistantMessage}[data-test-index="${index}"]`
    );
    // Get the grandparent element that has the hover handlers (go up 2 levels)
    const container = message.locator('..').locator('..');
    await container.hover();
    // Wait for actions container to become visible (opacity change)
    const actionsContainer = this.page.locator(`${this.selectors.messageActions}`);
    await actionsContainer.first().waitFor({ state: 'visible' });
  }

  async clickCopyMessage(index: number): Promise<void> {
    await this.hoverMessage(index);
    const copyBtn = this.page.locator(
      `${this.selectors.copyMessageButton}[data-message-index="${index}"]`
    );
    await copyBtn.click();
  }

  async verifyCopySuccess(index: number): Promise<boolean> {
    const copyBtn = this.page.locator(
      `${this.selectors.copyMessageButton}[data-message-index="${index}"][data-copy-state="copied"]`
    );
    // Wait for copy state to change to 'copied'
    try {
      await copyBtn.waitFor({ state: 'visible', timeout: 2000 });
      return true;
    } catch {
      return false;
    }
  }

  async getUserMessageContent(index: number): Promise<string> {
    const message = this.page.locator(`${this.selectors.userMessage}[data-test-index="${index}"]`);
    return (await message.textContent()) || '';
  }

  async getAssistantMessageContent(index: number): Promise<string> {
    const message = this.page.locator(
      `${this.selectors.assistantMessage}[data-test-index="${index}"]`
    );
    return (await message.textContent()) || '';
  }

  /**
   * Assert user message contains text using Playwright's auto-retry mechanism.
   * This waits for the content to update with built-in timeout.
   */
  async expectUserMessageContains(index: number, text: string): Promise<void> {
    const message = this.page.locator(`${this.selectors.userMessage}[data-test-index="${index}"]`);
    await expect(message).toContainText(text);
  }

  /**
   * Assert assistant message contains text using Playwright's auto-retry mechanism.
   */
  async expectAssistantMessageContains(index: number, text: string): Promise<void> {
    const message = this.page.locator(
      `${this.selectors.assistantMessage}[data-test-index="${index}"]`
    );
    await expect(message).toContainText(text);
  }

  // ===== Edit Methods =====

  async startEditMessage(index: number): Promise<void> {
    await this.hoverMessage(index);
    const editBtn = this.page.locator(
      `${this.selectors.editMessageButton}[data-message-index="${index}"]`
    );
    await editBtn.click();
    // Wait for edit mode to be active (data-teststate="editing")
    await this.page
      .locator(
        `${this.selectors.userMessage}[data-test-index="${index}"][data-teststate="editing"]`
      )
      .waitFor({ state: 'visible' });
    await this.page.locator(this.selectors.editTextarea).waitFor({ state: 'visible' });
  }

  async fillEditTextarea(content: string): Promise<void> {
    const textarea = this.page.locator(this.selectors.editTextarea);
    // Click to focus first, then fill
    await textarea.click();
    await textarea.fill(content);
  }

  async saveEdit(): Promise<void> {
    // Press Enter to save (same as chat input behavior)
    await this.page.locator(this.selectors.editTextarea).press('Enter');
    // Wait for edit textarea to be hidden
    await this.page.locator(this.selectors.editTextarea).waitFor({ state: 'hidden' });
  }

  async cancelEdit(): Promise<void> {
    // Press Escape to cancel
    await this.page.locator(this.selectors.editTextarea).press('Escape');
    await this.page.locator(this.selectors.editTextarea).waitFor({ state: 'hidden' });
  }

  async isInEditMode(): Promise<boolean> {
    return await this.page.locator(this.selectors.editTextarea).isVisible();
  }

  async getEditTextareaContent(): Promise<string> {
    return await this.page.locator(this.selectors.editTextarea).inputValue();
  }

  // ===== Delete Methods =====

  async clickDeleteMessage(index: number): Promise<void> {
    await this.hoverMessage(index);
    const deleteBtn = this.page.locator(
      `${this.selectors.deleteMessageButton}[data-message-index="${index}"]`
    );
    await deleteBtn.click();
    await this.page.locator(this.selectors.deleteMessageDialog).waitFor({ state: 'visible' });
  }

  async confirmDelete(): Promise<void> {
    await this.page.locator(this.selectors.deleteConfirmButton).click();
    await this.page.locator(this.selectors.deleteMessageDialog).waitFor({ state: 'hidden' });
  }

  async cancelDelete(): Promise<void> {
    await this.page.locator(this.selectors.deleteCancelButton).click();
    await this.page.locator(this.selectors.deleteMessageDialog).waitFor({ state: 'hidden' });
  }

  async getDeleteCascadeCount(): Promise<number> {
    const countElement = this.page.locator(this.selectors.deleteCascadeCount);
    const isVisible = await countElement.isVisible();
    if (!isVisible) return 1;
    const text = await countElement.textContent();
    const match = text?.match(/(\d+)/);
    return match ? parseInt(match[1], 10) + 1 : 1;
  }

  async isDeleteDialogVisible(): Promise<boolean> {
    return await this.page.locator(this.selectors.deleteMessageDialog).isVisible();
  }

  // ===== Keyboard Shortcut Methods =====

  async getPlatformModifier(): Promise<'Meta' | 'Control'> {
    const isMac = await this.page.evaluate(() => navigator.platform.includes('Mac'));
    return isMac ? 'Meta' : 'Control';
  }

  async pressSearchShortcut(): Promise<void> {
    const mod = await this.getPlatformModifier();
    await this.page.keyboard.press(`${mod}+k`);
  }

  async pressNewChatShortcut(): Promise<void> {
    const mod = await this.getPlatformModifier();
    await this.page.keyboard.press(`${mod}+Shift+o`);
  }

  async isSearchModalVisible(): Promise<boolean> {
    return await this.page.locator(this.selectors.searchModal).isVisible();
  }

  // ===== Toolsets Methods =====

  async openToolsetsPopover(): Promise<void> {
    await this.page.locator(this.selectors.toolsetsPopoverTrigger).click();
    await this.page.locator(this.selectors.toolsetsPopoverContent).waitFor({ state: 'visible' });
  }

  async closeToolsetsPopover(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await this.page.locator(this.selectors.toolsetsPopoverContent).waitFor({ state: 'hidden' });
  }

  async enableToolset(toolsetId: string): Promise<void> {
    await this.openToolsetsPopover();
    await this.page.locator(this.selectors.toolsetCheckbox(toolsetId)).click();
    const badge = this.page.locator(this.selectors.toolsetsBadge);
    await badge.waitFor({ state: 'visible' });
  }

  async getEnabledToolCount(): Promise<number> {
    const badge = this.page.locator(this.selectors.toolsetsBadge);
    const isVisible = await badge.isVisible();
    if (!isVisible) return 0;
    const text = await badge.textContent();
    return parseInt(text || '0', 10);
  }

  async waitForToolsetsReady(): Promise<void> {
    await this.page
      .locator(`${this.selectors.toolsetsPopoverContent}[data-teststate="ready"]`)
      .waitFor({ state: 'visible' });
  }

  async waitForToolCallComplete(id: string): Promise<void> {
    const toolCall = this.page.locator(this.selectors.toolCall(id));
    await toolCall.waitFor({
      state: 'visible',
      timeout: 120000,
    });
    await this.page
      .locator(
        `${this.selectors.toolCall(id)}[data-teststate="completed"], ${this.selectors.toolCall(id)}[data-teststate="error"]`
      )
      .waitFor({ timeout: 120000 });
  }

  async selectModelQwen(): Promise<void> {
    const models = await this.page.locator('#model-suggestions option').allTextContents();
    const qwenModel = models.find(m => /[Qq]wen/.test(m));
    if (qwenModel) {
      await this.page.locator(this.selectors.modelSelector).fill(qwenModel);
    }
  }

  async waitForAgenticResponseComplete(timeout = 120000): Promise<void> {
    await this.page.waitForFunction(
      () => {
        const messages = document.querySelectorAll('[data-testid^="message-"]');
        const lastMessage = messages[messages.length - 1];
        if (!lastMessage) return false;
        const role = lastMessage.getAttribute('data-role');
        const streaming = lastMessage.getAttribute('data-streaming');
        return role === 'assistant' && streaming === 'false';
      },
      { timeout }
    );
  }

  async expandToolCall(): Promise<void> {
    const toolCallToggle = this.page.locator('[data-testid^="tool-call-toggle-"]').first();
    const isExpanded = (await toolCallToggle.getAttribute('aria-expanded')) === 'true';
    if (!isExpanded) {
      await toolCallToggle.click();
      await this.page.waitForTimeout(300);
    }
  }

  async getToolCallArguments(): Promise<string> {
    await this.expandToolCall();
    const argsElement = this.page.locator('[data-testid^="tool-call-"]').first();
    const text = await argsElement.textContent();
    return text || '';
  }

  async getLastAssistantMessage(): Promise<string> {
    const messages = this.page.locator('[data-testid^="message-"][data-role="assistant"]');
    const count = await messages.count();
    if (count === 0) return '';
    const lastMessage = messages.nth(count - 1);
    const text = await lastMessage.textContent();
    return text || '';
  }

  async getToolsetUnavailableReason(toolsetId: string): Promise<string | null> {
    await this.openToolsetsPopover();
    const toolsetRow = this.page.locator(this.selectors.toolsetRow(toolsetId));
    const isAvailable = (await toolsetRow.getAttribute('data-available')) === 'true';
    if (isAvailable) {
      await this.closeToolsetsPopover();
      return null;
    }
    await toolsetRow.hover();
    await this.page.waitForTimeout(300);
    const tooltip = this.page.locator('[role="tooltip"]');
    const isVisible = await tooltip.isVisible();
    if (!isVisible) {
      await this.closeToolsetsPopover();
      return null;
    }
    const reason = await tooltip.textContent();
    await this.closeToolsetsPopover();
    return reason;
  }

  async refreshToolsets(): Promise<void> {
    await this.openToolsetsPopover();
    await this.closeToolsetsPopover();
  }
}
