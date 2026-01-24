import type { ToolCall } from '@/types/tools';

export interface Conversation {
  id: string;
  userId: string;
  name: string;
  lastModified: number;
  pinned: boolean;
  enabledTools?: Record<string, string[]>;
}

export interface MessageExtra {
  reasoning_content?: string;
  tool_calls?: ToolCall[];
  tool_execution_state?: Record<string, 'executing' | 'completed' | 'error'>;
  [key: string]: unknown;
}

export interface Message {
  id: string;
  convId: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  tool_call_id?: string;
  extra?: MessageExtra;
  timings?: {
    predicted_per_second?: number;
    predicted_ms?: number;
    [key: string]: unknown;
  };
  model?: string;
  createdAt: number;
}

export interface UserSettings {
  userId: string;
  settings: string; // JSON stringified Settings object
  lastModified: number;
}
