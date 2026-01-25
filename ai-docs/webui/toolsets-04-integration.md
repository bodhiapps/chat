# Toolsets Phase 04: Integration

## Objective
Wire toolsets into the chat flow - context, hooks, UI components, settings, and persistence.

---

## Task 1: ChatContext Integration

**File:** `src/context/ChatContext.tsx`

**Add to context:**
- Initialize `useToolsets()` hook
- Initialize `useToolsetSelection(toolsets, conversationEnabledTools)`
- Add state: `conversationEnabledTools: Record<string, string[]> | undefined`

**Expose via context:**
- `toolsets`
- `isLoadingToolsets`
- `enabledTools`
- `toggleTool`
- `toggleToolset`
- `getToolsetCheckboxState`

**Add effect - fetch toolsets on login:**
- Detect auth transition (was not authenticated, now authenticated)
- Call `toolsetsHook.refetch()`

**Add effect - save enabledTools to conversation:**
- When `enabledTools` changes and conversation exists
- Call `persistence.updateConversationEnabledTools(conversationId, enabledTools)`

**Modify loadConversation:**
- Set `conversationEnabledTools` from loaded conversation record

**Modify startNewConversation:**
- Reset `conversationEnabledTools` to undefined (use localStorage default)

---

## Task 2: useChat Tool Execution

**File:** `src/hooks/useChat.ts`

**Modify sendMessage signature:**
```typescript
sendMessage(
  prompt: string,
  tools?: ToolDefinition[],
  toolsets?: ToolsetResponse[]
)
```

**Add tool execution loop:**

1. Pass `tools` array in chat.completions.create request

2. During streaming, aggregate tool_calls from deltas:
   - Track by index: `Map<number, Partial<ToolCall>>`
   - Accumulate id, type, function.name from first delta
   - Concatenate function.arguments across deltas

3. After stream complete, check if assistant responded with tool_calls:
   - If `finish_reason !== 'stop'` and `toolCalls.length > 0`

4. Execute tools in parallel:
   - Parse tool name: `toolset__{toolset_name}__{method}`
   - Find toolset ID by name
   - Call `POST /bodhi/v1/toolsets/{id}/execute/{method}`
   - Apply timeout from settings (toolTimeout)
   - Send errors as tool results (let LLM handle)

5. Create tool result messages:
   - `role: 'tool'`
   - `tool_call_id: toolCall.id`
   - `content: JSON.stringify(result)` or error message

6. Loop: send tool results back to LLM
   - Continue until `finish_reason === 'stop'` or max iterations reached
   - Use `maxToolIterations` from settings
   - Add system warning if max iterations exceeded

**Helper functions:**
- `parseToolName(name)` → `{ toolsetName, method }`
- `findToolsetId(toolsetName, toolsets)` → toolset.id
- `executeToolWithTimeout(toolsetId, method, args, timeout)` → result

---

## Task 3: UI Component Integration

**File:** `src/components/chat/InputArea.tsx`

**Add ToolsetsPopover:**
- Import ToolsetsPopover component
- Get toolsets state from useChatContext
- Render before model selector
- Pass all required props
- Disable during streaming

**File:** `src/components/chat/MessageBubble.tsx`

**Add tool call display:**
- Accept new prop: `toolResults: ChatMessage[]` (role='tool' messages)
- For assistant messages with `extra.tool_calls`:
  - Render ToolCallMessage for each tool call
  - Match result by `tool_call_id`
  - Determine `isExecuting`: streaming && last message && no result yet
- Parse result JSON to extract `result` or `error` field

**File:** `src/components/chat/MessageList.tsx`

**Filter and pass tool results:**
- Filter out `role: 'tool'` messages from display list
- Add helper: `getToolResults(assistantIndex)` - collect tool messages following an assistant message
- Pass `toolResults` prop to MessageBubble

---

## Task 4: OAuth Scope

**File:** `src/components/Header.tsx`

**Modify login call:**
- Import `EXA_TOOLSET_SCOPE_UUID` from env
- Pass `toolsetScopeIds: [EXA_TOOLSET_SCOPE_UUID]` in login options

---

## Task 5: Settings UI

**File:** `src/components/settings/SamplingTab.tsx`

**Add settings controls:**

**Max Tool Iterations:**
- Label: "Max Tool Iterations"
- Input type: number
- Range: 1-20
- Default: 5
- data-testid: `settings-max-tool-iterations`

**Tool Timeout:**
- Label: "Tool Timeout (seconds)"
- Input type: number or slider
- Range: 5-120 seconds (display as seconds, store as ms)
- Default: 30 seconds
- data-testid: `settings-tool-timeout`

---

## Task 6: Persistence

**File:** `src/hooks/usePersistence.ts`

**Modify message save/load:**
- Include `tool_call_id` field when saving messages
- Include `tool_call_id` field when loading messages

**Add function:**
```typescript
updateConversationEnabledTools(
  conversationId: string,
  enabledTools: Record<string, string[]>
): Promise<void>
```

---

## Verification

```bash
npm run check        # TypeScript + lint pass
npm run build        # Succeeds
npm run e2e          # Existing tests still pass

# Manual test:
# 1. Login
# 2. Open toolsets popover
# 3. Enable a tool
# 4. Send message that should trigger tool use
# 5. Verify tool call appears with execution state
# 6. Verify response includes tool result
```

---

## Notes
- Tool execution is parallel - all tool calls in a response execute concurrently
- Errors are sent as tool results, not thrown - let LLM decide how to handle
- Per-conversation tool selection is saved separately from global localStorage
