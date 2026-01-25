import { useEffect, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useChatContext } from '@/context/ChatContext';
import { useSettingsContext } from '@/hooks/useSettingsContext';
import type { ChatMessage } from '@/hooks/useChat';
import { MessageBubble } from './MessageBubble';
import { EmptyConversation } from './EmptyConversation';

interface MessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  error?: string | null;
  currentConversationId?: string | null;
  onRetryMessage?: (index: number) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onGetCascadeCount?: (messageId: string) => Promise<number>;
}

export function MessageList({
  messages,
  isStreaming,
  error,
  currentConversationId,
  onRetryMessage,
  onEditMessage,
  onDeleteMessage,
  onGetCascadeCount,
}: MessageListProps) {
  const { highlightedMessageId } = useChatContext();
  const { settings } = useSettingsContext();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const isUserScrolledUpRef = useRef(false);
  const prevMessagesLengthRef = useRef(0);

  useEffect(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      const isAtBottom = scrollTop + clientHeight >= scrollHeight - 50;
      isUserScrolledUpRef.current = !isAtBottom;
    };

    viewport.addEventListener('scroll', handleScroll);
    return () => viewport.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    const isNewUserMessage =
      messages.length > prevMessagesLengthRef.current && lastMessage?.role === 'user';

    if (isNewUserMessage) {
      isUserScrolledUpRef.current = false;
    }

    prevMessagesLengthRef.current = messages.length;
  }, [messages]);

  useEffect(() => {
    if (!settings.display.disableAutoScroll && !isUserScrolledUpRef.current) {
      messagesEndRef.current?.scrollIntoView({
        behavior: isStreaming ? 'instant' : 'smooth',
      });
    }
  }, [messages, isStreaming, settings.display.disableAutoScroll]);

  useEffect(() => {
    if (highlightedMessageId) {
      const element = document.querySelector(`[data-message-id="${highlightedMessageId}"]`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedMessageId]);

  const displayMessages = messages.filter(msg => msg.role !== 'tool');

  const getToolResults = (index: number): ChatMessage[] => {
    const results: ChatMessage[] = [];
    for (let i = index + 1; i < messages.length; i++) {
      if (messages[i].role === 'tool') {
        results.push(messages[i]);
      } else {
        break;
      }
    }
    return results;
  };

  if (displayMessages.length === 0) {
    return <EmptyConversation currentConversationId={currentConversationId} />;
  }

  return (
    <ScrollArea
      className="flex-1 overflow-hidden bg-muted"
      data-testid="chat-area"
      data-teststate={error ? 'error' : isStreaming ? 'streaming' : 'idle'}
      data-test-chat-id={currentConversationId || ''}
      data-test-message-count={messages.length}
      ref={(node: HTMLDivElement | null) => {
        if (node) {
          const viewport = node.querySelector(
            '[data-slot="scroll-area-viewport"]'
          ) as HTMLDivElement;
          if (viewport) {
            scrollViewportRef.current = viewport;
          }
        }
      }}
    >
      <div className="p-4 min-h-full">
        <div className="max-w-4xl mx-auto">
          {displayMessages.map((msg, displayIndex) => {
            const originalIndex = messages.indexOf(msg);
            const toolResults = getToolResults(originalIndex);

            return (
              <MessageBubble
                key={msg.id || displayIndex}
                message={msg}
                index={displayIndex}
                messageId={msg.id}
                isHighlighted={msg.id === highlightedMessageId}
                isStreaming={isStreaming}
                isLastMessage={displayIndex === displayMessages.length - 1}
                onRetry={onRetryMessage ? () => onRetryMessage(originalIndex) : undefined}
                onEdit={
                  msg.id && onEditMessage
                    ? (newContent: string) => onEditMessage(msg.id!, newContent)
                    : undefined
                }
                onDelete={msg.id && onDeleteMessage ? () => onDeleteMessage(msg.id!) : undefined}
                onGetCascadeCount={
                  msg.id && onGetCascadeCount ? () => onGetCascadeCount(msg.id!) : undefined
                }
                toolResults={toolResults}
              />
            );
          })}
          {isStreaming && (
            <div data-testid="streaming-indicator" className="flex justify-start mb-4">
              <div className="bg-muted px-4 py-2 rounded-lg border border-border">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse" />
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse delay-100" />
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse delay-200" />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
    </ScrollArea>
  );
}
