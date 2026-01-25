import { useState } from 'react';
import { Loader2, CheckCircle2, XCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import type { ToolCall } from '@/types/tools';
import { parseToolName } from '@/hooks/useToolsetSelection';

interface ToolCallMessageProps {
  toolCall: ToolCall;
  result?: string;
  error?: string;
  isExecuting?: boolean;
}

export function ToolCallMessage({
  toolCall,
  result,
  error,
  isExecuting = false,
}: ToolCallMessageProps) {
  const [isOpen, setIsOpen] = useState(false);

  const { toolsetName, method } = parseToolName(toolCall.function.name);

  const getStatusIcon = () => {
    if (isExecuting) {
      return <Loader2 className="size-4 animate-spin text-blue-500" />;
    }
    if (error) {
      return <XCircle className="size-4 text-red-500" />;
    }
    return <CheckCircle2 className="size-4 text-green-500" />;
  };

  const getTestState = () => {
    if (isExecuting) return 'executing';
    if (error) return 'error';
    return 'completed';
  };

  const displayName = method ? `${toolsetName}: ${method}` : toolsetName;

  return (
    <div
      className="my-2 rounded-lg border bg-muted/30"
      data-testid={`tool-call-${toolCall.id}`}
      data-teststate={getTestState()}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="flex items-center gap-2 p-3">
          <div data-testid={`tool-call-status-${toolCall.id}`}>{getStatusIcon()}</div>
          <div className="flex-1 text-sm font-medium">{displayName}</div>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="size-6 p-0"
              data-testid={`tool-call-toggle-${toolCall.id}`}
            >
              {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            </Button>
          </CollapsibleTrigger>
        </div>

        <CollapsibleContent>
          <div className="border-t px-3 py-3 space-y-3">
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Input:</div>
              <pre
                className="text-xs bg-background rounded p-2 overflow-x-auto"
                data-testid={`tool-call-input-${toolCall.id}`}
              >
                {toolCall.function.arguments}
              </pre>
            </div>

            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Output:</div>
              <div
                className="text-xs bg-background rounded p-2 max-h-[200px] overflow-y-auto"
                data-testid={`tool-call-output-${toolCall.id}`}
              >
                {isExecuting ? (
                  <span className="text-muted-foreground">Executing...</span>
                ) : error ? (
                  <span className="text-red-500">{error}</span>
                ) : result ? (
                  <pre className="whitespace-pre-wrap break-words">{result}</pre>
                ) : (
                  <span className="text-muted-foreground">No output</span>
                )}
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
