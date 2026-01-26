/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { useBodhi } from '@bodhiapp/bodhi-js-react';
import { useChat } from '@/hooks/useChat';
import { usePersistence } from '@/hooks/usePersistence';
import { useToolsets } from '@/hooks/useToolsets';
import { useToolsetSelection } from '@/hooks/useToolsetSelection';
import type { ChatMessage } from '@/hooks/useChat';
import type { ToolsetResponse, AppToolsetConfig } from '@bodhiapp/bodhi-js-react/api';
import { QuotaCleanupError } from '@/types/errors';

interface ChatContextValue {
  messages: ChatMessage[];
  isStreaming: boolean;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  sendMessage: (prompt: string) => Promise<void>;
  retryMessage: (messageIndex: number) => Promise<void>;
  clearMessages: () => void;
  regenerateLastMessage: () => Promise<void>;
  error: string | null;
  models: string[];
  isLoadingModels: boolean;
  loadModels: () => Promise<void>;
  currentConversationId: string | null;
  loadConversation: (id: string) => Promise<void>;
  startNewConversation: () => void;
  isLoadingConversation: boolean;
  highlightedMessageId: string | null;
  scrollToMessage: (messageId: string) => void;
  editMessage: (messageId: string, newContent: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  getMessageCascadeCount: (messageId: string) => Promise<number>;
  toolsets: ToolsetResponse[];
  toolsetTypes: AppToolsetConfig[];
  scopeEnabledMap: Map<string, boolean>;
  isLoadingToolsets: boolean;
  enabledTools: Record<string, string[]>;
  toggleTool: (toolsetId: string, toolName: string) => void;
  toggleToolset: (toolsetId: string) => void;
  getToolsetCheckboxState: (toolsetId: string) => 'checked' | 'unchecked' | 'indeterminate';
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { auth, isAuthenticated } = useBodhi();
  const userId = isAuthenticated ? (auth.user?.sub ?? null) : null;
  const prevAuthRef = useRef(isAuthenticated);

  const chat = useChat();
  const persistence = usePersistence(userId);
  const toolsetsHook = useToolsets();
  const [conversationEnabledTools, setConversationEnabledTools] = useState<
    Record<string, string[]> | undefined
  >(undefined);
  const toolSelection = useToolsetSelection(toolsetsHook.toolsets, conversationEnabledTools);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);
  const [prevStreamingState, setPrevStreamingState] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const scrollToMessage = useCallback((messageId: string) => {
    setHighlightedMessageId(messageId);
    setTimeout(() => setHighlightedMessageId(null), 2000);
  }, []);

  // Fetch toolsets when auth state changes from false to true
  useEffect(() => {
    if (!prevAuthRef.current && isAuthenticated) {
      toolsetsHook.refetch();
    }
    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, toolsetsHook]);

  useEffect(() => {
    if (chat.error) {
      toast.error(chat.error, {
        onDismiss: chat.clearError,
        onAutoClose: chat.clearError,
      });
    }
  }, [chat.error, chat.clearError]);

  const loadConversation = useCallback(
    async (id: string) => {
      setIsLoadingConversation(true);
      const conversation = await persistence.loadConversation(id);
      const messages = await persistence.loadMessages(id);
      chat.setMessages(messages);
      setCurrentConversationId(id);
      setConversationEnabledTools(conversation?.enabledTools);
      setIsLoadingConversation(false);
    },
    [persistence, chat]
  );

  // Clear chat state when user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      chat.clearMessages();
      setCurrentConversationId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // Load user's latest conversation when userId changes
  useEffect(() => {
    const loadLatestConversation = async () => {
      if (!userId) return;

      const conversations = await persistence.listConversations();
      if (conversations.length > 0 && !currentConversationId) {
        const latest = conversations[0];
        await loadConversation(latest.id);
      }
    };
    loadLatestConversation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (prevStreamingState && !chat.isStreaming && currentConversationId) {
      const lastMessage = chat.messages[chat.messages.length - 1];
      if (lastMessage?.role === 'assistant') {
        persistence.saveMessage(
          currentConversationId,
          lastMessage,
          chat.selectedModel,
          toolSelection.enabledTools
        );
      }
    }
    setPrevStreamingState(chat.isStreaming);
  }, [
    chat.isStreaming,
    chat.messages,
    chat.selectedModel,
    currentConversationId,
    persistence,
    prevStreamingState,
    toolSelection.enabledTools,
  ]);

