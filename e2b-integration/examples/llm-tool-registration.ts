/**
 * Example: Registering the E2B Mini-Agent sandbox function as an LLM tool
 *
 * This example shows how to register the function with different LLM frameworks
 * for use in function/tool calling scenarios.
 */

import { createE2BMiniAgentSandboxSession } from '../src/index';

/**
 * OpenAI-style function definition for tool calling
 *
 * Use this with OpenAI's function calling API, compatible frameworks,
 * or any LLM that supports OpenAI-style tool schemas.
 */
export const openAIFunctionDefinition = {
  type: 'function' as const,
  function: {
    name: 'create_e2b_mini_agent_sandbox_session',
    description:
      'Create and initialize an E2B sandbox pre-configured to run the MiniMax Mini-Agent. ' +
      'This function creates a fresh sandbox instance, installs Mini-Agent, configures it ' +
      'with MiniMax API credentials, and optionally starts the agent process. Returns sandbox ' +
      'ID and readiness metadata for further interaction.',
    parameters: {
      type: 'object',
      properties: {
        sessionLabel: {
          type: 'string',
          description:
            'Logical label for this sandbox/session (e.g., user ID, conversation ID, or task ID). ' +
            'Used for logging and monitoring.',
        },
        timeoutMs: {
          type: 'integer',
          description:
            'Requested sandbox lifetime in milliseconds. Default is 900000 (15 minutes). ' +
            'Minimum is 60000 (1 minute). After this timeout, the sandbox will be automatically terminated.',
          default: 900000,
          minimum: 60000,
        },
        prepareOnly: {
          type: 'boolean',
          description:
            'If true, install and configure Mini-Agent but do not start the agent process. ' +
            'If false (default), the agent will be started and ready to accept tasks immediately.',
          default: false,
        },
        workspaceDir: {
          type: 'string',
          description:
            'Workspace directory path inside the sandbox for Mini-Agent to use. ' +
            'This is where Mini-Agent will execute tasks and store files.',
          default: '/home/user/workspace',
        },
      },
      required: ['sessionLabel'],
    },
  },
};

/**
 * Anthropic-style tool definition
 *
 * Use this with Anthropic's Claude API tool use feature.
 */
export const anthropicToolDefinition = {
  name: 'create_e2b_mini_agent_sandbox_session',
  description:
    'Create and initialize an E2B sandbox pre-configured to run the MiniMax Mini-Agent. ' +
    'Returns sandbox ID and Mini-Agent readiness metadata.',
  input_schema: {
    type: 'object',
    properties: {
      sessionLabel: {
        type: 'string',
        description: 'Logical label for this sandbox/session (e.g., user or conversation ID).',
      },
      timeoutMs: {
        type: 'number',
        description: 'Requested sandbox lifetime in milliseconds (default: 900000 / 15 min).',
      },
      prepareOnly: {
        type: 'boolean',
        description:
          'If true, install and configure Mini-Agent but do not start the process (default: false).',
      },
      workspaceDir: {
        type: 'string',
        description:
          'Workspace directory path inside the sandbox for Mini-Agent (default: /home/user/workspace).',
      },
    },
    required: ['sessionLabel'],
  },
};

/**
 * Example: Using with OpenAI SDK
 *
 * This shows how to integrate the function with OpenAI's chat completions API.
 */
export async function exampleOpenAIIntegration() {
  // Note: This is pseudocode - install @openai/openai package separately
  /*
  import OpenAI from 'openai';

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  // Define available tools
  const tools = [openAIFunctionDefinition];

  // Chat with function calling
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      {
        role: 'user',
        content: 'Create a Mini-Agent sandbox for user session user-123',
      },
    ],
    tools: tools,
    tool_choice: 'auto',
  });

  // Handle function calls
  const toolCall = response.choices[0].message.tool_calls?.[0];
  if (toolCall && toolCall.function.name === 'create_e2b_mini_agent_sandbox_session') {
    const args = JSON.parse(toolCall.function.arguments);
    const result = await createE2BMiniAgentSandboxSession(args);

    // Send result back to OpenAI
    const followUp = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: [
        ...messages,
        response.choices[0].message,
        {
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        },
      ],
    });

    console.log(followUp.choices[0].message.content);
  }
  */

  console.log('See inline comments for OpenAI integration example');
}

