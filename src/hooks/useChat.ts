import { useState, useEffect, useCallback, useRef } from 'react';
import { useBodhi, isApiResultSuccess, type ApiResponseResult } from '@bodhiapp/bodhi-js-react';
import type { ToolsetExecutionResponse, ToolsetResponse } from '@bodhiapp/bodhi-js-react/api';
import { useSettingsContext } from './useSettingsContext';
import type { ToolCall, ToolDefinition } from '@/types/tools';
import { DEFAULT_TOOL_TIMEOUT_MS } from '@/types/tools';
import { parseToolName } from './useToolsetSelection';
import { toast } from 'sonner';

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
  extra?: {
    reasoning_content?: string;
    tool_calls?: ToolCall[];
    tool_execution_state?: Record<string, 'executing' | 'completed' | 'error'>;
  };
  error?: {
    message: string;
    retryable: boolean;
  };
}

const SELECTED_MODEL_KEY = 'bodhi-chat-selected-model';

export function useChat() {
  const { client, isAuthenticated, isReady } = useBodhi();
  const { settings } = useSettingsContext();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedModel, setSelectedModelState] = useState(() => {
    return localStorage.getItem(SELECTED_MODEL_KEY) || '';
  });
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isLoadingModelsRef = useRef(false);
  const hasAttemptedLoadRef = useRef(false);

  const setSelectedModel = useCallback((model: string) => {
    localStorage.setItem(SELECTED_MODEL_KEY, model);
    setSelectedModelState(model);
  }, []);

  const loadModels = useCallback(async () => {
    if (isLoadingModelsRef.current) return;
    isLoadingModelsRef.current = true;

    setIsLoadingModels(true);
    setError(null);
    try {
      if (!isAuthenticated) {
        setError('Please log in to load models');
        return;
      }

      const modelIds: string[] = [];
      const response = client.models.list();

      if (!response || typeof response[Symbol.asyncIterator] !== 'function') {
        throw new Error('Invalid response from server');
      }

      for await (const model of response) {
        modelIds.push(model.id);
      }

      setModels(modelIds);
      setSelectedModelState(current => {
        if (modelIds.length > 0) {
          if (!current || !modelIds.includes(current)) {
            const firstModel = modelIds[0];
            localStorage.setItem(SELECTED_MODEL_KEY, firstModel);
            return firstModel;
          }
        }
        return current;
      });
    } catch (err) {
      console.error('Failed to fetch models:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch models';
      setError(errorMessage);
    } finally {
      setIsLoadingModels(false);
      isLoadingModelsRef.current = false;
    }
  }, [client, isAuthenticated]);

  useEffect(() => {
    if (isReady && isAuthenticated && !hasAttemptedLoadRef.current && !isLoadingModels) {
      hasAttemptedLoadRef.current = true;
      loadModels();
    }
  }, [isReady, isAuthenticated, isLoadingModels, loadModels]);

  useEffect(() => {
    if (!isAuthenticated) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setMessages([]);
      setSelectedModelState('');
      setModels([]);
      setError(null);
      hasAttemptedLoadRef.current = false;
    }
  }, [isAuthenticated]);

  const sendMessage = useCallback(
    async (prompt: string, tools?: ToolDefinition[], toolsets?: ToolsetResponse[]) => {
      if (!selectedModel) {
        setError('Please select a model first');
        return;
      }

      setError(null);
      setIsStreaming(true);

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      const conversationMessages: ChatMessage[] = [...messages, { role: 'user', content: prompt }];

      setMessages(prev => [...prev, { role: 'user', content: prompt }]);
      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      let iteration = 0;
      const maxIterations = settings.generation.maxToolIterations || 5;

      try {
        let currentMessages = conversationMessages;
        let shouldContinue = true;

        while (shouldContinue && iteration < maxIterations) {
          iteration++;

          const apiMessages = [
            ...(settings.general.systemMessage
              ? [{ role: 'system' as const, content: settings.general.systemMessage }]
              : []),
            ...currentMessages.map(msg => {
              if (msg.role === 'tool') {
                return {
                  role: 'tool' as const,
                  tool_call_id: msg.tool_call_id!,
                  content: msg.content,
                };
              }
              return {
                role: msg.role as 'user' | 'assistant',
                content: msg.content,
                ...(msg.extra?.tool_calls && { tool_calls: msg.extra.tool_calls }),
              };
            }),
          ];

          const toolCallsMap = new Map<number, Partial<ToolCall>>();
          let finishReason: string | undefined;

          const stream = client.chat.completions.create({
            model: selectedModel,
            messages: apiMessages,
            stream: true,
            temperature: settings.generation.temperature,
            top_p: settings.generation.top_p,
            max_tokens:
              settings.generation.max_tokens === -1 ? undefined : settings.generation.max_tokens,
            presence_penalty: settings.generation.presence_penalty,
            frequency_penalty: settings.generation.frequency_penalty,
            ...(tools && tools.length > 0 && { tools }),
          });

          for await (const chunk of stream) {
            if (abortController.signal.aborted) {
              break;
            }

            const choice = chunk.choices?.[0];
            const content = choice?.delta?.content || '';
            const reasoningContent = choice?.delta?.reasoning_content || '';
            finishReason = choice?.finish_reason ?? undefined;

            const toolCallDeltas = choice?.delta?.tool_calls;
            if (toolCallDeltas) {
              for (const delta of toolCallDeltas) {
                const index = delta.index;
                const existing = toolCallsMap.get(index) || {};

                toolCallsMap.set(index, {
                  id: delta.id || existing.id,
                  type: (delta.type as 'function') || existing.type,
                  function: {
                    name: delta.function?.name || existing.function?.name || '',
                    arguments:
                      (existing.function?.arguments || '') + (delta.function?.arguments || ''),
                  },
                });
              }

              const completedToolCalls: ToolCall[] = Array.from(toolCallsMap.values())
                .filter((tc): tc is ToolCall => !!(tc.id && tc.type && tc.function?.name))
                .map(tc => ({
                  id: tc.id!,
                  type: tc.type!,
                  function: {
                    name: tc.function!.name,
                    arguments: tc.function!.arguments || '',
                  },
                }));

              setMessages(prev => {
                const updated = [...prev];
                const lastIndex = updated.length - 1;
                updated[lastIndex] = {
                  ...updated[lastIndex],
                  extra: {
                    ...updated[lastIndex].extra,
                    tool_calls: completedToolCalls,
                  },
                };
                return updated;
              });
            }

            if (content || reasoningContent) {
              setMessages(prev => {
                const updated = [...prev];
                const lastIndex = updated.length - 1;
                updated[lastIndex] = {
                  ...updated[lastIndex],
                  content: updated[lastIndex].content + content,
                  extra: {
                    ...updated[lastIndex].extra,
                    reasoning_content:
                      (updated[lastIndex].extra?.reasoning_content || '') + reasoningContent,
                  },
                };
                return updated;
              });
            }
          }

          const completedToolCalls: ToolCall[] = Array.from(toolCallsMap.values())
            .filter((tc): tc is ToolCall => !!(tc.id && tc.type && tc.function?.name))
            .map(tc => ({
              id: tc.id!,
              type: tc.type!,
              function: {
                name: tc.function!.name,
                arguments: tc.function!.arguments || '',
              },
            }));

          if (finishReason === 'stop' || completedToolCalls.length === 0) {
            shouldContinue = false;
            break;
          }

          const toolResultMessages: ChatMessage[] = await Promise.all(
            completedToolCalls.map(async toolCall => {
              const { toolsetName, method } = parseToolName(toolCall.function.name);

              if (!method) {
                return {
                  role: 'tool' as const,
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({
                    error: `Invalid tool name format: ${toolCall.function.name}`,
                  }),
                };
              }

              const toolset = toolsets?.find(ts => ts.name === toolsetName);
              if (!toolset) {
                return {
                  role: 'tool' as const,
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({
                    error: `Toolset not found: ${toolsetName}`,
                  }),
                };
              }

              try {
                const args = JSON.parse(toolCall.function.arguments);
                const timeout = settings.generation.toolTimeout || DEFAULT_TOOL_TIMEOUT_MS;

                const timeoutPromise = new Promise((_, reject) =>
                  setTimeout(
                    () => reject(new Error(`Tool execution timed out after ${timeout / 1000}s`)),
                    timeout
                  )
                );

                const executionPromise = client.sendApiRequest<
                  { params: Record<string, unknown> },
                  ToolsetExecutionResponse
                >(
                  'POST',
                  `/bodhi/v1/toolsets/${toolset.id}/execute/${method}`,
                  { params: args },
                  undefined,
                  true
                );

                const result = (await Promise.race([executionPromise, timeoutPromise])) as
                  | ApiResponseResult<ToolsetExecutionResponse>
                  | Error;

                if (result instanceof Error) {
                  return {
                    role: 'tool' as const,
                    tool_call_id: toolCall.id,
                    content: JSON.stringify({ error: result.message }),
                  };
                }

                if ('error' in result) {
                  return {
                    role: 'tool' as const,
                    tool_call_id: toolCall.id,
                    content: JSON.stringify({ error: result.error }),
                  };
                }

                if (isApiResultSuccess<ToolsetExecutionResponse>(result)) {
                  return {
                    role: 'tool' as const,
                    tool_call_id: toolCall.id,
                    content: JSON.stringify(result.body.result ?? result.body),
                  };
                }

                return {
                  role: 'tool' as const,
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({ error: 'Unknown error' }),
                };
              } catch (err) {
                return {
                  role: 'tool' as const,
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({
                    error: err instanceof Error ? err.message : 'Unknown error',
                  }),
                };
              }
            })
          );

          setMessages(prev => [...prev, ...toolResultMessages]);
          const lastAssistantMsg = currentMessages[currentMessages.length - 1];
          lastAssistantMsg.extra = {
            ...lastAssistantMsg.extra,
            tool_calls: completedToolCalls,
          };
          currentMessages = [...currentMessages, ...toolResultMessages];

          setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
        }

        if (iteration >= maxIterations) {
          toast.error(`Maximum tool iterations (${maxIterations}) reached`);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        console.error('Failed to send message:', err);

        const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
        const isAuthError =
          errorMessage.includes('401') ||
          errorMessage.includes('unauthorized') ||
          errorMessage.includes('token');

        if (isAuthError) {
          setError('Session expired. Please log in again.');
          setMessages(prev => prev.slice(0, -1));
          return;
        }

        setError(errorMessage);
        setMessages(prev => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;
          if (updated[lastIndex]?.role === 'assistant') {
            updated[lastIndex] = {
              ...updated[lastIndex],
              error: { message: errorMessage, retryable: true },
            };
          }
          return updated;
        });
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [client, selectedModel, messages, settings]
  );

  const retryMessage = useCallback(
    async (messageIndex: number, tools?: ToolDefinition[], toolsets?: ToolsetResponse[]) => {
      const userMessageIndex = messageIndex - 1;
      if (userMessageIndex < 0 || messages[userMessageIndex]?.role !== 'user') return;

      setMessages(prev => prev.slice(0, -1));
      await sendMessage(messages[userMessageIndex].content, tools, toolsets);
    },
    [messages, sendMessage]
  );

  const clearMessages = () => {
    setMessages([]);
    setError(null);
  };

  const clearError = () => {
    setError(null);
  };

  const regenerateLastMessage = async (tools?: ToolDefinition[], toolsets?: ToolsetResponse[]) => {
    if (messages.length < 2) return;

    const lastUserMessageIndex = messages.length - 2;
    const lastUserMessage = messages[lastUserMessageIndex];

    if (lastUserMessage.role !== 'user') return;

    setMessages(prev => prev.slice(0, -1));
    await sendMessage(lastUserMessage.content, tools, toolsets);
  };

  return {
    messages,
    setMessages,
    isStreaming,
    selectedModel,
    setSelectedModel,
    sendMessage,
    retryMessage,
    clearMessages,
    regenerateLastMessage,
    error,
    clearError,
    models,
    isLoadingModels,
    loadModels,
  };
}