  const handleSendMessage = useCallback(
    async (prompt: string) => {
      let userMessageId: string | undefined;

      // Only persist if authenticated
      if (userId) {
        try {
          if (!currentConversationId && prompt.trim()) {
            const title = persistence.generateConversationTitle(prompt);
            const newId = await persistence.createConversation(title, toolSelection.enabledTools);
            setCurrentConversationId(newId);
            setConversationEnabledTools(toolSelection.enabledTools);
            userMessageId = await persistence.saveMessage(
              newId,
              { role: 'user', content: prompt },
              chat.selectedModel,
              toolSelection.enabledTools
            );
          } else if (currentConversationId) {
            userMessageId = await persistence.saveMessage(
              currentConversationId,
              { role: 'user', content: prompt },
              chat.selectedModel,
              toolSelection.enabledTools
            );
          }
        } catch (error) {
          if (error instanceof QuotaCleanupError) {
            toast.info('Freed up space by removing old conversations');
          }
        }
      }

      const tools = toolSelection.getEnabledToolDefinitions();
      await chat.sendMessage(prompt, tools, toolsetsHook.toolsets);

      // Update the user message with the persisted ID
      if (userMessageId) {
        chat.setMessages(prev =>
          prev.map((msg, index) => {
            // Find the user message we just added (second to last, before assistant)
            if (
              index === prev.length - 2 &&
              msg.role === 'user' &&
              msg.content === prompt &&
              !msg.id
            ) {
              return { ...msg, id: userMessageId };
            }
            return msg;
          })
        );
      }
    },
    [chat, currentConversationId, persistence, userId, toolSelection, toolsetsHook.toolsets]
  );

  const handleRetryMessage = useCallback(
    async (messageIndex: number) => {
      const tools = toolSelection.getEnabledToolDefinitions();
      await chat.retryMessage(messageIndex, tools, toolsetsHook.toolsets);
    },
    [chat, toolSelection, toolsetsHook.toolsets]
  );

  const handleRegenerateLastMessage = useCallback(async () => {
    const tools = toolSelection.getEnabledToolDefinitions();
    await chat.regenerateLastMessage(tools, toolsetsHook.toolsets);
  }, [chat, toolSelection, toolsetsHook.toolsets]);

  const startNewConversation = useCallback(() => {
    chat.clearMessages();
    setCurrentConversationId(null);
    setConversationEnabledTools(toolSelection.enabledTools);
  }, [chat, toolSelection.enabledTools]);

  const editMessage = useCallback(
    async (messageId: string, newContent: string) => {
      if (!currentConversationId) return;

      // Update in database
      await persistence.updateMessage(currentConversationId, messageId, newContent);

      // Update in local state
      chat.setMessages(prev =>
        prev.map(msg => (msg.id === messageId ? { ...msg, content: newContent } : msg))
      );
    },
    [currentConversationId, persistence, chat]
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!currentConversationId) return;

      // Find the index of the message to delete
      const messageIndex = chat.messages.findIndex(msg => msg.id === messageId);
      if (messageIndex === -1) return;

      // Delete from database (cascade)
      await persistence.deleteMessageCascade(currentConversationId, messageId);

      // Update local state - remove this message and all following
      chat.setMessages(prev => prev.slice(0, messageIndex));
    },
    [currentConversationId, persistence, chat]
  );

  const getMessageCascadeCount = useCallback(
    async (messageId: string): Promise<number> => {
      if (!currentConversationId) return 0;
      return persistence.getMessageCascadeCount(currentConversationId, messageId);
    },
    [currentConversationId, persistence]
  );

  const value: ChatContextValue = {
    ...chat,
    sendMessage: handleSendMessage,
    retryMessage: handleRetryMessage,
    regenerateLastMessage: handleRegenerateLastMessage,
    currentConversationId,
    loadConversation,
    startNewConversation,
    isLoadingConversation,
    highlightedMessageId,
    scrollToMessage,
    editMessage,
    deleteMessage,
    getMessageCascadeCount,
    toolsets: toolsetsHook.toolsets,
    toolsetTypes: toolsetsHook.toolsetTypes,
    scopeEnabledMap: toolsetsHook.scopeEnabledMap,
    isLoadingToolsets: toolsetsHook.isLoading,
    enabledTools: toolSelection.enabledTools,
    toggleTool: toolSelection.toggleTool,
    toggleToolset: toolSelection.toggleToolset,
    getToolsetCheckboxState: toolSelection.getToolsetCheckboxState,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChatContext() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
}
