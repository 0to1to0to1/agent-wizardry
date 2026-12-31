import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/lint-changed-lines.mjs', import.meta.url));
const GLOBAL_CONFIG = fileURLToPath(new URL('../configs/eslint.global.config.mjs', import.meta.url));
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const CLEAN_CODE = 'export function isReady(isOpen: boolean): boolean {\n  return isOpen;\n}\n';
const UNNAMED_CONDITION =
  'export function isReady(isOpen: boolean, isPaid: boolean): boolean {\n  if (isOpen && isPaid) {\n    return true;\n  }\n\n  return false;\n}\n';

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function lint(...args) {
  return spawnSync('node', [SCRIPT_PATH, '--config', GLOBAL_CONFIG, ...args], { cwd: repo, encoding: 'utf-8' });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'lint-changed-lines-test-')));
  git('init', '--quiet');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('fails on a rule broken in a changed line and names the rule', () => {
  writeFileSync(path.join(repo, 'ready.ts'), UNNAMED_CONDITION);

  const result = lint('ready.ts');

  assert.deepEqual([result.status, /ready\.ts:2:\d+\s+no-restricted-syntax/.test(result.stdout)], [EXIT_FAILED, true]);
});

test('ignores a rule broken only in an unchanged line, because existing code keeps its old style', () => {
  writeFileSync(path.join(repo, 'ready.ts'), UNNAMED_CONDITION);
  git('add', 'ready.ts');
  git('commit', '--quiet', '-m', 'old code');
  writeFileSync(path.join(repo, 'ready.ts'), `${UNNAMED_CONDITION}\nexport const isLoaded = true;\n`);

  const result = lint('ready.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('passes clean code', () => {
  writeFileSync(path.join(repo, 'ready.ts'), CLEAN_CODE);

  const result = lint('ready.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('allows magic numbers in test files, because test data such as ids needs no names', () => {
  writeFileSync(path.join(repo, 'ready.test.ts'), "it('finds the course', () => {\n  expect(findCourse(42)).toBe(7);\n});\n");

  const result = lint('ready.test.ts');

  assert.equal(/no-magic-numbers/.test(result.stdout), false, result.stdout);
});

const AWAIT_IN_LOOP =
  'export async function loadAll(ids: string[], load: (id: string) => Promise<void>): Promise<void> {\n  for (const id of ids) {\n    await load(id);\n  }\n}\n';

test('fails on an await inside a loop, because one I/O call per item is the N+1 the engineering rules forbid', () => {
  writeFileSync(path.join(repo, 'load.ts'), AWAIT_IN_LOOP);

  const result = lint('load.ts');

  assert.equal(/load\.ts:3:\d+\s+no-await-in-loop/.test(result.stdout), true, result.stdout);
});

test('allows an await inside a loop in test files, because test steps run in order on purpose', () => {
  writeFileSync(path.join(repo, 'load.test.ts'), AWAIT_IN_LOOP);

  const result = lint('load.test.ts');

  assert.equal(/no-await-in-loop/.test(result.stdout), false, result.stdout);
});

test('checks the lines of the given commit', () => {
  writeFileSync(path.join(repo, 'ready.ts'), UNNAMED_CONDITION);
  git('add', 'ready.ts');
  git('commit', '--quiet', '-m', 'new code');
  const commit = git('rev-parse', 'HEAD').stdout.trim();

  const result = lint('--commit', commit, 'ready.ts');

  assert.equal(result.status, EXIT_FAILED);
});
