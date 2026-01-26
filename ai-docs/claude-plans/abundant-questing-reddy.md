# Toolsets API Migration & Agentic E2E Tests

## Summary
Migrate to new toolsets API structure (`toolset_types` array for admin status, `scope`/`scope_uuid` fields) and add E2E tests for agentic chat flow with Qwen model.

## Phase api-types: Update API Response Handling

### Files to Modify
- `src/hooks/useToolsets.ts`
- `src/types/tools.ts` (if local types exist)

### Changes

**useToolsets.ts** - Return `toolset_types` and add availability helpers:

```typescript
// Import types from ts-client
import type { components } from '@bodhiapp/bodhi-js-react/api';
type ListToolsetsResponse = components['schemas']['ListToolsetsResponse'];
type ToolsetResponse = components['schemas']['ToolsetResponse'];
type AppToolsetConfig = components['schemas']['AppToolsetConfig'];

// Update return type
interface UseToolsetsReturn {
  toolsets: ToolsetResponse[];
  toolsetTypes: AppToolsetConfig[];  // NEW
  scopeEnabledMap: Map<string, boolean>;  // NEW
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

// Add helper functions (as per toolsets-integration-prompt.md)
function createScopeEnabledMap(toolsetTypes: AppToolsetConfig[]): Map<string, boolean>;
function isAdminEnabled(toolset: ToolsetResponse, scopeEnabledMap: Map<string, boolean>): boolean;
function getUnavailableReason(toolset: ToolsetResponse, scopeEnabledMap: Map<string, boolean>): string | null;
function isToolsetAvailable(toolset: ToolsetResponse, scopeEnabledMap: Map<string, boolean>): boolean;

// Update fetch logic to extract both arrays
setToolsets(result.body.toolsets);
setToolsetTypes(result.body.toolset_types || []);
```

## Phase execute-api: Fix Tool Execution Format

### Files to Modify
- `src/hooks/useChat.ts`

### Changes

**Line ~289** - Wrap args in `params` object:

```typescript
// Before:
const executionPromise = client.sendApiRequest(
  'POST',
  `/bodhi/v1/toolsets/${toolset.id}/execute/${method}`,
  args,  // Direct args
  ...
);

// After:
const executionPromise = client.sendApiRequest(
  'POST',
  `/bodhi/v1/toolsets/${toolset.id}/execute/${method}`,
  { params: args },  // Wrapped in params
  ...
);
```

## Phase ui-availability: Show Unavailable Toolsets with Reasons

### Files to Modify
- `src/components/chat/ToolsetsPopover.tsx`
- `src/context/ChatContext.tsx`

### Changes

**ToolsetsPopover.tsx** - Add availability UI:

1. Add props for `toolsetTypes` and `scopeEnabledMap`
2. For each toolset, compute availability using `isToolsetAvailable()`
3. If unavailable:
   - Add opacity-50 and pointer-events-none styles
   - Show tooltip with reason from `getUnavailableReason()`
   - Reasons: "Disabled by administrator" | "Disabled by user" | "API key not configured"
4. Use `Tooltip` from shadcn/ui for unavailable reason display

**ChatContext.tsx** - Pass through new state:

```typescript
// Add to context value
toolsetTypes,
scopeEnabledMap,
```

## Phase e2e-setup: Configure Toolsets in Global Setup

### Files to Modify
- `e2e/global-setup.ts`
- `e2e/.env.test.example`

### New Files
- `e2e/pages/ToolsetsPage.ts`
- `e2e/pages/LoginPage.ts` (if not exists, for OAuth login)

### Changes

**.env.test.example** - Add new env vars:

```bash
# Exa toolset configuration
INTEG_TEST_EXA_API_KEY=<api-key>
INTEG_TEST_SCOPE_TOOLSET_EXA_UUID=<scope-uuid>
INTEG_TEST_TOOLSET_NAME=builtin-exa-web-search
```

**global-setup.ts** - Add toolset configuration after server start:

1. Import `chromium` from playwright
2. After `bodhiServer.start()`, launch headless browser
3. Navigate to BodhiApp server at `http://localhost:22222`
4. Use LoginPage to OAuth login as admin (redirects to Keycloak)
5. Use ToolsetsPage to:
   - Navigate to `http://localhost:22222/ui/toolsets/admin`
   - Enable toolset type
   - Navigate to `http://localhost:22222/ui/toolsets/new`
   - Create toolset with API key
6. Close browser before returning teardown function

**Note**: BodhiApp admin pages are on port 22222 (server), chat app is on port 5173 (Vite dev).
LoginPage needs to handle Keycloak OAuth redirect flow.

**LoginPage.ts** - New page object for OAuth login:

```typescript
export class LoginPage {
  readonly page: Page;
  readonly baseUrl: string;  // BodhiApp server URL (port 22222)
  readonly authServerConfig: { authUrl: string; authRealm: string };
  readonly testCredentials: { username: string; password: string };

  selectors = {
    loginButton: '[data-testid="login-button"]',
    keycloakUsername: '#username',
    keycloakPassword: '#password',
    keycloakSubmit: '#kc-login',
  };

  async performOAuthLogin(): Promise<void> {
    // Navigate to login page
    // Click login button
    // Wait for Keycloak redirect
    // Fill username/password
    // Submit form
    // Wait for redirect back to app
  }
}
```

