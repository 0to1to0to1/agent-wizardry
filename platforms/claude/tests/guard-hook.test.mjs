import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK_PATH = fileURLToPath(new URL('../hooks/guard.mjs', import.meta.url));
const FORCE_PUSH = ['git', 'push', '--force'].join(' ');

let workFolder;
let projectRoot;

function runHook(input, sessionProjectDir = null) {
  const { CLAUDE_PROJECT_DIR, ...env } = process.env;
  const sessionEnv = sessionProjectDir ? { ...env, CLAUDE_PROJECT_DIR: sessionProjectDir } : env;

  return spawnSync('node', [HOOK_PATH], { input: JSON.stringify({ cwd: projectRoot, ...input }), encoding: 'utf-8', env: sessionEnv });
}

function git(args, cwd = projectRoot) {
  spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd });
}

function worktreeWithFailingChecks() {
  writeFileSync(path.join(projectRoot, 'a.ts'), 'export const a = 1;\n');
  git(['add', 'a.ts']);
  git(['commit', '--quiet', '-m', 'init']);
  const worktree = path.join(workFolder, 'worktree');
  git(['worktree', 'add', '--quiet', worktree, '-b', 'homework']);
  mkdirSync(path.join(worktree, '.local-tools/scripts'), { recursive: true });
  writeFileSync(path.join(worktree, '.local-tools/scripts/run-checks.mjs'), "console.log('FAIL  Biome');\nprocess.exit(1);\n");
  writeFileSync(path.join(worktree, 'a.ts'), 'export var a = 1\n');

  return worktree;
}

function decisionOf(result) {
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput.permissionDecision : 'none';
}

beforeEach(() => {
  workFolder = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'claude-guard-hook-test-')));
  projectRoot = path.join(workFolder, 'project');
  mkdirSync(path.join(workFolder, 'settings'), { recursive: true });
  mkdirSync(projectRoot);
  symlinkSync(path.join(workFolder, 'settings'), path.join(projectRoot, 'ai_tools'));
  spawnSync('git', ['init', '--quiet'], { cwd: projectRoot });
});

afterEach(() => rmSync(workFolder, { recursive: true, force: true }));

test('denies a force push with a reason', () => {
  const result = runHook({ tool_name: 'Bash', tool_input: { command: FORCE_PUSH } });

  assert.deepEqual([decisionOf(result), JSON.parse(result.stdout).hookSpecificOutput.permissionDecisionReason.includes('Force push')], ['deny', true]);
});

test('gives no decision on an allowed command, so the normal permission flow applies', () => {
  const result = runHook({ tool_name: 'Bash', tool_input: { command: 'git status' } });

  assert.deepEqual([result.status, result.stdout], [0, '']);
});

test('denies a subagent edit outside its folders, because Claude Code names the calling agent', () => {
  const result = runHook({ tool_name: 'Write', agent_type: 'dumbledore', tool_input: { file_path: path.join(projectRoot, 'apps/web/App.tsx') } });

  assert.equal(decisionOf(result), 'deny');
});

test('denies the same edit when the agent comes from our plugin, because Claude Code puts the plugin name in front of the agent name', () => {
  const result = runHook({ tool_name: 'Write', agent_type: 'agent-wizardry:dumbledore', tool_input: { file_path: path.join(projectRoot, 'apps/web/App.tsx') } });

  assert.equal(decisionOf(result), 'deny');
});

test('does not limit an agent of another plugin that has the same name, because the table lists only our agents', () => {
  const result = runHook({ tool_name: 'Write', agent_type: 'other-plugin:dumbledore', tool_input: { file_path: path.join(projectRoot, 'apps/web/App.tsx') } });

  assert.equal(decisionOf(result), 'none');
});

test('allows the same edit in the main session', () => {
  const result = runHook({ tool_name: 'Write', tool_input: { file_path: path.join(projectRoot, 'apps/web/App.tsx') } });

  assert.equal(decisionOf(result), 'none');
});

test('runs the commit checks in the worktree the agent works in, because its project dir still points at the main checkout', () => {
  const worktree = worktreeWithFailingChecks();

  const result = runHook({ tool_name: 'Bash', cwd: worktree, tool_input: { command: 'git commit -m "fix: a" -- a.ts' } }, projectRoot);

  assert.equal(decisionOf(result), 'deny');
});

test('keeps the rules of the session project after a cd outside it, so leaving the project never turns the guard off', () => {
  const result = runHook({ tool_name: 'Edit', agent_type: 'dumbledore', cwd: workFolder, tool_input: { file_path: path.join(projectRoot, 'apps/web/schedule/Week.tsx') } }, projectRoot);

  assert.equal(decisionOf(result), 'deny');
});

test('ignores tools it does not guard', () => {
  const result = runHook({ tool_name: 'Read', agent_type: 'dumbledore', tool_input: { file_path: path.join(projectRoot, 'apps/web/schedule/Week.tsx') } });

  assert.equal(decisionOf(result), 'none');
});
