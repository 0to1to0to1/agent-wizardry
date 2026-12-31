import { guardToolCall, workingProjectFolder } from '../../../guard/guard-environment.mjs';

const SHELL_TOOL = 'Bash';
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const PLUGIN_PREFIX = 'agent-wizardry:';

async function readHookInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);

  return JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
}

function flowAgentName(agentType) {
  return agentType?.startsWith(PLUGIN_PREFIX) ? agentType.slice(PLUGIN_PREFIX.length) : (agentType ?? null);
}

function toolCall(input) {
  const base = { agent: flowAgentName(input.agent_type), cwd: workingProjectFolder(input.cwd ?? process.cwd(), process.env.CLAUDE_PROJECT_DIR) };
  if (input.tool_name === SHELL_TOOL) return { ...base, kind: 'shell', command: input.tool_input?.command ?? '' };
  if (EDIT_TOOLS.has(input.tool_name)) return { ...base, kind: 'edit', files: [input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? ''] };

  return null;
}

const call = toolCall(await readHookInput());
const result = call ? guardToolCall(call) : { decision: 'allow' };
if (result.decision === 'deny') {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: result.reason } }));
}
