# Toolsets Implementation Fixes Plan

## Issues Found

### Phase global-setup: Global Setup Login Failure (CRITICAL)

**Root Cause**: The `configureToolsets()` function in `e2e/global-setup.ts` navigates to the bodhi server URL and uses `LoginPage` which looks for `[data-testid="btn-auth-login"]`. This selector exists in the **chat app**, not the **bodhi server's embedded UI**.

**Evidence**: SDK-Test-App's LoginPage uses a different selector `[data-testid="auth-card-action-0"]` and navigates to `${serverUrl}/ui/chat/` path.

**Fix**: Inline the bodhi server login flow directly in `configureToolsets()`:

```typescript
// Replace lines 20-29 with:
await page.goto(`${bodhiServerUrl}/ui/chat/`);
await page.click('[data-testid="auth-card-action-0"]');
await page.waitForSelector('#username');
await page.fill('#username', process.env.INTEG_TEST_USERNAME!);
await page.fill('#password', process.env.INTEG_TEST_PASSWORD!);
await page.click('#kc-login');
await page.waitForURL(`${bodhiServerUrl}/ui/chat/`);
```

The LoginPage class is for the chat app; global-setup needs bodhi server UI login.

**Files**:
- `e2e/global-setup.ts` - lines 14-45 (configureToolsets function)

---

### Phase tool-loop: Duplicated Message in Tool Loop (BUG)

**Root Cause**: Line 354 in `useChat.ts` incorrectly duplicates the last assistant message:
```typescript
currentMessages = [...currentMessages, currentMessages[currentMessages.length - 1]];  // WRONG
```

This creates: `[user, assistant, assistant(duplicate), ...toolResults]` instead of `[user, assistant, ...toolResults]`

**Fix**: Remove line 354 entirely. Correct flow after tool execution:
```typescript
setMessages(prev => [...prev, ...toolResultMessages]);
// Line 354 REMOVED - was duplicating assistant message
const lastAssistantMsg = currentMessages[currentMessages.length - 1];
lastAssistantMsg.extra = { ... };
currentMessages = [...currentMessages, ...toolResultMessages];
```

**File**: `src/hooks/useChat.ts` - line 354

---

### Phase retry-tools: Retry/Regenerate Missing Tools (BUG)

**Root Cause**: `retryMessage` and `regenerateLastMessage` call `sendMessage(content)` without tools/toolsets.

In ChatContext, `handleSendMessage` properly passes tools:
```typescript
const tools = toolSelection.getEnabledToolDefinitions();
await chat.sendMessage(prompt, tools, toolsetsHook.toolsets);
```

But `retryMessage` and `regenerateLastMessage` are passed through directly via `...chat` spread.

**Fix - Two Parts**:

1. **useChat.ts**: Add tools/toolsets params to retry functions:
```typescript
const retryMessage = useCallback(
  async (messageIndex: number, tools?: ToolDefinition[], toolsets?: ToolsetResponse[]) => {
    // ...
    await sendMessage(messages[userMessageIndex].content, tools, toolsets);
  },
  [messages, sendMessage]
);

const regenerateLastMessage = async (tools?: ToolDefinition[], toolsets?: ToolsetResponse[]) => {
  // ...
  await sendMessage(lastUserMessage.content, tools, toolsets);
};
```

2. **ChatContext.tsx**: Create wrapper functions (like handleSendMessage):
```typescript
const handleRetryMessage = useCallback(
  async (messageIndex: number) => {
    const tools = toolSelection.getEnabledToolDefinitions();
    await chat.retryMessage(messageIndex, tools, toolsetsHook.toolsets);
  },
  [chat, toolSelection, toolsetsHook.toolsets]
);

const handleRegenerateLastMessage = useCallback(
  async () => {
    const tools = toolSelection.getEnabledToolDefinitions();
    await chat.regenerateLastMessage(tools, toolsetsHook.toolsets);
  },
  [chat, toolSelection, toolsetsHook.toolsets]
);
```

Then in value object:
```typescript
retryMessage: handleRetryMessage,
regenerateLastMessage: handleRegenerateLastMessage,
```

**Files**:
- `src/hooks/useChat.ts` - lines 406-415, 426-436
- `src/context/ChatContext.tsx` - add wrapper functions and update value object

---

### Phase type-cleanup: Duplicate ToolsetResponse Type (MINOR)

**Issue**: `src/types/tools.ts` has deprecated `ToolsetResponse` type with comment to use SDK version, but `useChat.ts` still imports from `@/types/tools`.

**Fix**:
1. Remove deprecated type from `src/types/tools.ts`
2. Or update `useChat.ts` import to use `@bodhiapp/bodhi-js-react/api`

**Files**:
- `src/types/tools.ts` - lines 56-75
- `src/hooks/useChat.ts` - import statement

---

## Implementation Order

1. **Phase global-setup** - Fix global setup to unblock e2e tests
2. **Phase tool-loop** - Remove duplicate line (simple fix)
3. **Phase retry-tools** - Add tools support to retry functions
4. **Phase type-cleanup** - Clean up deprecated type

---

## Verification

1. Run `npm run check` - ensure no type errors
2. Run `npm test` - ensure unit tests pass
3. Run `npm run e2e` - verify global-setup passes
4. Manual test: retry message with tools enabled, verify tools are sent
