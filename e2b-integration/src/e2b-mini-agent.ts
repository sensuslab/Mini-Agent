/**
 * E2B Mini-Agent Sandbox Integration
 *
 * This module provides an AI-invokable function for creating and bootstrapping
 * E2B sandbox sessions pre-configured to run the MiniMax Mini-Agent.
 */

import { Sandbox } from '@e2b/code-interpreter';
import {
  CreateE2BMiniAgentSandboxParams,
  CreateE2BMiniAgentSandboxResult,
  ErrorCode,
  E2BError,
  MiniAgentMetadata,
} from './types';

/**
 * Default configuration values
 */
const DEFAULTS = {
  TIMEOUT_MS: 15 * 60 * 1000, // 15 minutes
  WORKSPACE_DIR: '/home/user/workspace',
  MINIMAX_API_BASE: 'https://api.minimax.io/anthropic',
  MODEL: 'MiniMax-M2',
  MAX_STEPS: 100,
  MINI_AGENT_REPO: 'https://github.com/MiniMax-AI/Mini-Agent.git',
};

/**
 * Helper function to execute commands in the sandbox and capture output
 */
async function executeCommand(
  sandbox: Sandbox,
  command: string,
  description: string
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  console.log(`[E2B] Executing: ${description}`);
  console.log(`[E2B] Command: ${command}`);

  const result = await sandbox.runCode(command);

  const stdout = result.text || '';
  const stderr = result.error?.value || '';
  const exitCode = result.error ? 1 : 0;

  if (exitCode !== 0) {
    console.error(`[E2B] Command failed with exit code ${exitCode}`);
    console.error(`[E2B] stderr: ${stderr}`);
  } else {
    console.log(`[E2B] Success: ${description}`);
  }

  return { stdout, stderr, exitCode };
}

/**
 * Install uv package manager in the sandbox
 */
async function installUv(sandbox: Sandbox): Promise<void> {
  const uvInstallScript = `
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="$HOME/.local/bin:$PATH"
    uv --version
  `;

  const result = await executeCommand(
    sandbox,
    uvInstallScript,
    'Install uv package manager'
  );

  if (result.exitCode !== 0) {
    throw {
      code: ErrorCode.UV_INSTALL_FAILED,
      message: 'Failed to install uv package manager',
      details: { stderr: result.stderr },
    } as E2BError;
  }
}

/**
 * Install Mini-Agent using uv in the sandbox
 */
async function installMiniAgent(sandbox: Sandbox): Promise<void> {
  // Use pipx for installation as per Mini-Agent README quick-start mode
  const installScript = `
    export PATH="$HOME/.local/bin:$PATH"

    # Install pipx if not available
    python3 -m pip install --user pipx
    python3 -m pipx ensurepath
    export PATH="$HOME/.local/bin:$PATH"

    # Install Mini-Agent from GitHub
    pipx install git+${DEFAULTS.MINI_AGENT_REPO}

    # Verify installation
    mini-agent --version
  `;

  const result = await executeCommand(
    sandbox,
    installScript,
    'Install Mini-Agent via pipx'
  );

  if (result.exitCode !== 0) {
    throw {
      code: ErrorCode.MINI_AGENT_INSTALL_FAILED,
      message: 'Failed to install Mini-Agent',
      details: { stderr: result.stderr },
    } as E2BError;
  }
}

/**
 * Configure Mini-Agent with MiniMax API credentials
 */
