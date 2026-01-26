import { useState, useCallback, useEffect } from 'react';
import { useBodhi, isApiResultSuccess } from '@bodhiapp/bodhi-js-react';
import type {
  ListToolsetsResponse,
  ToolsetResponse,
  AppToolsetConfig,
} from '@bodhiapp/bodhi-js-react/api';

interface UseToolsetsReturn {
  toolsets: ToolsetResponse[];
  toolsetTypes: AppToolsetConfig[];
  scopeEnabledMap: Map<string, boolean>;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Creates a map of scope -> enabled status from toolset types
 */
function createScopeEnabledMap(toolsetTypes: AppToolsetConfig[]): Map<string, boolean> {
  const map = new Map<string, boolean>();
  for (const config of toolsetTypes) {
    if (config.scope) {
      map.set(config.scope, config.enabled ?? false);
    }
  }
  return map;
}

/**
 * Checks if a toolset is enabled at the admin level
 */
function isAdminEnabled(toolset: ToolsetResponse, scopeEnabledMap: Map<string, boolean>): boolean {
  if (!toolset.scope) return false;
  return scopeEnabledMap.get(toolset.scope) ?? false;
}

/**
 * Gets the reason why a toolset is unavailable, or null if available
 */
function getUnavailableReason(
  toolset: ToolsetResponse,
  scopeEnabledMap: Map<string, boolean>
): string | null {
  // Check admin level
  if (!isAdminEnabled(toolset, scopeEnabledMap)) {
    return 'Disabled by administrator';
  }

  // Check user level
  if (!toolset.enabled) {
    return 'Disabled by user';
  }

  // Check API key requirement
  if (!toolset.has_api_key) {
    return 'API key not configured';
  }

  return null;
}

/**
 * Checks if a toolset is available for use
 */
function isToolsetAvailable(
  toolset: ToolsetResponse,
  scopeEnabledMap: Map<string, boolean>
): boolean {
  return getUnavailableReason(toolset, scopeEnabledMap) === null;
}

export function useToolsets(): UseToolsetsReturn {
  const { client, isAuthenticated } = useBodhi();
  const [toolsets, setToolsets] = useState<ToolsetResponse[]>([]);
  const [toolsetTypes, setToolsetTypes] = useState<AppToolsetConfig[]>([]);
  const [scopeEnabledMap, setScopeEnabledMap] = useState<Map<string, boolean>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!isAuthenticated) {
      setToolsets([]);
      setToolsetTypes([]);
      setScopeEnabledMap(new Map());
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await client.sendApiRequest<void, ListToolsetsResponse>(
        'GET',
        '/bodhi/v1/toolsets',
        undefined,
        undefined,
        true
      );

      if ('error' in result) {
        setError(new Error(result.error.message));
        setToolsets([]);
        setToolsetTypes([]);
        setScopeEnabledMap(new Map());
      } else if (isApiResultSuccess<ListToolsetsResponse>(result)) {
        const types = result.body.toolset_types || [];
        setToolsets(result.body.toolsets);
        setToolsetTypes(types);
        setScopeEnabledMap(createScopeEnabledMap(types));
      } else {
        setError(new Error(`API error: ${result.status}`));
        setToolsets([]);
        setToolsetTypes([]);
        setScopeEnabledMap(new Map());
      }
    } catch (err) {
      console.error('Failed to fetch toolsets:', err);
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setToolsets([]);
      setToolsetTypes([]);
      setScopeEnabledMap(new Map());
    } finally {
      setIsLoading(false);
    }
  }, [client, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setToolsets([]);
      setToolsetTypes([]);
      setScopeEnabledMap(new Map());
      setError(null);
    }
  }, [isAuthenticated]);

  return {
    toolsets,
    toolsetTypes,
    scopeEnabledMap,
    isLoading,
    error,
    refetch,
  };
}

// Export helper functions for use in components
export { isAdminEnabled, getUnavailableReason, isToolsetAvailable };
