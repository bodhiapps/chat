# Toolsets Phase 02: UI Components

## Objective
Create UI components for toolsets selection and tool call display.

---

## Task 1: shadcn Components

**Install via CLI:**
```bash
npx shadcn@latest add checkbox
npx shadcn@latest add collapsible
npx shadcn@latest add popover
```

**Creates files:**
- `src/components/ui/checkbox.tsx`
- `src/components/ui/collapsible.tsx`
- `src/components/ui/popover.tsx`

---

## Task 2: ToolsetsPopover Component

**New file:** `src/components/chat/ToolsetsPopover.tsx`

**Props interface:**
- `toolsets: ToolsetResponse[]` - available toolsets from API
- `isLoading: boolean`
- `enabledTools: Record<string, string[]>` - toolsetId -> enabled tool names
- `toggleTool: (toolsetId: string, toolName: string) => void`
- `toggleToolset: (toolsetId: string) => void`
- `getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate'`
- `disabled?: boolean` - disable during streaming

**UI Structure:**
- Trigger: Wrench icon button with badge showing total enabled count
- Popover content:
  - Header: "Available Tools"
  - List of toolsets, each with:
    - Tri-state checkbox (checked/unchecked/indeterminate)
    - Toolset name + badge "(enabled/total)"
    - Expand/collapse chevron
  - When expanded: individual tool checkboxes with descriptions

**data-testid attributes:**
- `toolsets-popover-trigger`
- `toolsets-popover-content`
- `toolsets-badge`
- `toolset-row-{id}`
- `toolset-checkbox-{id}`
- `toolset-expand-{id}`
- `tool-checkbox-{toolsetId}-{toolName}`

**Behavior:**
- Always visible (even when not authenticated)
- Disabled when: streaming, not authenticated, or no toolsets available
- Badge shows "0" when no tools enabled

---

## Task 3: ToolCallMessage Component

**New file:** `src/components/chat/ToolCallMessage.tsx`

**Props interface:**
- `toolCall: ToolCall` - the tool call object
- `result?: string` - successful result (JSON string)
- `error?: string` - error message if failed
- `isExecuting?: boolean` - currently executing

**UI Structure:**
- Collapsible container with:
  - Header row:
    - Status icon: Loader2 (blue, spinning) | CheckCircle2 (green) | XCircle (red)
    - Tool display: "{toolsetName}: {method}" (parsed from tool name)
    - Chevron toggle
  - Collapsible content:
    - "Input:" section with parsed JSON arguments
    - "Output:" section with result or error

**States:**
- Executing: spinner icon, auto-expanded
- Completed: green check, collapsed by default
- Error: red X, collapsed by default

**data-testid attributes:**
- `tool-call-{id}`
- `tool-call-toggle-{id}`
- `tool-call-status-{id}`
- `tool-call-input-{id}`
- `tool-call-output-{id}`

**Helper function:**
- `parseToolName(name: string)` - extracts toolsetName and method from `toolset__{name}__{method}` format

---

## Verification

```bash
npm run check        # TypeScript + lint pass
npm run build        # Succeeds
npm run e2e          # Existing tests still pass
```

---

## Notes
- Components are presentational - receive all data via props
- Hooks for data fetching/state come in next phase
- Tool name format: `toolset__{toolset_name}__{method}`
