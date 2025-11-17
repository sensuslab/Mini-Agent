# E2B Sandbox Integration for Mini-Agent

## Overview

The E2B integration provides a production-ready **AI-invokable function** for programmatically creating and bootstrapping isolated execution environments (sandboxes) pre-configured to run Mini-Agent instances.

This is designed for **LLM orchestration**, **multi-agent systems**, and **AI function calling** scenarios where AI agents need to dynamically spawn isolated environments for task execution.

## What is E2B?

[E2B (Environment-to-Business)](https://e2b.dev) provides secure, isolated cloud sandboxes optimized for code execution and AI agent workloads. Each sandbox is a containerized Linux environment with:

- Full internet access
- Persistent filesystem during session
- Configurable timeouts
- Isolated from host and other sandboxes

## Use Cases

### 1. **Multi-User AI Agent Platform**

Spin up isolated Mini-Agent instances for each user or conversation:

```typescript
const userSandbox = await createE2BMiniAgentSandboxSession({
  sessionLabel: `user-${userId}-conversation-${conversationId}`,
  timeoutMs: 30 * 60 * 1000, // 30 minutes
});

// userSandbox.sandboxId can be stored in session state
// for later interaction
```

### 2. **Agent-as-a-Service**

Build an API that provides Mini-Agent execution on-demand:

```typescript
// POST /api/agent/create
async function createAgentSession(req, res) {
  const result = await createE2BMiniAgentSandboxSession({
    sessionLabel: req.body.sessionId,
    timeoutMs: req.body.timeout || 15 * 60 * 1000,
  });

  if (result.success) {
    return res.json({
      sandboxId: result.sandboxId,
      status: 'ready',
      workspace: result.miniAgent.workspaceDir,
    });
  } else {
    return res.status(500).json({ error: result.error });
  }
}
```

### 3. **LLM Tool Calling**

Integrate as a tool/function in OpenAI, Anthropic, or other LLM frameworks:

```typescript
// OpenAI function calling
const tools = [
  {
    type: 'function',
    function: {
      name: 'create_e2b_mini_agent_sandbox_session',
      description: 'Create an isolated Mini-Agent instance for task execution',
      parameters: {
        type: 'object',
        properties: {
          sessionLabel: { type: 'string' },
          timeoutMs: { type: 'integer', default: 900000 },
        },
        required: ['sessionLabel'],
      },
    },
  },
];

// When LLM calls the function:
if (toolCall.function.name === 'create_e2b_mini_agent_sandbox_session') {
  const result = await createE2BMiniAgentSandboxSession(
    JSON.parse(toolCall.function.arguments)
  );
  // Return result to LLM
}
```

### 4. **CI/CD and Testing**

Create ephemeral Mini-Agent instances for integration testing:

```typescript
describe('Mini-Agent E2E Tests', () => {
  let sandbox;

  beforeEach(async () => {
    const result = await createE2BMiniAgentSandboxSession({
      sessionLabel: `test-${Date.now()}`,
      timeoutMs: 5 * 60 * 1000, // 5 minutes for tests
      prepareOnly: true, // Don't start the agent yet
    });
    expect(result.success).toBe(true);
    sandbox = result;
  });

  it('should execute tasks successfully', async () => {
    // Test Mini-Agent functionality
  });
});
```

## Architecture

### Flow Diagram

```
┌─────────────┐
│   Your App  │
│  (TypeScript)│
└──────┬──────┘
       │ 1. Call createE2BMiniAgentSandboxSession()
       │
       ▼
┌──────────────────────────────────────────────┐
│  E2B Integration Function                   │
│  (/e2b-integration/src/e2b-mini-agent.ts)   │
└──────┬───────────────────────────────────────┘
       │
       │ 2. Create E2B Sandbox via SDK
       ▼
┌──────────────────────────────────────────────┐
│        E2B Cloud Infrastructure              │
│  ┌────────────────────────────────────────┐ │
│  │  Isolated Linux Container              │ │
│  │                                        │ │
│  │  3. Install uv package manager        │ │
│  │  4. Install pipx                      │ │
│  │  5. Install Mini-Agent from GitHub    │ │
│  │  6. Configure ~/.mini-agent/config/   │ │
│  │     config.yaml with MiniMax API keys │ │
│  │  7. (Optional) Start mini-agent CLI   │ │
│  │                                        │ │
│  └────────────────────────────────────────┘ │
└──────┬───────────────────────────────────────┘
       │
       │ 8. Return sandbox metadata
       ▼
┌──────────────────────────────────────────────┐
│  Result Object                               │
│  {                                           │
│    success: true,                            │
│    sandboxId: "sb-xxx",                      │
│    miniAgent: {                              │
│      installed: true,                        │
│      configPath: "~/.mini-agent/config/...", │
│      processStarted: true                    │
│    }                                         │
│  }                                           │
└──────────────────────────────────────────────┘
```

### Key Components

1. **`createE2BMiniAgentSandboxSession()`** (`e2b-integration/src/e2b-mini-agent.ts:293`)
   - Main entry point
   - Validates API keys
   - Creates E2B sandbox
   - Orchestrates Mini-Agent installation
   - Returns structured result

2. **Helper Functions**
   - `executeCommand()` - Runs shell commands in sandbox
   - `installUv()` - Installs uv package manager
   - `installMiniAgent()` - Installs Mini-Agent via pipx
   - `configureMiniAgent()` - Creates config files
   - `startMiniAgent()` - Launches Mini-Agent process

3. **Type Definitions** (`e2b-integration/src/types.ts`)
   - `CreateE2BMiniAgentSandboxParams` - Input parameters
   - `CreateE2BMiniAgentSandboxResult` - Return type
   - `ErrorCode` - Enum of error codes

## Installation Workflow

When you call the function, it performs these steps inside the E2B sandbox:

### Step 1: Install uv

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
uv --version
```

### Step 2: Install pipx and Mini-Agent

```bash
python3 -m pip install --user pipx
python3 -m pipx ensurepath
export PATH="$HOME/.local/bin:$PATH"
pipx install git+https://github.com/MiniMax-AI/Mini-Agent.git
mini-agent --version
```

### Step 3: Configure Mini-Agent

Creates `~/.mini-agent/config/config.yaml`:

```yaml
api_key: "YOUR_MINIMAX_API_KEY"
api_base: "https://api.minimax.io/anthropic"
model: "MiniMax-M2"
max_steps: 100
```

Also copies skills and MCP configuration from the Mini-Agent installation.

### Step 4: (Optional) Start Mini-Agent

If `prepareOnly: false`:

```bash
cd /home/user/workspace
mini-agent --workspace /home/user/workspace
```

## Configuration

### Required Environment Variables

```bash
# E2B API Key - Get from https://e2b.dev
E2B_API_KEY=your_e2b_api_key

# MiniMax API Key - Get from https://platform.minimax.io
MINIMAX_API_KEY=your_minimax_api_key
```

### Optional Environment Variables

```bash
# MiniMax API Base URL (defaults to overseas platform)
MINIMAX_API_BASE=https://api.minimax.io/anthropic
# Or for domestic China:
# MINIMAX_API_BASE=https://api.minimaxi.com/anthropic
```

### Function Parameters

```typescript
interface CreateE2BMiniAgentSandboxParams {
  sessionLabel: string;          // Required: Logical identifier
  timeoutMs?: number;             // Optional: Sandbox lifetime (default: 900000 / 15 min)
  prepareOnly?: boolean;          // Optional: Only install, don't start (default: false)
  workspaceDir?: string;          // Optional: Workspace path (default: /home/user/workspace)
  miniAgentConfig?: {
    apiKey?: string;              // Optional: Override MINIMAX_API_KEY
    apiBase?: string;             // Optional: Override MINIMAX_API_BASE
    model?: string;               // Optional: Model name (default: MiniMax-M2)
  };
}
```

## Error Handling

The function returns structured errors for programmatic handling:

```typescript
if (!result.success) {
  switch (result.error?.code) {
    case ErrorCode.E2B_API_KEY_MISSING:
      console.error('E2B API key not configured');
      break;
    case ErrorCode.MINIMAX_API_KEY_MISSING:
      console.error('MiniMax API key not configured');
      break;
    case ErrorCode.E2B_SANDBOX_CREATE_FAILED:
      console.error('Failed to create sandbox:', result.error.details);
      break;
    case ErrorCode.MINI_AGENT_INSTALL_FAILED:
      console.error('Failed to install Mini-Agent:', result.error.details);
      break;
    // ... handle other error codes
  }
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `E2B_API_KEY_MISSING` | E2B_API_KEY environment variable not set |
| `MINIMAX_API_KEY_MISSING` | MINIMAX_API_KEY not set and not provided in config |
| `E2B_SANDBOX_CREATE_FAILED` | Failed to create E2B sandbox |
| `UV_INSTALL_FAILED` | Failed to install uv package manager |
| `MINI_AGENT_INSTALL_FAILED` | Failed to install Mini-Agent |
| `MINI_AGENT_CONFIG_FAILED` | Failed to configure Mini-Agent |
| `MINI_AGENT_START_FAILED` | Failed to start Mini-Agent process |
| `NETWORK_ERROR` | Network connectivity issue |
| `UNKNOWN_ERROR` | Unclassified error |

## Security Considerations

### API Key Protection

- ✅ API keys read from environment variables only
- ✅ Keys never hardcoded in source code
- ✅ Keys automatically redacted from error messages and logs
- ✅ Sensitive data sanitized before returning to caller

### Sandbox Isolation

- ✅ Each sandbox runs in an isolated container
- ✅ Sandboxes have network access but are isolated from each other
- ✅ Automatic cleanup after timeout expires
- ✅ No persistent state between sandbox instances

### Best Practices

1. **Rotate API keys regularly**
2. **Use short timeouts** for production workloads (default 15 min is reasonable)
3. **Implement rate limiting** if exposing as an API
4. **Monitor sandbox creation** for unusual patterns
5. **Store sandbox IDs securely** if needed for session management
6. **Never log or expose E2B or MiniMax API keys**

## Performance Considerations

### Sandbox Creation Time

Typical timing breakdown:

- E2B sandbox creation: **~5-10 seconds**
- uv installation: **~5 seconds**
- Mini-Agent installation via pipx: **~10-20 seconds**
- Configuration: **~1 second**
- Total: **~20-40 seconds**

### Optimization Tips

1. **Use `prepareOnly: true`** if you don't need the agent started immediately
2. **Reuse sandboxes** when possible (by keeping the Sandbox object reference)
3. **Pool sandboxes** for high-traffic scenarios (create in advance, assign on demand)
4. **Set appropriate timeouts** to avoid wasted resources

## Troubleshooting

### Issue: Sandbox creation fails with network error

**Solution**: Check internet connectivity and E2B service status

### Issue: Mini-Agent installation fails

**Solution**: Verify GitHub is accessible from E2B sandbox network

### Issue: Configuration fails

**Solution**: Ensure MINIMAX_API_KEY is set and valid

### Issue: Agent starts but doesn't respond

**Solution**: Check `result.miniAgent.initialLogs` for startup errors

### Issue: TypeScript compilation errors

**Solution**: Run `npm install` and `npm run build` in `e2b-integration/`

## Development

### Project Structure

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
├── .env.example
├── .gitignore
└── README.md
```

### Building from Source

```bash
cd e2b-integration

# Install dependencies
npm install

# Build TypeScript to JavaScript
npm run build

# Watch mode (auto-rebuild on changes)
npm run dev
```

### Running Examples

```bash
# Set up environment variables first
cp .env.example .env
# Edit .env with your API keys

# Build
npm run build

# Run basic usage example
node dist/examples/usage.js

# Run LLM tool registration example
node dist/examples/llm-tool-registration.js
```

## References

- [E2B Documentation](https://e2b.dev/docs)
- [E2B Code Interpreter SDK (GitHub)](https://github.com/e2b-dev/code-interpreter)
- [Mini-Agent Repository](https://github.com/MiniMax-AI/Mini-Agent)
- [MiniMax Platform Documentation](https://platform.minimax.io/document)

## Contributing

Contributions are welcome! Please:

1. Follow the existing code style
2. Add tests for new functionality
3. Update documentation
4. Submit a pull request

## License

MIT License - See the parent Mini-Agent project LICENSE file.

---

For detailed API documentation and examples, see [`e2b-integration/README.md`](../e2b-integration/README.md).
