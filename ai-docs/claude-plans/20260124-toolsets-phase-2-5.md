# Toolsets Implementation Plan (Phases 02-05)

## Status: Implementation Complete, E2E Tests Need Restructuring

## Overview
Implement LLM tool/function calling support: toolsets selection UI, hooks for state management, chat integration with tool execution loop, and E2E tests.

## Implementation Progress

**Completed:**
- ✅ All implementation units (shadcn components, hooks, UI components, chat integration, persistence, settings, OAuth)
- ✅ Unit tests passing (26 tests)
- ✅ TypeScript check passing
- ✅ Build successful
- ✅ SetupModalHelper enhanced with `isSetupModalVisible()` and `completeSetup()` methods

**Remaining:**
- ⚠️ E2E tests need restructuring: Current structure uses separate tests in serial mode, should use single test with test.step() like other test files
- ⚠️ E2E test status: 9 passing, 1 failing (structure issue, not functionality)

**Issues Fixed:**
1. TypeScript import error: All type imports changed to `import type` syntax (required by verbatimModuleSyntax)
2. Vitest test syntax: Changed from `expect(actual, expected)` to `expect(actual).toEqual(expected)`
3. SetupModalHelper: Added missing methods for E2E test compatibility

## Key Decisions (from interview)
- **Input during tools**: Block input until tool loop completes
- **Multi-tool status**: Individual status per tool call (green/red icons)
- **Large output**: Max-height container with scrollbar
- **API failure**: Don't show toolsets if API fails (silent)
- **Conversation tools**: Empty selection when no saved tools (not localStorage default)
- **OAuth**: No special handling, assume fresh login
- **E2E failures**: Let tests fail naturally (no skip on error)
- **Tool name validation**: Strict - reject malformed, send error to LLM
- **Streaming tool calls**: Render progressively as deltas arrive
- **Tool persistence**: Load + associate by tool_call_id on reload
- **Badge count**: Only count tools from available toolsets
- **Settings apply**: Immediately to next message
- **Max iterations warning**: Toast notification
- **Tool descriptions**: Truncate ~100 chars with ellipsis
- **Timeout message**: Include duration (e.g., "timed out after 30s")
- **Parse fail display**: Show raw tool name

---

## Implementation Units

### ✅ Unit shadcn-components: Install shadcn Components + MSW
**Files:**
- `src/components/ui/checkbox.tsx` (create)
- `src/components/ui/collapsible.tsx` (create)
- `src/components/ui/popover.tsx` (create)

**Tasks:**
```bash
npx shadcn@latest add checkbox
npx shadcn@latest add collapsible
npx shadcn@latest add popover
npm install -D msw
```

**Verification:**
```bash
npm run check
npm run build
```

---

### ✅ Unit toolsets-hook: useToolsets Hook
**File:** `src/hooks/useToolsets.ts` (created)

**Interface:**
```typescript
{
  toolsets: ToolsetResponse[]
  isLoading: boolean
  error: Error | null
  refetch: () => void
}
```

