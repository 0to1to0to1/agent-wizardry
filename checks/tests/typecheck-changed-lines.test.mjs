import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/typecheck-changed-lines.mjs', import.meta.url));
const STRICT_OPTIONS = { noEmit: true, strict: true, noUncheckedIndexedAccess: true };
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const UNSAFE_INDEX = 'export const first = (items: string[]): string => items[0];\n';
const SAFE_CODE = 'export const count = (items: string[]): number => items.length;\n';

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function typecheck(...files) {
  return spawnSync('node', [SCRIPT_PATH, '--tsconfig', 'tsconfig.strict.json', ...files], { cwd: repo, encoding: 'utf-8' });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'typecheck-changed-lines-test-')));
  git('init', '--quiet');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeFileSync(path.join(repo, 'tsconfig.strict.json'), JSON.stringify({ compilerOptions: STRICT_OPTIONS, include: ['*.ts'] }));
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('fails on a strict type error in a changed line, because the strict options check unsafe index access', () => {
  writeFileSync(path.join(repo, 'list.ts'), UNSAFE_INDEX);

  const result = typecheck('list.ts');

  assert.deepEqual([result.status, /list\.ts:1:\d+\s+TS\d+/.test(result.stdout)], [EXIT_FAILED, true]);
});

test('ignores a strict type error in an unchanged line, because existing code keeps its old style', () => {
  writeFileSync(path.join(repo, 'list.ts'), UNSAFE_INDEX);
  git('add', 'list.ts', 'tsconfig.strict.json');
  git('commit', '--quiet', '-m', 'old code');
  writeFileSync(path.join(repo, 'list.ts'), `${UNSAFE_INDEX}${SAFE_CODE}`);

  const result = typecheck('list.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('fails when the tsconfig cannot be read, so a broken config never passes silently', () => {
  writeFileSync(path.join(repo, 'list.ts'), SAFE_CODE);
  writeFileSync(path.join(repo, 'tsconfig.strict.json'), JSON.stringify({ extends: './missing-base.json', include: ['*.ts'] }));

  const result = typecheck('list.ts');

  assert.equal(result.status, EXIT_FAILED, result.stdout);
});

test('ignores a strict type error in a file outside the checked files', () => {
  writeFileSync(path.join(repo, 'list.ts'), UNSAFE_INDEX);
  writeFileSync(path.join(repo, 'count.ts'), SAFE_CODE);

  const result = typecheck('count.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});
