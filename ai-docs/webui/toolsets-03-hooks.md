# Toolsets Phase 03: Hooks

## Objective
Create hooks for fetching toolsets from API and managing tool selection state.

---

## Task 1: useToolsets Hook

**New file:** `src/hooks/useToolsets.ts`

**Dependencies:**
- `useBodhi()` from bodhi-js-react for auth state and client

**Return interface:**
```typescript
{
  toolsets: ToolsetResponse[]
  isLoading: boolean
  error: Error | null
  refetch: () => void
}
```

**Behavior:**
- Fetch toolsets from `GET /bodhi/v1/toolsets` when authenticated
- Do NOT auto-fetch on mount - wait for explicit `refetch()` call
- Clear toolsets when user logs out (auth state changes to unauthenticated)
- Handle loading and error states

**ToolsetResponse type** (from API):
```typescript
{
  id: string
  name: string
  description: string
  tools: Array<{
    name: string
    description: string
    parameters: JSONSchema
  }>
}
```

---

## Task 2: useToolsetSelection Hook

**New file:** `src/hooks/useToolsetSelection.ts`

**Parameters:**
- `toolsets: ToolsetResponse[]` - available toolsets
- `conversationEnabledTools?: Record<string, string[]>` - per-conversation override

**Return interface:**
```typescript
{
  enabledTools: Record<string, string[]>
  toggleTool: (toolsetId: string, toolName: string) => void
  toggleToolset: (toolsetId: string) => void
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate'
  getEnabledToolDefinitions: () => ToolDefinition[]
}
```

**Behavior:**

**State initialization:**
- If `conversationEnabledTools` provided, use that
- Otherwise, load from localStorage (key: `bodhi-chat-enabled-tools`)
- If neither, start with empty `{}`

**toggleTool(toolsetId, toolName):**
- Add/remove toolName from enabledTools[toolsetId] array
- Save to localStorage

**toggleToolset(toolsetId):**
- If all tools enabled → disable all
- Otherwise → enable all
- Save to localStorage

**getToolsetCheckboxState(toolsetId):**
- All enabled → 'checked'
- None enabled → 'unchecked'
- Some enabled → 'indeterminate'

**getEnabledToolDefinitions():**
- Transform enabled tools to OpenAI format
- Tool name format: `toolset__{toolset.name}__{tool.name}`
- Return array of ToolDefinition objects

---

## Verification

```bash
npm run check        # TypeScript + lint pass
npm run build        # Succeeds
npm run e2e          # Existing tests still pass
```

---

## Notes
- useToolsets does NOT auto-fetch - ChatContext will call refetch() on login
- Persistence model: global localStorage + per-conversation override
- localStorage key: `bodhi-chat-enabled-tools`
