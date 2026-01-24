// Tool call from LLM response (matches OpenAI format)
export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
}

// For streaming aggregation by index
export interface ToolCallDelta {
  index: number;
  id?: string;
  type?: 'function';
  function?: {
    name?: string;
    arguments?: string;
  };
}

// Tool definition sent to LLM (OpenAI format)
export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: JSONSchema;
  };
}

// Simplified JSON Schema for tool parameters
export interface JSONSchema {
  type: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  description?: string;
  items?: JSONSchema;
  enum?: string[];
}

// For backend API call
export interface ToolExecutionRequest {
  toolset_id: string;
  method: string;
  arguments: Record<string, unknown>;
}

// From backend API response
export interface ToolExecutionResult {
  result?: unknown;
  error?: string;
}

// Toolset from API (GET /bodhi/v1/toolsets)
export interface ToolsetResponse {
  id: string;
  name: string;
  description: string;
  tools: Array<{
    name: string;
    description: string;
    parameters: JSONSchema;
  }>;
}

// Constants
export const DEFAULT_TOOL_TIMEOUT_MS = 30000;
