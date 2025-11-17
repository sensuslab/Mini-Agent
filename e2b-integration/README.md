# E2B Mini-Agent Sandbox Integration

A production-ready TypeScript module for programmatically creating and initializing **E2B Sandbox sessions** pre-configured to run the **MiniMax Mini-Agent** project.

This integration is designed for **LLM orchestration** and **AI function calling** scenarios, enabling AI agents to dynamically spawn isolated execution environments for task automation.

## Features

- **🚀 One-function deployment**: Create fully-configured Mini-Agent sandboxes with a single function call
- **🔐 Secure by default**: API keys read from environment variables, never hardcoded
- **📦 Production-ready**: Comprehensive error handling, logging, and structured results
- **🤖 LLM-optimized**: Designed for OpenAI function calling, Anthropic tool use, and similar frameworks
- **⚡ Fast bootstrap**: Automated installation of uv, pipx, and Mini-Agent
- **🎯 Type-safe**: Full TypeScript support with detailed type definitions
- **📊 Structured results**: Returns sandbox ID, readiness metadata, and detailed error codes

## Installation

```bash
cd e2b-integration
npm install
```

## Prerequisites

1. **E2B API Key**: Sign up at [e2b.dev](https://e2b.dev) and get your API key
2. **MiniMax API Key**: Get your API key from [MiniMax Platform](https://platform.minimax.io)

## Quick Start

### 1. Set up environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```bash
# Required: E2B API key for sandbox creation
E2B_API_KEY=your_e2b_api_key_here

# Required: MiniMax API credentials for Mini-Agent
MINIMAX_API_KEY=your_minimax_api_key_here

# Optional: MiniMax API base URL (defaults to overseas platform)
MINIMAX_API_BASE=https://api.minimax.io/anthropic
# For domestic China platform, use: https://api.minimaxi.com/anthropic
```

### 2. Build the TypeScript code

```bash
npm run build
```

### 3. Run the example

```bash
node dist/examples/usage.js
```

## Usage

### Basic Example

```typescript
import { createE2BMiniAgentSandboxSession } from 'mini-agent-e2b-integration';

async function main() {
  // Create a sandbox with Mini-Agent installed and started
  const result = await createE2BMiniAgentSandboxSession({
    sessionLabel: 'user-123-task-456',
    timeoutMs: 15 * 60 * 1000, // 15 minutes
    prepareOnly: false, // Start the agent
    workspaceDir: '/home/user/workspace',
  });

  if (result.success) {
    console.log(`Sandbox created: ${result.sandboxId}`);
    console.log(`Mini-Agent installed: ${result.miniAgent.installed}`);
    console.log(`Mini-Agent started: ${result.miniAgent.processStarted}`);
  } else {
    console.error(`Error: ${result.error?.code} - ${result.error?.message}`);
  }
}
```

### LLM Function Calling Example

#### OpenAI Function Calling

```typescript
import OpenAI from 'openai';
import { createE2BMiniAgentSandboxSession } from 'mini-agent-e2b-integration';
import { openAIFunctionDefinition } from './examples/llm-tool-registration';

const openai = new OpenAI();

const response = await openai.chat.completions.create({
  model: 'gpt-4-turbo',
  messages: [
    { role: 'user', content: 'Create a sandbox to analyze my code' }
  ],
  tools: [openAIFunctionDefinition],
  tool_choice: 'auto',
});

// Handle function call
const toolCall = response.choices[0].message.tool_calls?.[0];
if (toolCall?.function.name === 'create_e2b_mini_agent_sandbox_session') {
  const args = JSON.parse(toolCall.function.arguments);
  const result = await createE2BMiniAgentSandboxSession(args);
  // Use result.sandboxId for further operations
}
```

#### Anthropic Tool Use

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { createE2BMiniAgentSandboxSession } from 'mini-agent-e2b-integration';
import { anthropicToolDefinition } from './examples/llm-tool-registration';

const anthropic = new Anthropic();

const response = await anthropic.messages.create({
  model: 'claude-3-5-sonnet-20241022',
  max_tokens: 1024,
  tools: [anthropicToolDefinition],
  messages: [
    { role: 'user', content: 'Set up a Mini-Agent sandbox' }
  ],
});

// Handle tool use
const toolUse = response.content.find((block) => block.type === 'tool_use');
if (toolUse?.name === 'create_e2b_mini_agent_sandbox_session') {
  const result = await createE2BMiniAgentSandboxSession(toolUse.input);
  // Use result.sandboxId for further operations
}
```

## API Reference

### `createE2BMiniAgentSandboxSession(params)`

Creates and initializes an E2B sandbox with Mini-Agent pre-installed and configured.

**Parameters:**

```typescript
interface CreateE2BMiniAgentSandboxParams {
  sessionLabel: string;          // Required: Logical label for the session
  timeoutMs?: number;             // Optional: Sandbox lifetime (default: 900000 / 15 min)
  prepareOnly?: boolean;          // Optional: Only install, don't start (default: false)
  workspaceDir?: string;          // Optional: Workspace path (default: /home/user/workspace)
  miniAgentConfig?: {
    apiKey?: string;              // Optional: Override MINIMAX_API_KEY env var
    apiBase?: string;             // Optional: Override MINIMAX_API_BASE env var
    model?: string;               // Optional: Model name (default: MiniMax-M2)
  };
}
```

**Returns:**

```typescript
interface CreateE2BMiniAgentSandboxResult {
  success: boolean;
  sandboxId?: string;             // E2B sandbox ID for reconnection
  sandboxUrl?: string;            // Sandbox URL (if available)
  timeoutMs: number;              // Effective timeout used
  miniAgent: {
    installed: boolean;           // Whether Mini-Agent was installed
    configPath?: string;          // Path to config file
    quickStartMode: boolean;      // Installation mode used
    workspaceDir?: string;        // Workspace directory
    processStarted: boolean;      // Whether agent process was started
    initialLogs?: string;         // Initial output logs
  };
  error?: {
    code: string;                 // Error code (e.g., E2B_API_KEY_MISSING)
    message: string;              // Human-readable message
    details?: any;                // Additional error context
  };
}
```

### `executeInSandbox(sandboxId, command)`

Execute additional commands in an existing sandbox.

**Parameters:**
- `sandboxId`: The sandbox ID from `createE2BMiniAgentSandboxSession`
- `command`: Shell command to execute

**Returns:**
```typescript
{
  stdout: string;
  stderr: string;
  exitCode: number;
}
```

## Error Codes

The function returns structured error codes for programmatic handling:

| Error Code | Description |
|-----------|-------------|
| `E2B_API_KEY_MISSING` | E2B_API_KEY environment variable not set |
| `MINIMAX_API_KEY_MISSING` | MINIMAX_API_KEY not set and not provided in config |
| `E2B_SANDBOX_CREATE_FAILED` | Failed to create E2B sandbox |
| `UV_INSTALL_FAILED` | Failed to install uv package manager |
| `MINI_AGENT_INSTALL_FAILED` | Failed to install Mini-Agent |
| `MINI_AGENT_CONFIG_FAILED` | Failed to configure Mini-Agent |
| `MINI_AGENT_START_FAILED` | Failed to start Mini-Agent process |
| `NETWORK_ERROR` | Network connectivity issue |
| `UNKNOWN_ERROR` | Unclassified error |

## Project Structure

```
e2b-integration/
├── src/
│   ├── types.ts                 # TypeScript type definitions
│   ├── e2b-mini-agent.ts        # Main implementation
│   └── index.ts                 # Public API exports
├── examples/
│   ├── usage.ts                 # Basic usage example
│   └── llm-tool-registration.ts # LLM integration examples
├── dist/                        # Compiled JavaScript (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## Development

### Build

```bash
npm run build
```

### Watch mode (auto-rebuild on changes)

```bash
npm run dev
```

### Run examples

```bash
# Basic usage example
node dist/examples/usage.js

# LLM tool registration example
node dist/examples/llm-tool-registration.js
```

## How It Works

When you call `createE2BMiniAgentSandboxSession`, the function:

1. **Validates environment**: Checks for E2B and MiniMax API keys
2. **Creates E2B sandbox**: Spins up a new isolated Linux environment
3. **Installs uv**: Installs the uv package manager (required by Mini-Agent)
4. **Installs Mini-Agent**: Uses pipx to install from GitHub
5. **Configures Mini-Agent**: Creates `~/.mini-agent/config/config.yaml` with your API credentials
6. **Starts agent** (optional): Launches Mini-Agent process if `prepareOnly: false`
7. **Returns metadata**: Provides sandbox ID and readiness info for further operations

The sandbox remains running and accessible via the returned `sandboxId` until the timeout expires or you explicitly terminate it.

## Security Considerations

- **API keys are never logged or included in error messages**: Secrets are automatically redacted
- **Environment-based configuration**: All credentials read from environment variables
- **Isolated execution**: Each sandbox runs in an isolated container
- **Timeout protection**: Sandboxes automatically terminate after the specified timeout

## References

- [E2B Documentation](https://e2b.dev/docs)
- [E2B Code Interpreter SDK](https://github.com/e2b-dev/code-interpreter)
- [Mini-Agent Repository](https://github.com/MiniMax-AI/Mini-Agent)
- [MiniMax Platform](https://platform.minimax.io)

## License

MIT License - see parent project for details.

## Contributing

Issues and pull requests are welcome! Please see the parent Mini-Agent project's contributing guidelines.

---

**Need help?** Check the [examples/](./examples) directory for detailed usage patterns and LLM integration examples.
