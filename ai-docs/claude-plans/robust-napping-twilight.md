# Fix: request-access not including toolsetUuids

## Root Cause

**SDK Version Mismatch**:
- Chat app uses `@bodhiapp/bodhi-js-react@0.0.15` (installed)
- SDK source is at `0.0.22-dev`
- **v0.0.15 has 0 occurrences of `toolsetScopeIds`** - feature was added after this version
- The `LoginOptions.toolsetScopeIds` parameter is silently ignored in v0.0.15

## Evidence

```bash
# Installed version (chat app)
$ grep "toolsetScopeIds" node_modules/@bodhiapp/bodhi-js-react/dist/bodhi-react.esm.js
# Result: 0 matches

# SDK source (react-core/BodhiProvider.tsx lines 201-207)
const extracted = options
  ? {
      ...(options.toolsetScopeIds && { toolsetScopeIds: options.toolsetScopeIds }),
      ...(options.version && { version: options.version }),
    }
  : undefined;
```

## Code Flow (when SDK has the fix)

1. **Header.tsx:28-29**: `login({ toolsetScopeIds: ['4ff0e163-...'] })`
2. **BodhiProvider (react-core)**: extracts `toolsetScopeIds`, calls `client.login(loginOptions)`
3. **BaseFacadeClient.login()**: delegates to `directClient.login(options)`
4. **DirectWebClient.login()**: calls `requestResourceAccess(options?.toolsetScopeIds, options?.version)`
5. **DirectClientBase.requestResourceAccess()**: builds body with `toolset_scope_ids`

## Fix

Update SDK to version 0.0.21 which has toolsetScopeIds support.

**Steps**:
1. Update `package.json`:
   ```json
   "@bodhiapp/bodhi-js-react": "^0.0.21"
   ```
2. Run `npm install`

## Files Involved

**Chat App (already correct)**:
- `src/components/Header.tsx:27-33` - login call with toolsetScopeIds
- `src/env.ts:14` - EXA_TOOLSET_SCOPE_UUID export
- `.env.local:5` - VITE_BODHI_EXA_TOOLSET_SCOPE_UUID set correctly

**SDK Source (has the fix)**:
- `react-core/src/BodhiProvider.tsx:201-209` - extracts toolsetScopeIds from options
- `core/src/direct-client-base.ts:649-666` - requestResourceAccess includes toolset_scope_ids
- `web/src/direct-client.ts:67-128` - login passes options to requestResourceAccess
- `web/src/ext-client.ts:338-355` - requestResourceAccess for extension mode

## Verification

After linking/updating SDK:

1. **Check installed version has toolsetScopeIds**:
   ```bash
   grep "toolsetScopeIds" node_modules/@bodhiapp/bodhi-js-react-core/dist/*.js
   # Should have matches
   ```

2. **Run app and check network request**:
   - Click Login
   - Network tab should show `POST /bodhi/v1/apps/request-access` with body:
   ```json
   {
     "app_client_id": "app-d55786ad-...",
     "toolset_scope_ids": ["4ff0e163-36fb-47d6-a5ef-26e396f067d6"]
   }
   ```

3. **After login, toolsets should work in chat**
