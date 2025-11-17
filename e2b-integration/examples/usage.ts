/**
 * Example: Basic usage of the E2B Mini-Agent sandbox creation function
 *
 * This example demonstrates how to:
 * 1. Create an E2B sandbox
 * 2. Bootstrap Mini-Agent inside it
 * 3. Execute commands in the running sandbox
 */

import {
  createE2BMiniAgentSandboxSession,
} from '../src/index';

async function main() {
  console.log('=== E2B Mini-Agent Sandbox Creation Example ===\n');

  // Example 1: Create a sandbox with Mini-Agent installed and started
  console.log('Example 1: Full setup with agent started');
  const result1 = await createE2BMiniAgentSandboxSession({
    sessionLabel: 'demo-session-001',
    timeoutMs: 15 * 60 * 1000, // 15 minutes
    prepareOnly: false, // Start the agent
    workspaceDir: '/home/user/workspace',
  });

  if (result1.success) {
    console.log('✅ Sandbox created successfully!');
    console.log(`   Sandbox ID: ${result1.sandboxId}`);
    console.log(`   Mini-Agent installed: ${result1.miniAgent.installed}`);
    console.log(`   Mini-Agent started: ${result1.miniAgent.processStarted}`);
    console.log(`   Config path: ${result1.miniAgent.configPath}`);
    console.log(`   Workspace: ${result1.miniAgent.workspaceDir}`);

    if (result1.miniAgent.initialLogs) {
      console.log('\n   Initial logs:');
      console.log(`   ${result1.miniAgent.initialLogs.slice(0, 200)}...`);
    }

    // Note: To execute additional commands in the sandbox, you would need to
    // keep a reference to the Sandbox object or modify the function to return it
  } else {
    console.error('❌ Failed to create sandbox');
    console.error(`   Error code: ${result1.error?.code}`);
    console.error(`   Error message: ${result1.error?.message}`);
  }

  console.log('\n---\n');

  // Example 2: Create a sandbox with Mini-Agent prepared but not started
  console.log('Example 2: Prepare-only mode (agent not started)');
  const result2 = await createE2BMiniAgentSandboxSession({
    sessionLabel: 'demo-session-002',
    timeoutMs: 10 * 60 * 1000, // 10 minutes
    prepareOnly: true, // Only install and configure, don't start
  });

  if (result2.success) {
    console.log('✅ Sandbox prepared successfully!');
    console.log(`   Sandbox ID: ${result2.sandboxId}`);
    console.log(`   Mini-Agent installed: ${result2.miniAgent.installed}`);
    console.log(`   Mini-Agent started: ${result2.miniAgent.processStarted}`);
    console.log('\n   You can now start the agent manually using:');
    console.log(`   mini-agent --workspace ${result2.miniAgent.workspaceDir}`);
  } else {
    console.error('❌ Failed to prepare sandbox');
    console.error(`   Error code: ${result2.error?.code}`);
    console.error(`   Error message: ${result2.error?.message}`);
  }

  console.log('\n=== Example completed ===');
}

// Run the example
if (require.main === module) {
  main().catch((error) => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}
