/**
 * TypeScript types and interfaces for E2B Mini-Agent sandbox integration
 */

/**
 * Configuration for Mini-Agent inside the sandbox
 */
export interface MiniAgentConfig {
  /** MiniMax API key - read from environment if not provided */
  apiKey?: string;
  /** MiniMax API base URL (e.g., https://api.minimax.io/anthropic) */
  apiBase?: string;
  /** Model name to use (default: MiniMax-M2) */
  model?: string;
  /** Maximum execution steps (default: 100) */
  maxSteps?: number;
}

/**
 * Parameters for creating an E2B Mini-Agent sandbox session
 */
export interface CreateE2BMiniAgentSandboxParams {
  /** Logical label for this sandbox/session (e.g., user or conversation ID) */
  sessionLabel: string;
  /** Requested sandbox lifetime in milliseconds (default: 15 minutes) */
  timeoutMs?: number;
  /** If true, install and configure Mini-Agent but do not start the agent process */
  prepareOnly?: boolean;
  /** Workspace directory path inside the sandbox for Mini-Agent to use */
  workspaceDir?: string;
  /** Mini-Agent configuration */
  miniAgentConfig?: MiniAgentConfig;
}

/**
 * Mini-Agent readiness metadata
 */
export interface MiniAgentMetadata {
  /** Whether Mini-Agent was successfully installed */
  installed: boolean;
  /** Path to the config file created */
  configPath?: string;
  /** Whether quick-start mode was used (true) or dev mode (false) */
  quickStartMode: boolean;
  /** Workspace directory path */
  workspaceDir?: string;
  /** Whether the Mini-Agent process was started */
  processStarted: boolean;
  /** Initial logs from the agent (truncated) */
  initialLogs?: string;
}

/**
 * Structured error details
 */
export interface E2BError {
  /** Error code for programmatic handling */
  code: string;
  /** Human-readable error message */
  message: string;
  /** Additional error details (optional) */
  details?: unknown;
}

/**
 * Result returned by the E2B Mini-Agent sandbox creation function
 */
export interface CreateE2BMiniAgentSandboxResult {
  /** Whether the operation was successful */
  success: boolean;
  /** Sandbox ID/handle returned by E2B SDK */
  sandboxId?: string;
  /** Sandbox URL for debugging/CLI attach (if available) */
  sandboxUrl?: string;
  /** Effective timeout used (in milliseconds) */
  timeoutMs: number;
  /** Mini-Agent readiness metadata */
  miniAgent: MiniAgentMetadata;
  /** Error details if success is false */
  error?: E2BError;
}

/**
 * Error codes for classification
 */
export enum ErrorCode {
  E2B_API_KEY_MISSING = 'E2B_API_KEY_MISSING',
  MINIMAX_API_KEY_MISSING = 'MINIMAX_API_KEY_MISSING',
  E2B_SANDBOX_CREATE_FAILED = 'E2B_SANDBOX_CREATE_FAILED',
  UV_INSTALL_FAILED = 'UV_INSTALL_FAILED',
  MINI_AGENT_INSTALL_FAILED = 'MINI_AGENT_INSTALL_FAILED',
  MINI_AGENT_CONFIG_FAILED = 'MINI_AGENT_CONFIG_FAILED',
  MINI_AGENT_START_FAILED = 'MINI_AGENT_START_FAILED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}
