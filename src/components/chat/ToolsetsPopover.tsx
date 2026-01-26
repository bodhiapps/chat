import { useState } from 'react';
import { Wrench, ChevronDown, ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { ToolsetResponse } from '@bodhiapp/bodhi-js-react/api';
import { getUnavailableReason, isToolsetAvailable } from '@/hooks/useToolsets';

interface ToolsetsPopoverProps {
  toolsets: ToolsetResponse[];
  scopeEnabledMap: Map<string, boolean>;
  isLoading: boolean;
  enabledTools: Record<string, string[]>;
  toggleTool: (toolsetId: string, toolName: string) => void;
  toggleToolset: (toolsetId: string) => void;
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate';
  disabled?: boolean;
}

export function ToolsetsPopover({
  toolsets,
  scopeEnabledMap,
  isLoading,
  enabledTools,
  toggleTool,
  toggleToolset,
  getToolsetCheckboxState,
  disabled = false,
}: ToolsetsPopoverProps) {
  const [expandedToolsets, setExpandedToolsets] = useState<Set<string>>(new Set());

  const enabledCount = Object.values(enabledTools).reduce((sum, tools) => sum + tools.length, 0);

  const toggleExpanded = (toolsetId: string) => {
    setExpandedToolsets(prev => {
      const next = new Set(prev);
      if (next.has(toolsetId)) {
        next.delete(toolsetId);
      } else {
        next.add(toolsetId);
      }
      return next;
    });
  };

  const truncateDescription = (description: string | null | undefined, maxLength = 100) => {
    if (!description) return '';
    if (description.length <= maxLength) return description;
    return description.slice(0, maxLength) + '...';
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          data-testid="toolsets-popover-trigger"
          className="relative"
        >
          <Wrench className="size-4" />
          {enabledCount > 0 && (
            <Badge
              variant="default"
              className="absolute -right-1 -top-1 size-4 p-0 text-[10px]"
              data-testid="toolsets-badge"
            >
              {enabledCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80"
        data-testid="toolsets-popover-content"
        data-teststate={isLoading ? 'loading' : 'ready'}
      >
        <TooltipProvider>
          <div className="space-y-4">
            <h4 className="font-medium text-sm">Available Tools</h4>

            {isLoading ? (
              <div className="text-sm text-muted-foreground">Loading...</div>
            ) : toolsets.length === 0 ? (
              <div className="text-sm text-muted-foreground">No toolsets available</div>
            ) : (
              <div className="space-y-2">
                {toolsets.map(toolset => {
                  const isExpanded = expandedToolsets.has(toolset.id);
                  const state = getToolsetCheckboxState(toolset.id);
                  const enabledToolsCount = enabledTools[toolset.id]?.length || 0;
                  const available = isToolsetAvailable(toolset, scopeEnabledMap);
                  const unavailableReason = getUnavailableReason(toolset, scopeEnabledMap);

                  const content = (
                    <Collapsible
                      key={toolset.id}
                      open={isExpanded}
                      onOpenChange={() => !unavailableReason && toggleExpanded(toolset.id)}
                    >
                      <div
                        className={`flex items-center gap-2 rounded-md border p-2 ${
                          unavailableReason ? 'opacity-50 pointer-events-none' : ''
                        }`}
                        data-testid={`toolset-row-${toolset.id}`}
                        data-available={available}
                      >
                        <Checkbox
                          checked={
                            state === 'checked'
                              ? true
                              : state === 'indeterminate'
                                ? 'indeterminate'
                                : false
                          }
                          onCheckedChange={() => toggleToolset(toolset.id)}
                          data-testid={`toolset-checkbox-${toolset.id}`}
                          disabled={!available}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium">{toolset.name}</div>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {enabledToolsCount}/{toolset.tools.length}
                        </Badge>
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="size-6 p-0"
                            data-testid={`toolset-expand-${toolset.id}`}
                            disabled={!available}
                          >
                            {isExpanded ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                      </div>

                      <CollapsibleContent className="mt-2 ml-8 space-y-2">
                        {toolset.tools.map(tool => {
                          const toolName = tool.function.name;
                          const isEnabled = enabledTools[toolset.id]?.includes(toolName) || false;

                          return (
                            <div
                              key={toolName}
                              className="flex items-start gap-2 rounded-md border p-2"
                            >
                              <Checkbox
                                checked={isEnabled}
                                onCheckedChange={() => toggleTool(toolset.id, toolName)}
                                data-testid={`tool-checkbox-${toolset.id}-${toolName}`}
                                className="mt-0.5"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium">{toolName}</div>
                                <div className="text-xs text-muted-foreground">
                                  {truncateDescription(tool.function.description)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </CollapsibleContent>
                    </Collapsible>
                  );

                  return unavailableReason ? (
                    <Tooltip key={toolset.id}>
                      <TooltipTrigger asChild>{content}</TooltipTrigger>
                      <TooltipContent>
                        <p>{unavailableReason}</p>
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    content
                  );
                })}
              </div>
            )}
          </div>
        </TooltipProvider>
      </PopoverContent>
    </Popover>
  );
}
