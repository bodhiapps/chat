# Toolsets Phase 05: E2E Tests

## Objective
Add comprehensive E2E tests for toolsets feature following project conventions.

---

## Task 1: ChatPage Selectors

**File:** `e2e/pages/ChatPage.ts`

**Add selectors to ChatPage.selectors:**
```typescript
// Toolsets
toolsetsPopoverTrigger: '[data-testid="toolsets-popover-trigger"]'
toolsetsPopoverContent: '[data-testid="toolsets-popover-content"]'
toolsetsBadge: '[data-testid="toolsets-badge"]'
toolsetRow: (id: string) => `[data-testid="toolset-row-${id}"]`
toolsetCheckbox: (id: string) => `[data-testid="toolset-checkbox-${id}"]`
toolsetExpand: (id: string) => `[data-testid="toolset-expand-${id}"]`
toolCheckbox: (toolsetId: string, toolName: string) => `[data-testid="tool-checkbox-${toolsetId}-${toolName}"]`
toolCall: (id: string) => `[data-testid="tool-call-${id}"]`
toolCallToggle: (id: string) => `[data-testid="tool-call-toggle-${id}"]`

// Settings
maxToolIterationsInput: '[data-testid="settings-max-tool-iterations"]'
toolTimeoutInput: '[data-testid="settings-tool-timeout"]'
```

**Add helper methods (optional):**
- `openToolsetsPopover()`
- `closeToolsetsPopover()`
- `enableToolset(toolsetId: string)`
- `getEnabledToolCount(): Promise<number>`

---

## Task 2: E2E Test File

**New file:** `e2e/chat-tools.spec.ts`

**Test structure:**
```typescript
test.describe('Chat Tools', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeEach(async ({ page }) => {
    // Navigate to app
    // Handle setup modal if needed
    // Login
  })

  // Tests go here
})
```

**Required tests:**

### Test: toolsets popover opens and shows available toolsets
- Click toolsets popover trigger
- Verify popover content is visible
- Verify "Available Tools" heading present
- Verify at least one toolset row exists

### Test: tool selection badge updates when tools are enabled
- Open popover
- Note initial badge value (should be "0")
- Enable a toolset checkbox
- Verify badge shows count > 0

### Test: toolset expands to show individual tools
- Open popover
- Click expand button on a toolset
- Verify individual tool checkboxes become visible
- Verify tool descriptions are shown

### Test: tool selection persists across popover close/open
- Open popover
- Enable a tool
- Close popover (Escape key)
- Reopen popover
- Verify tool is still enabled (checkbox checked)

### Test: max tool iterations setting in settings dialog
- Open settings dialog
- Navigate to Sampling tab
- Verify max tool iterations input exists
- Verify default value is 5
- Change value to 10
- Close and reopen settings
- Verify value persisted as 10

### Test: agentic chat with Exa web search tool
- Open popover
- Enable Exa toolset
- Send message: "Search for latest news about TypeScript 5.0"
- Wait for tool call element to appear
- Verify tool call shows "executing" state (has spinner via data-testid)
- Wait for assistant response (may take up to 60s - LLM exception for timeout)
- Verify response mentions search results

### Test: tool call displays with status indicators
- After agentic chat test (serial mode)
- Find tool call element
- Verify toggle button exists
- Click toggle to expand
- Verify Input section visible
- Verify Output section visible

### Test: conversation reload preserves tool messages
- After agentic chat test (serial mode)
- Note current conversation state
- Reload page
- Login again
- Verify tool call elements still present
- Verify assistant response preserved

---

## Task 3: Convention Compliance

**Follow CLAUDE.md conventions:**

1. **Use data-testid selectors** - NO CSS class selectors like `.animate-spin`
2. **No if-else in tests** - tests must be deterministic
3. **No try-catch** - let errors fail the test
4. **No inline timeouts except for LLM operations** - the 60s timeout for agentic chat is acceptable

**Example of what NOT to do:**
```typescript
// BAD - if-else
const spinner = page.locator('.animate-spin')
if (await spinner.isVisible()) {
  await expect(spinner).toBeVisible()
}

// GOOD - deterministic assertion
await expect(page.getByTestId('tool-call-status-123')).toBeVisible()
```

---

## Verification

```bash
npm run e2e          # All tests pass

# Specifically run tools tests:
npx playwright test e2e/chat-tools.spec.ts
```

---

## Notes
- Tests require real `INTEG_EXA_API_KEY` in `e2e/.env.test.local`
- Tests run in serial mode due to auth state dependencies
- 60s timeout for LLM operations is acceptable per CLAUDE.md (inherently slow operations)
- Use `data-testid` for all element selection