async function configureMiniAgent(
  sandbox: Sandbox,
  apiKey: string,
  apiBase: string,
  model: string
): Promise<string> {
  const configDir = '$HOME/.mini-agent/config';
  const configPath = `${configDir}/config.yaml`;

  // Create config directory and file
  const configContent = `api_key: "${apiKey}"
api_base: "${apiBase}"
model: "${model}"
max_steps: ${DEFAULTS.MAX_STEPS}
`;

  const configScript = `
    mkdir -p ${configDir}
    cat > ${configPath} << 'EOF'
${configContent}
EOF

    # Also copy skills from installation
    export PATH="$HOME/.local/bin:$PATH"
    MINI_AGENT_INSTALL_PATH=$(python3 -c "import mini_agent; import os; print(os.path.dirname(mini_agent.__file__))")

    if [ -d "$MINI_AGENT_INSTALL_PATH/skills" ]; then
      cp -r "$MINI_AGENT_INSTALL_PATH/skills" ${configDir}/
    fi

    if [ -d "$MINI_AGENT_INSTALL_PATH/config" ]; then
      cp -r "$MINI_AGENT_INSTALL_PATH/config/mcp.json" ${configDir}/ 2>/dev/null || true
    fi

    echo "Config created at: ${configPath}"
    cat ${configPath}
  `;

  const result = await executeCommand(
    sandbox,
    configScript,
    'Configure Mini-Agent with MiniMax credentials'
  );

  if (result.exitCode !== 0) {
    throw {
      code: ErrorCode.MINI_AGENT_CONFIG_FAILED,
      message: 'Failed to configure Mini-Agent',
      details: { stderr: result.stderr },
    } as E2BError;
  }

  return configPath.replace('$HOME', '/home/user');
}

/**
 * Start Mini-Agent process in the sandbox
 */
async function startMiniAgent(
  sandbox: Sandbox,
  workspaceDir: string
): Promise<string> {
  // Create workspace directory
  await executeCommand(
    sandbox,
    `mkdir -p ${workspaceDir}`,
    'Create workspace directory'
  );

  // Start Mini-Agent in background mode and capture initial output
  const startScript = `
    export PATH="$HOME/.local/bin:$PATH"
    cd ${workspaceDir}

    # Start mini-agent with a simple greeting to verify it works
    echo "Hello, I'm ready to help!" | timeout 5s mini-agent --workspace ${workspaceDir} 2>&1 || true
  `;

  const result = await executeCommand(
    sandbox,
    startScript,
    'Test Mini-Agent startup'
  );

  // We use timeout, so exit code might be non-zero, but we check the output
  if (result.stdout.includes('error') || result.stderr.includes('Error')) {
    throw {
      code: ErrorCode.MINI_AGENT_START_FAILED,
      message: 'Failed to start Mini-Agent',
      details: { stderr: result.stderr, stdout: result.stdout },
    } as E2BError;
  }

  return result.stdout.slice(0, 500); // Truncate to 500 chars
}

/**
 * Create an E2B sandbox session pre-configured to run Mini-Agent
 *
 * This is the main AI-invokable function for LLM tool/function calling.
 *
 * @param params - Configuration parameters for sandbox and Mini-Agent
 * @returns Result object with sandbox ID, Mini-Agent metadata, and any errors
 *
 * @example
 * ```typescript
 * const result = await createE2BMiniAgentSandboxSession({
 *   sessionLabel: 'user-123-conv-456',
 *   timeoutMs: 900000, // 15 minutes
 *   prepareOnly: false,
 *   workspaceDir: '/home/user/workspace',
 * });
 *
 * if (result.success) {
 *   console.log(`Sandbox created: ${result.sandboxId}`);
 *   console.log(`Mini-Agent installed: ${result.miniAgent.installed}`);
 * }
 * ```
 */
