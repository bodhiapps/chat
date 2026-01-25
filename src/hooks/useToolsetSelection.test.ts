import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { parseToolName, useToolsetSelection } from './useToolsetSelection';
import type { components } from '@bodhiapp/bodhi-js-react/api';

type ToolsetResponse = components['schemas']['ToolsetResponse'];

describe('parseToolName', () => {
  it('parses valid toolset name format', () => {
    const result = parseToolName('toolset__exa__search');
    expect(result).toEqual({
      toolsetName: 'exa',
      method: 'search',
    });
  });

  it('returns raw name when format is invalid', () => {
    const result = parseToolName('invalid-format');
    expect(result).toEqual({
      toolsetName: 'invalid-format',
      method: '',
    });
  });

  it('returns raw name when missing parts', () => {
    const result = parseToolName('toolset__exa');
    expect(result).toEqual({
      toolsetName: 'toolset__exa',
      method: '',
    });
  });

  it('returns raw name when empty parts', () => {
    const result = parseToolName('toolset____method');
    expect(result).toEqual({
      toolsetName: 'toolset____method',
      method: '',
    });
  });
});

describe('useToolsetSelection', () => {
  const mockToolsets: ToolsetResponse[] = [
    {
      id: 'toolset1',
      name: 'exa',
      toolset_type: 'builtin-exa-web-search',
      description: 'Exa search',
      enabled: true,
      has_api_key: true,
      app_enabled: true,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      tools: [
        {
          type: 'function',
          function: {
            name: 'search',
            description: 'Search the web',
            parameters: { type: 'object', properties: {} },
          },
        },
        {
          type: 'function',
          function: {
            name: 'contents',
            description: 'Get contents',
            parameters: { type: 'object', properties: {} },
          },
        },
      ],
    },
    {
      id: 'toolset2',
      name: 'calculator',
      toolset_type: 'builtin-calculator',
      description: 'Math operations',
      enabled: true,
      has_api_key: false,
      app_enabled: true,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      tools: [
        {
          type: 'function',
          function: {
            name: 'add',
            description: 'Add numbers',
            parameters: { type: 'object', properties: {} },
          },
        },
      ],
    },
  ];

  describe('getToolsetCheckboxState', () => {
    it('returns unchecked when no tools enabled', () => {
      const { result } = renderHook(() => useToolsetSelection(mockToolsets, {}));

      expect(result.current.getToolsetCheckboxState('toolset1')).toBe('unchecked');
    });

    it('returns checked when all tools enabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search', 'contents'],
        })
      );

      expect(result.current.getToolsetCheckboxState('toolset1')).toBe('checked');
    });

    it('returns indeterminate when some tools enabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search'],
        })
      );

      expect(result.current.getToolsetCheckboxState('toolset1')).toBe('indeterminate');
    });

    it('returns unchecked for unknown toolset', () => {
      const { result } = renderHook(() => useToolsetSelection(mockToolsets, {}));

      expect(result.current.getToolsetCheckboxState('unknown')).toBe('unchecked');
    });
  });

  describe('toggleTool', () => {
    it('enables a tool when disabled', () => {
      const { result } = renderHook(() => useToolsetSelection(mockToolsets, {}));

      act(() => {
        result.current.toggleTool('toolset1', 'search');
      });

      expect(result.current.enabledTools).toEqual({
        toolset1: ['search'],
      });
    });

    it('disables a tool when enabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search', 'contents'],
        })
      );

      act(() => {
        result.current.toggleTool('toolset1', 'search');
      });

      expect(result.current.enabledTools).toEqual({
        toolset1: ['contents'],
      });
    });

    it('removes toolset key when last tool disabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search'],
        })
      );

      act(() => {
        result.current.toggleTool('toolset1', 'search');
      });

      expect(result.current.enabledTools).toEqual({});
    });
  });

  describe('toggleToolset', () => {
    it('enables all tools when all disabled', () => {
      const { result } = renderHook(() => useToolsetSelection(mockToolsets, {}));

      act(() => {
        result.current.toggleToolset('toolset1');
      });

      expect(result.current.enabledTools).toEqual({
        toolset1: ['search', 'contents'],
      });
    });

    it('enables all tools when some enabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search'],
        })
      );

      act(() => {
        result.current.toggleToolset('toolset1');
      });

      expect(result.current.enabledTools).toEqual({
        toolset1: ['search', 'contents'],
      });
    });

    it('disables all tools when all enabled', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search', 'contents'],
        })
      );

      act(() => {
        result.current.toggleToolset('toolset1');
      });

      expect(result.current.enabledTools).toEqual({});
    });
  });

  describe('getEnabledToolDefinitions', () => {
    it('returns empty array when no tools enabled', () => {
      const { result } = renderHook(() => useToolsetSelection(mockToolsets, {}));

      expect(result.current.getEnabledToolDefinitions()).toEqual([]);
    });

    it('transforms enabled tools to OpenAI format', () => {
      const { result } = renderHook(() =>
        useToolsetSelection(mockToolsets, {
          toolset1: ['search'],
          toolset2: ['add'],
        })
      );

      const definitions = result.current.getEnabledToolDefinitions();

      expect(definitions).toEqual([
        {
          type: 'function',
          function: {
            name: 'toolset__exa__search',
            description: 'Search the web',
            parameters: { type: 'object', properties: {} },
          },
        },
        {
          type: 'function',
          function: {
            name: 'toolset__calculator__add',
            description: 'Add numbers',
            parameters: { type: 'object', properties: {} },
          },
        },
      ]);
    });
  });
});
