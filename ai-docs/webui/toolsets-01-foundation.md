# Toolsets Phase 01: Foundation

**Status:** ✅ COMPLETED (2026-01-24)

## Objective
Set up dependencies, environment configuration, database schema, and type definitions for toolsets feature.

## Context
Integrating LLM tool/function calling support. Users can select tools from available toolsets, LLM can invoke tools, frontend executes them against backend API.

---

## Task 1: Dependencies ✅

**File:** `package.json`

**Changes:**
- ✅ Updated `@bodhiapp/bodhi-js-react` to latest version
- ✅ Added `@radix-ui/react-checkbox` (v1.2.3)
- ✅ Added `@radix-ui/react-collapsible` (v1.2.4)
- ✅ Added `@radix-ui/react-popover` (v1.2.10)

**Implementation:** Ran `npm update @bodhiapp/bodhi-js-react` and `npm install` for new dependencies.

---

## Task 2: Environment Variables ✅

**File:** `.env.example`

✅ **Added:**
```
VITE_BODHI_EXA_TOOLSET_SCOPE_UUID=<uuid-for-exa-toolset-oauth-scope>
```

**File:** `e2e/.env.test.example`

✅ **Added:**
```
INTEG_EXA_API_KEY=<api-key-for-exa-web-search>
```

**File:** `src/env.ts`

✅ **Added export:**
```typescript
const EXA_TOOLSET_SCOPE_UUID = import.meta.env.VITE_BODHI_EXA_TOOLSET_SCOPE_UUID as string;

export { AUTH_CLIENT_ID, AUTH_SERVER_URL, EXA_TOOLSET_SCOPE_UUID };
```

---

## Task 3: Build Validation ✅

**File:** `vite.config.ts`

✅ **Added plugin** that validates `VITE_BODHI_EXA_TOOLSET_SCOPE_UUID` is present at build time.

**Implementation:**
```typescript
import { defineConfig, loadEnv } from 'vite';

function validateEnvPlugin(env: Record<string, string>) {
  return {
    name: 'validate-env',
    buildStart() {
      if (!env.VITE_BODHI_EXA_TOOLSET_SCOPE_UUID) {
        throw new Error(
          'Missing required environment variable: VITE_BODHI_EXA_TOOLSET_SCOPE_UUID\n' +
            'Please add it to your .env.local file or set it in your environment.'
        );
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [validateEnvPlugin(env), react(), tailwindcss()],
    // ... rest of config
  };
});
```

**Note:** Validation runs for all builds (dev & production). Used `loadEnv()` to properly read `.env.local` during build.

---

## Task 4: Tool Types ✅

**New file:** `src/types/tools.ts`

✅ **Defined types:**
- `ToolCall` - id, type: 'function', function: { name, arguments }
- `ToolCallDelta` - for streaming aggregation with index
- `ToolDefinition` - OpenAI format: type, function { name, description, parameters }
- `JSONSchema` - simplified JSON Schema for parameters
- `ToolExecutionRequest` - toolset_id, method, arguments
- `ToolExecutionResult` - result or error
- `ToolsetResponse` - id, name, description, tools[] (from GET /bodhi/v1/toolsets)

✅ **Defined constants:**
- `DEFAULT_TOOL_TIMEOUT_MS = 30000`

**Implementation:** Created complete type definitions matching OpenAI function calling format.

---

## Task 5: Database Schema ✅

**File:** `src/db/schema.ts`

✅ **Modified Message interface:**
- Added `tool_call_id?: string` (for role='tool' messages)
- Changed `role: 'user' | 'assistant' | 'system' | 'tool'`

✅ **Modified MessageExtra interface:**
- Changed `tool_calls?: ToolCall[]` (was `unknown[]`)
- Added `tool_execution_state?: Record<string, 'executing' | 'completed' | 'error'>`

✅ **Modified Conversation interface:**
- Added `enabledTools?: Record<string, string[]>` (toolsetId -> enabled tool names)

**File:** `src/db/database.ts`

✅ **Added migration v5:**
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

**Note:** Added `tool_execution_state` to track individual tool call execution status (executing/completed/error).

---

## Task 6: Settings Defaults ✅

**File:** `src/lib/settings-defaults.ts`

✅ **Added to GenerationSettings interface:**
```typescript
export interface GenerationSettings {
  // ... existing fields
  maxToolIterations: number;
  toolTimeout: number;
}
```

✅ **Added to DEFAULT_SETTINGS.generation:**
```typescript
generation: {
  // ... existing defaults
  maxToolIterations: 5,
  toolTimeout: 30000,
}
```

✅ **Added to VALIDATION_RANGES:**
```typescript
export const VALIDATION_RANGES = {
  // ... existing ranges
  maxToolIterations: { min: 1, max: 20, step: 1 },
  toolTimeout: { min: 5000, max: 120000, step: 1000 },
} as const;
```

**Implementation:** Added both settings with defaults and validation ranges for UI controls.

---

## Verification ✅

**All verification steps passed:**

```bash
✅ npm install        # Dependencies installed successfully
✅ npm run check      # TypeScript + lint pass (no errors)
✅ npm run build      # Build succeeds with env var validation
✅ npm test           # Unit tests: 10 passed (3 test files)
✅ npm run e2e        # E2E tests: 9 passed, 2 skipped (no regressions)
```

**Build validation confirmed:**
- Build fails with clear error when `VITE_BODHI_EXA_TOOLSET_SCOPE_UUID` missing
- Build succeeds when env var present in `.env.local`

---

## Notes
- Tool name format convention: `toolset__{toolset_name}__{method}`
- This is frontend convention, not backend contract
- Single toolset MVP: hardcode Exa toolset UUID for OAuth scope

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

**Key Additions Beyond Plan:**
- `ToolsetResponse` type for API integration
- `tool_execution_state` field in MessageExtra for tracking execution status
- Validation ranges in settings-defaults.ts for UI controls
- Build validation runs for all modes (not just production)

**Next Phase:** Phase 02 - UI Components