export async function createE2BMiniAgentSandboxSession(
  params: CreateE2BMiniAgentSandboxParams
): Promise<CreateE2BMiniAgentSandboxResult> {
  const {
    sessionLabel,
    timeoutMs = DEFAULTS.TIMEOUT_MS,
    prepareOnly = false,
    workspaceDir = DEFAULTS.WORKSPACE_DIR,
    miniAgentConfig = {},
  } = params;

  console.log(`[E2B] Creating Mini-Agent sandbox session: ${sessionLabel}`);

  // Initialize result object
  const result: CreateE2BMiniAgentSandboxResult = {
    success: false,
    timeoutMs,
    miniAgent: {
      installed: false,
      quickStartMode: true,
      processStarted: false,
    },
  };

  let sandbox: Sandbox | null = null;

  try {
    // 1. Validate E2B API key
    const e2bApiKey = process.env.E2B_API_KEY;
    if (!e2bApiKey) {
      throw {
        code: ErrorCode.E2B_API_KEY_MISSING,
        message: 'E2B_API_KEY environment variable is required',
        details: { env: 'E2B_API_KEY' },
      } as E2BError;
    }

    // 2. Validate MiniMax API key
    const minimaxApiKey = miniAgentConfig.apiKey || process.env.MINIMAX_API_KEY;
    if (!minimaxApiKey) {
      throw {
        code: ErrorCode.MINIMAX_API_KEY_MISSING,
        message: 'MINIMAX_API_KEY environment variable or miniAgentConfig.apiKey is required',
        details: { env: 'MINIMAX_API_KEY' },
      } as E2BError;
    }

    const minimaxApiBase =
      miniAgentConfig.apiBase || process.env.MINIMAX_API_BASE || DEFAULTS.MINIMAX_API_BASE;
    const model = miniAgentConfig.model || DEFAULTS.MODEL;

    // 3. Create E2B sandbox
    console.log('[E2B] Creating sandbox...');
    try {
      sandbox = await Sandbox.create({
        apiKey: e2bApiKey,
        timeoutMs,
        metadata: {
          sessionLabel,
          purpose: 'mini-agent-execution',
        },
      });

      result.sandboxId = sandbox.sandboxId;
      console.log(`[E2B] Sandbox created: ${sandbox.sandboxId}`);
    } catch (error) {
      throw {
        code: ErrorCode.E2B_SANDBOX_CREATE_FAILED,
        message: 'Failed to create E2B sandbox',
        details: error,
      } as E2BError;
    }

    // 4. Install uv package manager
    await installUv(sandbox);

    // 5. Install Mini-Agent
    await installMiniAgent(sandbox);
    result.miniAgent.installed = true;

    // 6. Configure Mini-Agent
    const configPath = await configureMiniAgent(
      sandbox,
      minimaxApiKey,
      minimaxApiBase,
      model
    );
    result.miniAgent.configPath = configPath;
    result.miniAgent.workspaceDir = workspaceDir;

    // 7. Optionally start Mini-Agent process
    if (!prepareOnly) {
      const initialLogs = await startMiniAgent(sandbox, workspaceDir);
      result.miniAgent.processStarted = true;
      result.miniAgent.initialLogs = initialLogs;
    }

    // 8. Success!
    result.success = true;
    console.log(`[E2B] Mini-Agent sandbox session ready: ${sessionLabel}`);

    return result;
  } catch (error) {
    // Handle errors
    const e2bError = error as E2BError;

    // Sanitize error message to avoid leaking secrets
    let sanitizedMessage = e2bError.message || 'Unknown error occurred';
    let sanitizedDetails = e2bError.details;

    // Remove any potential API keys from error details
    if (typeof sanitizedDetails === 'string') {
      sanitizedDetails = sanitizedDetails.replace(/api[_-]?key[:\s]+[^\s]+/gi, 'api_key: [REDACTED]');
    }

    result.error = {
      code: e2bError.code || ErrorCode.UNKNOWN_ERROR,
      message: sanitizedMessage,
      details: sanitizedDetails,
    };

    console.error(`[E2B] Error: ${result.error.code} - ${result.error.message}`);

    return result;
  }
  // Note: Sandbox is NOT closed here - it remains running for further use
}

/**
 * Helper function to execute additional commands in an existing sandbox
 *
 * Note: To execute commands in an existing sandbox, you need to keep a reference
 * to the Sandbox object returned during creation. The E2B SDK Sandbox.create()
 * creates a NEW sandbox, not reconnect to an existing one.
 *
 * For now, this is left as a placeholder. In production, you would:
 * 1. Store the Sandbox object instance in memory or a session store
 * 2. Use that instance to call runCode() for subsequent commands
 * 3. Or extend createE2BMiniAgentSandboxSession to return the Sandbox instance
 *
 * @param sandboxId - The sandbox ID (for reference/logging only)
 * @param command - Shell command to execute
 * @returns Command output
 */
export async function executeInSandbox(
  sandboxId: string,
  command: string
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  // Note: This is a simplified placeholder implementation
  // In production, you would need to maintain Sandbox instances
  throw new Error(
    'executeInSandbox: To execute commands in an existing sandbox, ' +
    'you must keep the Sandbox object reference from createE2BMiniAgentSandboxSession. ' +
    'Consider modifying the function to return the Sandbox instance or storing it in a session manager.'
  );
}