**ToolsetsPage.ts** - New page object:

```typescript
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
  };

  async enableToolsetTypeOnAdmin(scope: string): Promise<void>;
  async configureToolsetWithApiKey(scope: string, apiKey: string, name?: string): Promise<void>;
  async disableToolsetType(scope: string): Promise<void>;
  async deleteToolset(toolsetId: string): Promise<void>;
}
```

## Phase e2e-agentic: Add Agentic Chat E2E Test

### New Files
- `e2e/chat-agentic.spec.ts`

### Test Structure

Single test with multiple steps to avoid state conflicts.

**Server URLs**:
- Chat App: `http://localhost:5173/chat/` (Vite dev server)
- BodhiApp: `http://localhost:22222` (backend server for admin pages)

```typescript
test.describe('Chat Agentic Flow', () => {
  test.describe.configure({ mode: 'serial' });

  const BODHI_SERVER_URL = 'http://localhost:22222';
  const CHAT_APP_URL = 'http://localhost:5173/chat/';

  test('agentic chat with toolset state changes @integration', async ({ page }) => {
    // Step 1: Login to chat app and verify toolset is available
    await test.step('Login and verify initial state', async () => {
      // Navigate to chat app
      // OAuth login (redirects to Keycloak)
      // Open toolsets popover
      // Verify Exa toolset visible and enabled
    });

    // Step 2: Execute agentic query
    await test.step('Execute tool query', async () => {
      // Select Qwen model (tool-calling capable)
      // Enable Exa search tool
      // Send query: "What is the latest news about AI?"
      // Wait for streaming response complete
    });

    // Step 3: Verify tool execution
    await test.step('Verify tool call and response', async () => {
      // Expand tool call message
      // Verify tool arguments contain query keywords
      // Verify final assistant response is relevant
    });

    // Step 4: Admin disable toolset type (via BodhiApp admin page)
    await test.step('Admin disables toolset type', async () => {
      // Navigate to BODHI_SERVER_URL/ui/toolsets/admin
      // Disable toolset type toggle
      // Return to CHAT_APP_URL
      // Refresh toolsets
      // Verify toolset shows "Disabled by administrator" tooltip
    });

    // Step 5: Admin re-enable, user disable
    await test.step('User disables toolset', async () => {
      // Navigate to BODHI_SERVER_URL/ui/toolsets/admin - re-enable type
      // Return to CHAT_APP_URL
      // Open toolsets popover
      // Expand toolset, disable at user level
      // Verify shows "Disabled by user"
    });

    // Step 6: User delete toolset (via BodhiApp user page)
    await test.step('User deletes toolset', async () => {
      // Navigate to BODHI_SERVER_URL/ui/toolsets
      // Delete toolset
      // Return to CHAT_APP_URL
      // Verify toolset no longer in list
    });

    // Step 7: Recreate for cleanup (via BodhiApp)
    await test.step('Recreate toolset for other tests', async () => {
      // Navigate to BODHI_SERVER_URL/ui/toolsets/new
      // Recreate toolset with API key
      // Return to CHAT_APP_URL
      // Verify available again
    });
  });
});
```

### ChatPage Extensions

Add methods to `e2e/pages/ChatPage.ts`:

```typescript
// Model selection
async selectModelQwen(): Promise<void>;

// Agentic flow helpers
async waitForAgenticResponseComplete(timeout?: number): Promise<void>;
async expandToolCall(): Promise<void>;
async getToolCallArguments(): Promise<string>;
async getLastAssistantMessage(): Promise<string>;

// Toolset availability
async getToolsetUnavailableReason(toolsetId: string): Promise<string | null>;
```

## Verification

### Manual Testing
1. Run `npm run dev`
2. Open http://localhost:5173/chat/
3. Login with test credentials
4. Click toolsets popover
5. Verify toolsets show with availability status
6. Enable a tool, send message, verify tool execution works

### E2E Tests
```bash
# Run agentic test
npx playwright test e2e/chat-agentic.spec.ts --headed

# Run all toolset tests
npx playwright test e2e/chat-tools.spec.ts e2e/chat-agentic.spec.ts
```

### Unit Tests
```bash
# Run useToolsetSelection tests
npm test -- src/hooks/useToolsetSelection.test.ts
```

## Critical Files Summary

| File | Action |
|------|--------|
| `src/hooks/useToolsets.ts` | Modify - add toolset_types, availability helpers |
| `src/hooks/useChat.ts` | Modify - wrap execute args in `{ params: ... }` |
| `src/components/chat/ToolsetsPopover.tsx` | Modify - show unavailable state with reasons |
| `src/context/ChatContext.tsx` | Modify - pass through toolsetTypes |
| `e2e/global-setup.ts` | Modify - add toolset configuration |
| `e2e/pages/ToolsetsPage.ts` | Create - toolset admin page object |
| `e2e/chat-agentic.spec.ts` | Create - agentic flow E2E test |
| `e2e/.env.test.example` | Modify - add toolset env vars |
