import { useState, useCallback, useEffect } from 'react';
import { useBodhi, isApiResultSuccess } from '@bodhiapp/bodhi-js-react';
import type { components } from '@bodhiapp/bodhi-js-react/api';

type ListToolsetsResponse = components['schemas']['ListToolsetsResponse'];
type ToolsetResponse = components['schemas']['ToolsetResponse'];

interface UseToolsetsReturn {
  toolsets: ToolsetResponse[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useToolsets(): UseToolsetsReturn {
  const { client, isAuthenticated } = useBodhi();
  const [toolsets, setToolsets] = useState<ToolsetResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!isAuthenticated) {
      setToolsets([]);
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
      } else if (isApiResultSuccess<ListToolsetsResponse>(result)) {
        setToolsets(result.body.toolsets);
      } else {
        setError(new Error(`API error: ${result.status}`));
        setToolsets([]);
      }
    } catch (err) {
      console.error('Failed to fetch toolsets:', err);
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setToolsets([]);
    } finally {
      setIsLoading(false);
    }
  }, [client, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setToolsets([]);
      setError(null);
    }
  }, [isAuthenticated]);

  return {
    toolsets,
    isLoading,
    error,
    refetch,
  };
}
