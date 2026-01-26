import { useState, useCallback, useMemo } from 'react';
import type { ToolsetResponse } from '@bodhiapp/bodhi-js-react/api';
import type { ToolDefinition, JSONSchema } from '@/types/tools';

interface UseToolsetSelectionReturn {
  enabledTools: Record<string, string[]>;
  toggleTool: (toolsetId: string, toolName: string) => void;
  toggleToolset: (toolsetId: string) => void;
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate';
  getEnabledToolDefinitions: () => ToolDefinition[];
}

export interface ParsedToolName {
  toolsetName: string;
  method: string;
}

export function parseToolName(toolName: string): ParsedToolName {
  const parts = toolName.split('__');
  if (parts.length === 3 && parts[0] === 'toolset' && parts[1] && parts[2]) {
    return {
      toolsetName: parts[1],
      method: parts[2],
    };
  }
  return {
    toolsetName: toolName,
    method: '',
  };
}

export function useToolsetSelection(
  toolsets: ToolsetResponse[],
  conversationEnabledTools?: Record<string, string[]>
): UseToolsetSelectionReturn {
  const [enabledTools, setEnabledTools] = useState<Record<string, string[]>>(
    () => conversationEnabledTools || {}
  );
  const [prevConversationTools, setPrevConversationTools] = useState(conversationEnabledTools);

  if (prevConversationTools !== conversationEnabledTools) {
    setPrevConversationTools(conversationEnabledTools);
    setEnabledTools(conversationEnabledTools || {});
  }

  const toolsetsById = useMemo(() => {
    const map = new Map<string, ToolsetResponse>();
    for (const toolset of toolsets) {
      map.set(toolset.id, toolset);
    }
    return map;
  }, [toolsets]);

  const toggleTool = useCallback((toolsetId: string, toolName: string) => {
    setEnabledTools(prev => {
      const toolsetTools = prev[toolsetId] || [];
      const isEnabled = toolsetTools.includes(toolName);

      if (isEnabled) {
        const updated = toolsetTools.filter(t => t !== toolName);
        if (updated.length === 0) {
          const rest = { ...prev };
          delete rest[toolsetId];
          return rest;
        }
        return { ...prev, [toolsetId]: updated };
      } else {
        return { ...prev, [toolsetId]: [...toolsetTools, toolName] };
      }
    });
  }, []);

  const toggleToolset = useCallback(
    (toolsetId: string) => {
      const toolset = toolsetsById.get(toolsetId);
      if (!toolset) return;

      const allToolNames = toolset.tools.map(t => t.function.name);
      const enabledToolNames = enabledTools[toolsetId] || [];

      const allEnabled = allToolNames.every(name => enabledToolNames.includes(name));

      setEnabledTools(prev => {
        if (allEnabled) {
          const rest = { ...prev };
          delete rest[toolsetId];
          return rest;
        } else {
          return { ...prev, [toolsetId]: allToolNames };
        }
      });
    },
    [toolsetsById, enabledTools]
  );

  const getToolsetCheckboxState = useCallback(
    (toolsetId: string): 'checked' | 'unchecked' | 'indeterminate' => {
      const toolset = toolsetsById.get(toolsetId);
      if (!toolset) return 'unchecked';

      const allToolNames = toolset.tools.map(t => t.function.name);
      const enabledToolNames = enabledTools[toolsetId] || [];

      if (enabledToolNames.length === 0) return 'unchecked';
      if (allToolNames.every(name => enabledToolNames.includes(name))) return 'checked';
      return 'indeterminate';
    },
    [toolsetsById, enabledTools]
  );

  const getEnabledToolDefinitions = useCallback((): ToolDefinition[] => {
    const definitions: ToolDefinition[] = [];

    for (const [toolsetId, toolNames] of Object.entries(enabledTools)) {
      const toolset = toolsetsById.get(toolsetId);
      if (!toolset) continue;

      for (const toolName of toolNames) {
        const tool = toolset.tools.find(t => t.function.name === toolName);
        if (!tool) continue;

        definitions.push({
          type: 'function',
          function: {
            name: `toolset__${toolset.name}__${tool.function.name}`,
            description: tool.function.description,
            parameters: tool.function.parameters as JSONSchema,
          },
        });
      }
    }

    return definitions;
  }, [enabledTools, toolsetsById]);

  return {
    enabledTools,
    toggleTool,
    toggleToolset,
    getToolsetCheckboxState,
    getEnabledToolDefinitions,
  };
}