**Behavior:**
- Fetch from `GET /bodhi/v1/toolsets` when `refetch()` called
- Clear toolsets on logout
- If API fails, set toolsets to empty array (don't show error)
- No auto-fetch on mount

---

### ✅ Unit selection-hook: useToolsetSelection Hook
**File:** `src/hooks/useToolsetSelection.ts` (created)

**Interface:**
```typescript
{
  enabledTools: Record<string, string[]>  // toolsetId -> tool names
  toggleTool: (toolsetId: string, toolName: string) => void
  toggleToolset: (toolsetId: string) => void
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate'
  getEnabledToolDefinitions: () => ToolDefinition[]
}
```

**Behavior:**
- State from `conversationEnabledTools` param OR empty `{}`
- No localStorage persistence (conversation-specific only)
- `toggleToolset`: all on → all off, else → all on
- `getEnabledToolDefinitions`: transform to OpenAI format, tool name: `toolset__{name}__{method}`

**Unit test:** Test `getToolsetCheckboxState` and `parseToolName` helper (critical logic)

---

### ✅ Unit hook-tests: Unit Tests for Hooks (Vitest + MSW)
**File:** `src/hooks/useToolsetSelection.test.ts` (created)

**Tests:** (all passing)
- `getToolsetCheckboxState` returns correct state for all/some/none enabled
- `parseToolName` parses `toolset__{name}__{method}` format correctly
- `parseToolName` returns raw name when format invalid

**Note:** MSW not needed - tests use React Testing Library without API mocking

---

### ✅ Unit toolsets-popover: ToolsetsPopover Component
**File:** `src/components/chat/ToolsetsPopover.tsx` (created)

**Props:**
```typescript
interface ToolsetsPopoverProps {
  toolsets: ToolsetResponse[]
  isLoading: boolean
  enabledTools: Record<string, string[]>
  toggleTool: (toolsetId: string, toolName: string) => void
  toggleToolset: (toolsetId: string) => void
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate'
  disabled?: boolean
}
```

**UI:**
- Trigger: Wrench icon with badge showing enabled count (only from available toolsets)
- Popover: "Available Tools" header
- Each toolset row: tri-state checkbox, name, badge "(enabled/total)", expand chevron
- Expanded: individual tool checkboxes with descriptions (truncated ~100 chars)

**data-testid:**
- `toolsets-popover-trigger`, `toolsets-popover-content`, `toolsets-badge`
- `toolset-row-{id}`, `toolset-checkbox-{id}`, `toolset-expand-{id}`
- `tool-checkbox-{toolsetId}-{toolName}`

**data-teststate:** (on popover content)
- `ready` - toolsets loaded, not loading
- `loading` - fetching toolsets

---

### ✅ Unit tool-call-message: ToolCallMessage Component
**File:** `src/components/chat/ToolCallMessage.tsx` (created)

**Props:**
```typescript
interface ToolCallMessageProps {
  toolCall: ToolCall
  result?: string   // JSON string
  error?: string
  isExecuting?: boolean
}
```

**UI:**
- Collapsible with header: status icon + "toolsetName: method" + chevron
- Status icons: Loader2 (blue spinning) | CheckCircle2 (green) | XCircle (red)
- Content: "Input:" section, "Output:" section
- Output container: max-h-[200px] with overflow-y-auto

**data-testid:**
- `tool-call-{id}`, `tool-call-toggle-{id}`, `tool-call-status-{id}`
- `tool-call-input-{id}`, `tool-call-output-{id}`

**data-teststate:** (on tool-call container)
- `executing` - tool call in progress
- `completed` - tool call succeeded
- `error` - tool call failed

**Helper:** `parseToolName(name)` → `{ toolsetName, method }` or `{ toolsetName: name, method: '' }` if invalid

---

### ✅ Unit chat-types: Extend ChatMessage Type
**File:** `src/hooks/useChat.ts` (modified)

**Modify ChatMessage:**
```typescript
export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'tool';  // Add 'tool'
  content: string;
  tool_call_id?: string;  // Add for role='tool'
  extra?: {
    reasoning_content?: string;
    tool_calls?: ToolCall[];  // Add
    tool_execution_state?: Record<string, 'executing' | 'completed' | 'error'>;  // Add
  };
  error?: { message: string; retryable: boolean };
}
```

---

### ✅ Unit send-with-tools: Tool Execution in useChat
**File:** `src/hooks/useChat.ts` (modified)

**Modify sendMessage signature:**
```typescript
sendMessage(prompt: string, tools?: ToolDefinition[], toolsets?: ToolsetResponse[])
```

**Streaming aggregation:**
- Track tool_calls by index: `Map<number, Partial<ToolCall>>`
- Accumulate id, type, function.name from first delta
- Concatenate function.arguments across deltas
- Update message extra.tool_calls progressively

**Tool execution loop (after stream complete):**
1. Check `finish_reason !== 'stop'` and `toolCalls.length > 0`
2. Validate tool name format (strict): `toolset__{name}__{method}`
3. Parse, find toolset by name, execute in parallel
4. `POST /bodhi/v1/toolsets/{id}/execute/{method}` with timeout
5. Create tool result messages (role='tool', tool_call_id, content=JSON result or error)
6. Loop until `finish_reason === 'stop'` or max iterations
7. Show toast if max iterations reached

**Error handling:**
- Timeout: `"Tool execution timed out after {N} seconds"`
- Malformed name: `"Invalid tool name format: {name}"`
- Execution error: pass through to LLM

---

### ✅ Unit context-integration: ChatContext Integration
**File:** `src/context/ChatContext.tsx` (modified)

**Add:**
- Import and use `useToolsets()` hook
- Import and use `useToolsetSelection(toolsets, conversationEnabledTools)`
- State: `conversationEnabledTools: Record<string, string[]> | undefined`

**Expose via context:**
- `toolsets`, `isLoadingToolsets`, `enabledTools`
- `toggleTool`, `toggleToolset`, `getToolsetCheckboxState`
- `getEnabledToolDefinitions`

**Effects:**
- Fetch toolsets on auth transition (was false, now true)
- Save enabledTools to conversation when changed
- Load conversation: set `conversationEnabledTools` from record
- Start new conversation: reset to undefined (→ empty)

---

### ✅ Unit input-integration: InputArea with ToolsetsPopover
**File:** `src/components/chat/InputArea.tsx` (modified)

**Changes:**
- Import ToolsetsPopover
- Get toolsets state from useChatContext
- Render before model selector in bottom row
- Disable when: `isStreaming || !isAuthenticated || !isReady`

---

### ✅ Unit message-integration: MessageBubble with Tool Calls
**File:** `src/components/chat/MessageBubble.tsx` (modified)

**Add prop:** `toolResults?: ChatMessage[]` (role='tool' messages)

**For assistant messages with `extra.tool_calls`:**
- Render ToolCallMessage for each tool call
- Match result by `tool_call_id`
- `isExecuting`: streaming && last message && no result yet

**File:** `src/components/chat/MessageList.tsx` (modified)

**Changes:**
- Filter out `role: 'tool'` from display list
- Helper: `getToolResults(assistantIndex)` → collect following tool messages
- Pass `toolResults` prop to MessageBubble

---

### ✅ Unit persistence: Persistence for Tool Messages
**File:** `src/hooks/usePersistence.ts` (modified)

**Modify:**
- `saveMessage`: include `tool_call_id` field
- `loadMessages`: include role='tool' messages, return all
- Add: `updateConversationEnabledTools(convId, enabledTools)`

---

### ✅ Unit settings-ui: Settings UI for Tool Settings
**File:** `src/components/settings/SamplingTab.tsx` (modified)

**Add controls:**
- **Max Tool Iterations:** Number input, range 1-20, default 5
  - `data-testid="settings-max-tool-iterations"`
- **Tool Timeout:** Slider, range 5-120s (display seconds, store ms), default 30
  - `data-testid="settings-tool-timeout"`

---

### ✅ Unit oauth-scope: OAuth Scope for Toolsets
**File:** `src/components/Header.tsx` (modified)

**Changes:**
- Import `EXA_TOOLSET_SCOPE_UUID` from `@/env`
- Pass in login options: `toolsetScopeIds: [EXA_TOOLSET_SCOPE_UUID]`

---

### ✅ Unit e2e-selectors: E2E Page Object Selectors
**File:** `e2e/pages/ChatPage.ts` (modified)
**File:** `e2e/pages/SetupModalHelper.ts` (enhanced with `isSetupModalVisible()` and `completeSetup()`)

**Add to selectors:**
```typescript
// Toolsets
toolsetsPopoverTrigger: '[data-testid="toolsets-popover-trigger"]',
toolsetsPopoverContent: '[data-testid="toolsets-popover-content"]',
toolsetsBadge: '[data-testid="toolsets-badge"]',
toolsetRow: (id: string) => `[data-testid="toolset-row-${id}"]`,
toolsetCheckbox: (id: string) => `[data-testid="toolset-checkbox-${id}"]`,
toolsetExpand: (id: string) => `[data-testid="toolset-expand-${id}"]`,
toolCheckbox: (toolsetId: string, toolName: string) => `[data-testid="tool-checkbox-${toolsetId}-${toolName}"]`,
toolCall: (id: string) => `[data-testid="tool-call-${id}"]`,
toolCallToggle: (id: string) => `[data-testid="tool-call-toggle-${id}"]`,
toolCallStatus: (id: string) => `[data-testid="tool-call-status-${id}"]`,

// Settings
maxToolIterationsInput: '[data-testid="settings-max-tool-iterations"]',
toolTimeoutInput: '[data-testid="settings-tool-timeout"]',
```

**State attributes for components:**
- `ToolsetsPopover`: `data-teststate="ready|loading"` (wait for ready)
- `ToolCallMessage`: `data-teststate="executing|completed|error"` (wait for completed/error)
- `InputArea`: existing `data-teststate="disabled|ready"`

**Add helper methods:**
- `openToolsetsPopover()` - click trigger, wait for content visible
- `closeToolsetsPopover()` - press Escape, wait for content hidden
- `enableToolset(toolsetId: string)` - open, click checkbox, wait for badge update
- `getEnabledToolCount(): Promise<number>` - read badge text
- `waitForToolsetsReady()` - wait for `data-teststate="ready"`
- `waitForToolCallComplete(id: string)` - wait for `data-teststate="completed|error"`

**E2E Test Rules:**
- NO if-else or try-catch - tests must be deterministic
- NO intermediate state assertions (loading) - wait for stable state then assert
- Use `data-testid` for element selection
- Use `data-teststate` for state waiting
- Wait for final states: ready, idle, completed, error

---

### ⚠️ Unit e2e-tests: E2E Test File
**File:** `e2e/chat-tools.spec.ts` (created)

**Status:** Needs restructuring - tests written but use wrong pattern

**Issue:** Current structure uses multiple separate test() blocks with serial mode. Should use single test() with test.step() blocks like other E2E files (keyboard-shortcuts.spec.ts, settings.spec.ts, chat-flow.spec.ts)

**Current Structure (incorrect):**
```typescript
test.describe('Chat Tools', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ page }) => { /* setup */ });
  test('popover opens', async () => { /* ... */ });
  test('badge updates', async () => { /* ... */ });  // ❌ Fails on login - already authenticated from previous test
  // ...
});
```

**Correct Structure (needed):**
```typescript
test.describe('Chat Tools', () => {
  test('complete flow: setup → toolset selection → agentic chat → reload', async ({ page }) => {
    await test.step('Setup and login', async () => { /* ... */ });
    await test.step('Toolsets popover opens', async () => { /* ... */ });
    await test.step('Badge updates when tools enabled', async () => { /* ... */ });
    // ...
  });
});
```

**Tests by commit phase:**

**Commit 2 (UI components):**
1. **toolsets popover opens and shows available toolsets**
   - Click trigger, verify content visible
   - Verify "Available Tools" heading
   - Verify at least one toolset row

2. **tool selection badge updates when tools are enabled**
   - Open popover, note initial badge "0"
   - Enable toolset, verify badge > 0

3. **toolset expands to show individual tools**
   - Open popover, click expand
   - Verify tool checkboxes visible
   - Verify tool descriptions shown

4. **tool selection persists across popover close/open**
   - Enable tool, close (Escape), reopen
   - Verify still enabled

**Commit 3 (Chat integration):**
5. **agentic chat with Exa web search**
   - Enable Exa toolset
   - Send: "Find the single topmost news on Artificial Intelligence from San Francisco"
   - Wait for tool call element (may take 60s)
   - Verify response contains "intelligence" or "francisco" (case insensitive)

6. **tool call displays with status indicators**
   - After agentic test, find tool call
   - Click toggle, verify Input/Output sections

7. **conversation reload preserves tool messages**
   - Reload page, login
   - Verify tool calls still present

**Commit 4 (Settings + OAuth):**
8. **max tool iterations setting in settings dialog**
   - Open settings, Sampling tab
   - Verify input exists, default 5
   - Change to 10, close/reopen, verify persisted

---

## Commit Strategy

Commit when feature reaches working state (logical units):

1. ✅ **shadcn + hooks + unit tests** (COMPLETED)
   - shadcn-components + toolsets-hook + selection-hook + hook-tests
   - Tests: Unit tests for hooks
   - Verify: `npm run check && npm test` ✅ PASSING

2. ✅ **UI components + basic E2E** (COMPLETED - implementation done, E2E needs restructuring)
   - toolsets-popover + tool-call-message + e2e-selectors
   - E2E: popover opens, badge updates, expand/collapse, selection persists
   - Verify: `npm run check && npm test` ✅ PASSING, `npm run e2e` ⚠️ needs test restructuring

3. ✅ **Chat integration** (COMPLETED)
   - chat-types + send-with-tools + context-integration + input-integration + message-integration + persistence
   - Verify: `npm run check && npm test` ✅ PASSING

4. ✅ **Settings + OAuth** (COMPLETED)
   - settings-ui + oauth-scope
   - Verify: `npm run check && npm test` ✅ PASSING

**Remaining Work:**
- Restructure `e2e/chat-tools.spec.ts` to use single test with test.step() blocks (following pattern from keyboard-shortcuts.spec.ts, settings.spec.ts, chat-flow.spec.ts)

---

## Files Summary

**Created (✅ all completed):**
- ✅ `src/components/ui/checkbox.tsx`
- ✅ `src/components/ui/collapsible.tsx`
- ✅ `src/components/ui/popover.tsx`
- ✅ `src/hooks/useToolsets.ts`
- ✅ `src/hooks/useToolsetSelection.ts`
- ✅ `src/hooks/useToolsetSelection.test.ts`
- ✅ `src/components/chat/ToolsetsPopover.tsx`
- ✅ `src/components/chat/ToolCallMessage.tsx`
- ⚠️ `e2e/chat-tools.spec.ts` (created, needs restructuring)

**Modified (✅ all completed):**
- ✅ `src/hooks/useChat.ts` (extended ChatMessage, added tool execution loop)
- ✅ `src/context/ChatContext.tsx` (integrated toolsets hooks)
- ✅ `src/components/chat/InputArea.tsx` (added ToolsetsPopover)
- ✅ `src/components/chat/MessageBubble.tsx` (added tool call rendering)
- ✅ `src/components/chat/MessageList.tsx` (filter tool messages, pass results)
- ✅ `src/hooks/usePersistence.ts` (added tool_call_id support)
- ✅ `src/components/settings/SamplingTab.tsx` (added tool settings)
- ✅ `src/components/Header.tsx` (added OAuth scope)
- ✅ `e2e/pages/ChatPage.ts` (added toolsets selectors and helpers)
- ✅ `e2e/pages/SetupModalHelper.ts` (added isSetupModalVisible() and completeSetup())

---

## Verification

**Current Status:**
```bash
npm run check        # ✅ PASSING - TypeScript + lint
npm run build        # ✅ PASSING - Build succeeds
npm test             # ✅ PASSING - 26 unit tests pass
npm run e2e          # ⚠️ 9/10 PASSING - 1 test needs restructuring (chat-tools.spec.ts)
```

**Next Session Todo:**
- Restructure `e2e/chat-tools.spec.ts` to use single test with test.step() blocks
- Follow pattern from `e2e/keyboard-shortcuts.spec.ts` or `e2e/settings.spec.ts`
- Remove `test.beforeEach()` and separate `test()` blocks
- Combine all tests into one test with multiple steps

**Manual test (after E2E fix):**
1. Login
2. Open toolsets popover, enable Exa
3. Send "Find the single topmost news on Artificial Intelligence from San Francisco"
4. Verify tool call appears with executing state
5. Verify response mentions results
6. Reload, verify tool calls preserved
