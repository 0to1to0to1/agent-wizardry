import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK_PATH = fileURLToPath(new URL('../hooks/lint-after-edit.mjs', import.meta.url));
const RUNNER = '.local-tools/scripts/run-checks.mjs';

let project;

beforeEach(() => {
  project = mkdtempSync(path.join(os.tmpdir(), 'lint-after-edit-'));
  spawnSync('git', ['init', '--quiet'], { cwd: project });
  mkdirSync(path.join(project, 'src'));
  writeFileSync(path.join(project, 'src/App.tsx'), 'export const App = 1;\n');
});

afterEach(() => rmSync(project, { recursive: true, force: true }));

function writeRunner(exitCode, report) {
  mkdirSync(path.join(project, '.local-tools/scripts'), { recursive: true });
  writeFileSync(path.join(project, RUNNER), `console.log(JSON.stringify(process.argv.slice(2)) + ' ${report}'); process.exit(${exitCode});\n`);
}

function runHook(toolName = 'Edit') {
  const input = { hook_event_name: 'PostToolUse', tool_name: toolName, cwd: project, tool_input: { file_path: path.join(project, 'src/App.tsx') } };
  const result = spawnSync('node', [HOOK_PATH], { input: JSON.stringify(input), encoding: 'utf-8' });

  return result.stdout ? JSON.parse(result.stdout) : null;
}

test('stays silent when the edited file passes the edit level', () => {
  writeRunner(0, 'PASS  Biome');

  assert.equal(runHook(), null);
});

test('blocks with the report when the edited file fails, and runs only the edit level on that file', () => {
  writeRunner(1, 'FAIL -> Biome');

  const output = runHook();

  assert.deepEqual(
    [output.decision, output.reason.includes('["--level","edit","--file","src/App.tsx"] FAIL -> Biome')],
    ['block', true],
  );
});

test('stays silent in a project without a check runner, such as the settings repository', () => {
  assert.equal(runHook(), null);
});

test('ignores tools that do not edit files', () => {
  writeRunner(1, 'FAIL -> Biome');

  assert.equal(runHook('Read'), null);
});
