# Toolsets Phase 01: Foundation Implementation Plan

**Status:** ✅ COMPLETED (2026-01-24)

## Objective
Set up dependencies, environment configuration, database schema, and type definitions for toolsets feature.

## Scope Boundary
This plan covers ONLY Phase 01. Do NOT implement:
- UI components (Phase 02)
- Hooks (Phase 03)
- Integration/execution logic (Phase 04)
- E2E tests (Phase 05)

## Key Decisions
- **Migration v5**: Breaking migration (clears all data) - acceptable
- **Build validation**: All builds (dev, CI, production) require `VITE_BODHI_EXA_TOOLSET_SCOPE_UUID`
- **Types**: Define tool types ourselves (not available in bodhi-js-react)

---

## Phase tasks

### Task deps: Dependencies ✅
**File:** `package.json`

Changes:
- Update `@bodhiapp/bodhi-js-react` to latest version (run `npm update @bodhiapp/bodhi-js-react`)
- Add `@radix-ui/react-checkbox`
- Add `@radix-ui/react-collapsible`
- Add `@radix-ui/react-popover`

### Task env: Environment Variables ✅

**File:** `.env.example` (append to existing)
```
# Toolsets OAuth scope
VITE_BODHI_EXA_TOOLSET_SCOPE_UUID=<uuid-for-exa-toolset-oauth-scope>
```

**File:** `e2e/.env.test.example` (append to existing)
```
# Exa web search API key for toolsets E2E tests
INTEG_EXA_API_KEY=<api-key-for-exa-web-search>
```

**File:** `src/env.ts` (create new file)
```typescript
export const EXA_TOOLSET_SCOPE_UUID = import.meta.env.VITE_BODHI_EXA_TOOLSET_SCOPE_UUID as string;
```

### Task build-validate: Build Validation Plugin ✅

**File:** `vite.config.ts`

Add custom Vite plugin:
```typescript
function validateEnvPlugin() {
  return {
    name: 'validate-env',
    buildStart() {
      if (!process.env.VITE_BODHI_EXA_TOOLSET_SCOPE_UUID) {
        throw new Error(
          'Missing required environment variable: VITE_BODHI_EXA_TOOLSET_SCOPE_UUID\n' +
          'Please add it to your .env.local file or set it in your environment.'
        );
      }
    },
  };
}
```

Add to plugins array: `plugins: [validateEnvPlugin(), react(), tailwindcss()]`

**Implementation note:** Used `loadEnv(mode, process.cwd(), '')` to properly read `.env.local` files during build. Plugin receives env object as parameter.

### Task types: Tool Types ✅

**File:** `src/types/tools.ts` (create)

Define:
```typescript
// Tool call from LLM response (matches OpenAI format)
export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
}

// For streaming aggregation by index
export interface ToolCallDelta {
  index: number;
  id?: string;
  type?: 'function';
  function?: {
    name?: string;
    arguments?: string;
  };
}

// Tool definition sent to LLM (OpenAI format)
export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: JSONSchema;
  };
}

// Simplified JSON Schema for tool parameters
export interface JSONSchema {
  type: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  description?: string;
  items?: JSONSchema;
  enum?: string[];
}

// For backend API call
export interface ToolExecutionRequest {
  toolset_id: string;
  method: string;
  arguments: Record<string, unknown>;
}

// From backend API response
export interface ToolExecutionResult {
  result?: unknown;
  error?: string;
}

// Toolset from API (GET /bodhi/v1/toolsets)
export interface ToolsetResponse {
  id: string;
  name: string;
  description: string;
  tools: Array<{
    name: string;
    description: string;
    parameters: JSONSchema;
  }>;
}

// Constants
export const DEFAULT_TOOL_TIMEOUT_MS = 30000;
```

**Implementation note:** Added `ToolsetResponse` type (not in original plan) for API integration with GET /bodhi/v1/toolsets endpoint.

### Task db-schema: Database Schema ✅

**File:** `src/db/schema.ts`

Add import at top:
```typescript
import type { ToolCall } from '@/types/tools';
```

Modify `Message` interface:
```typescript
export interface Message {
  id: string;
  convId: string;
  role: 'user' | 'assistant' | 'system' | 'tool'; // Added 'tool'
  content: string;
  tool_call_id?: string; // NEW: for role='tool' messages
  extra?: MessageExtra;
  // ... rest unchanged
}
```

