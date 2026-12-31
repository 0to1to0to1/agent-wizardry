import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';

const CHECK_RUNNER = '.local-tools/scripts/run-checks.mjs';
const EDIT_LEVEL = 'edit';
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);
const CHECKS_PASSED = 0;
const CHECKS_NOT_VERIFIED = 2;
const REASON_INTRO = 'The format and lint check of the edited file fails. Fix it before the next edit:';

async function readHookInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);

  return JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
}

function projectRootOf(directory) {
  const result = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: directory, encoding: 'utf-8' });

  return result.status === 0 ? result.stdout.trim() : null;
}

function editedFile(input) {
  if (!EDIT_TOOLS.has(input.tool_name)) return null;
  const file = input.tool_input?.file_path;
  if (!file) return null;

  const absolute = path.isAbsolute(file) ? file : path.join(input.cwd ?? process.cwd(), file);

  return existsSync(absolute) ? realpathSync(absolute) : null;
}

const input = await readHookInput();
const file = editedFile(input);
const root = file ? projectRootOf(path.dirname(file)) : null;
const hasRunner = root !== null && existsSync(path.join(root, CHECK_RUNNER));
const isInsideRoot = hasRunner && !path.relative(root, file).startsWith('..');
if (isInsideRoot) {
  const result = spawnSync('node', [CHECK_RUNNER, '--level', EDIT_LEVEL, '--file', path.relative(root, file)], { cwd: root, encoding: 'utf-8' });
  const isAccepted = result.status === CHECKS_PASSED || result.status === CHECKS_NOT_VERIFIED;
  if (!isAccepted) process.stdout.write(JSON.stringify({ decision: 'block', reason: `${REASON_INTRO}\n${result.stdout}${result.stderr}`.trim() }));
}