/**
 * Example: Using with Anthropic SDK
 *
 * This shows how to integrate the function with Anthropic's Claude API.
 */
export async function exampleAnthropicIntegration() {
  // Note: This is pseudocode - install @anthropic-ai/sdk package separately
  /*
  import Anthropic from '@anthropic-ai/sdk';

  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  // Define available tools
  const tools = [anthropicToolDefinition];

  // Chat with tool use
  const response = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    max_tokens: 1024,
    tools: tools,
    messages: [
      {
        role: 'user',
        content: 'Create a Mini-Agent sandbox for analyzing code',
      },
    ],
  });

  // Handle tool use
  const toolUse = response.content.find((block) => block.type === 'tool_use');
  if (toolUse && toolUse.name === 'create_e2b_mini_agent_sandbox_session') {
    const result = await createE2BMiniAgentSandboxSession(toolUse.input);

    // Send result back to Claude
    const followUp = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      tools: tools,
      messages: [
        {
          role: 'user',
          content: 'Create a Mini-Agent sandbox for analyzing code',
        },
        {
          role: 'assistant',
          content: response.content,
        },
        {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: JSON.stringify(result),
            },
          ],
        },
      ],
    });

    console.log(followUp.content);
  }
  */

  console.log('See inline comments for Anthropic integration example');
}

/**
 * Simple function registry for custom LLM orchestration
 *
 * Use this pattern if you're building a custom LLM orchestration system.
 */
export const functionRegistry = {
  create_e2b_mini_agent_sandbox_session: {
    // Function implementation
    handler: createE2BMiniAgentSandboxSession,

    // Schema for validation and documentation
    schema: {
      name: 'create_e2b_mini_agent_sandbox_session',
      description:
        'Create and initialize an E2B sandbox pre-configured to run the MiniMax Mini-Agent',
      parameters: {
        sessionLabel: {
          type: 'string',
          required: true,
          description: 'Logical label for this sandbox/session',
        },
        timeoutMs: {
          type: 'number',
          required: false,
          default: 900000,
          description: 'Sandbox lifetime in milliseconds',
        },
        prepareOnly: {
          type: 'boolean',
          required: false,
          default: false,
          description: 'Only prepare environment without starting agent',
        },
        workspaceDir: {
          type: 'string',
          required: false,
          default: '/home/user/workspace',
          description: 'Workspace directory for Mini-Agent',
        },
      },
    },

    // Example invocation
    async call(args: unknown) {
      return this.handler(args as any);
    },
  },
};

/**
 * Example: Direct invocation with the registry
 */
async function exampleRegistryUsage() {
  const func = functionRegistry.create_e2b_mini_agent_sandbox_session;

  console.log('Function schema:', JSON.stringify(func.schema, null, 2));

  const result = await func.call({
    sessionLabel: 'test-session',
    timeoutMs: 600000, // 10 minutes
    prepareOnly: false,
  });

  console.log('Result:', JSON.stringify(result, null, 2));
}

// Run examples if executed directly
if (require.main === module) {
  console.log('=== LLM Tool Registration Examples ===\n');
  console.log('OpenAI Function Definition:');
  console.log(JSON.stringify(openAIFunctionDefinition, null, 2));
  console.log('\n---\n');
  console.log('Anthropic Tool Definition:');
  console.log(JSON.stringify(anthropicToolDefinition, null, 2));
  console.log('\n---\n');

  // Uncomment to run registry example:
  // exampleRegistryUsage().catch(console.error);
}