Modify `MessageExtra` interface:
```typescript
export interface MessageExtra {
  reasoning_content?: string;
  tool_calls?: ToolCall[]; // Changed from unknown[]
  tool_execution_state?: Record<string, 'executing' | 'completed' | 'error'>; // NEW
  [key: string]: unknown;
}
```

Modify `Conversation` interface:
```typescript
export interface Conversation {
  // ... existing fields
  enabledTools?: Record<string, string[]>; // NEW: toolsetId -> tool names
}
```

**File:** `src/db/database.ts`

Add migration v5 (breaking - clears data):
```typescript
db.version(5)
  .stores({
    conversations: 'id, userId, lastModified, pinned, [userId+lastModified]',
    messages: 'id, convId, createdAt',
    userSettings: 'userId, lastModified',
  })
  .upgrade(async tx => {
    // Breaking migration: clear all data for tool support
    await tx.table('messages').clear();
    await tx.table('conversations').clear();
  });
```

**Implementation note:** Added `tool_execution_state` field to `MessageExtra` to track individual tool call execution status (executing/completed/error).

### Task settings: Settings Defaults ✅

**File:** `src/lib/settings-defaults.ts`

Add to `GenerationSettings` interface:
```typescript
maxToolIterations: number;
toolTimeout: number;
```

Add to `DEFAULT_SETTINGS.generation`:
```typescript
maxToolIterations: 5,
toolTimeout: 30000,
```

Add to `VALIDATION_RANGES`:
```typescript
maxToolIterations: { min: 1, max: 20, step: 1 },
toolTimeout: { min: 5000, max: 120000, step: 1000 },
```

**Implementation note:** Added validation ranges (not in original plan) for UI controls to enforce min/max/step values.

---

## Files to Modify
1. `package.json` - dependencies
2. `.env.example` - create with env var template
3. `e2e/.env.test.example` - add Exa API key
4. `src/env.ts` - create, export env var
5. `vite.config.ts` - add build validation plugin
6. `src/types/tools.ts` - create, all tool types
7. `src/db/schema.ts` - extend Message, MessageExtra, Conversation
8. `src/db/database.ts` - add migration v5
9. `src/lib/settings-defaults.ts` - add tool settings

---

## Verification Steps

```bash
# 1. Install dependencies
npm install
# ✅ PASSED

# 2. Check types and lint
npm run check
# ✅ PASSED - no errors

# 3. Build without env var - should fail
npm run build
# ✅ PASSED - fails with clear error about missing VITE_BODHI_EXA_TOOLSET_SCOPE_UUID

# 4. Create .env.local with test value
echo "VITE_BODHI_EXA_TOOLSET_SCOPE_UUID=test-uuid" > .env.local

# 5. Build with env var - should succeed
npm run build
# ✅ PASSED - build succeeds

# 6. Run unit tests
npm test
# ✅ PASSED - 10 passed (3 test files)

# 7. Run E2E tests (existing tests should pass)
npm run e2e
# ✅ PASSED - 9 passed, 2 skipped (no regressions)
```

**All verification steps passed successfully.**

---

## Implementation Summary

**Completed:** 2026-01-24

**Files Modified:**
1. `package.json` - Added dependencies
2. `.env.example` - Added VITE_BODHI_EXA_TOOLSET_SCOPE_UUID
3. `e2e/.env.test.example` - Added INTEG_EXA_API_KEY
4. `src/env.ts` - Exported EXA_TOOLSET_SCOPE_UUID
5. `vite.config.ts` - Added build validation plugin with loadEnv
6. `src/types/tools.ts` - Created all tool type definitions
7. `src/db/schema.ts` - Extended Message, MessageExtra, Conversation
8. `src/db/database.ts` - Added migration v5 (breaking)
9. `src/lib/settings-defaults.ts` - Added tool settings with validation ranges

**Key Differences from Original Plan:**
- Used `loadEnv()` function in vite.config.ts to properly read environment variables
- Added `ToolsetResponse` type for API integration
- Added `tool_execution_state` field to MessageExtra for tracking execution status
- Added validation ranges to VALIDATION_RANGES for UI controls

---

## Commit Strategy
Single atomic commit after all Phase 01 tasks complete:
```
feat(toolsets): Phase 01 foundation - types, schema, settings

- Add toolsets-related dependencies
- Add VITE_BODHI_EXA_TOOLSET_SCOPE_UUID env var with build validation
- Define tool types in src/types/tools.ts
- Extend database schema for tool messages and enabledTools
- Add migration v5 (breaking - clears existing data)
- Add maxToolIterations and toolTimeout settings
```
