import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/duplication-changed-lines.mjs', import.meta.url));
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const LOGIC = Array.from({ length: 12 }, (_, index) => `  const value${index} = input * ${index + 2} + offset;`).join('\n');
const functionNamed = (name) => `export function ${name}(input: number, offset: number): number {\n${LOGIC}\n  return value0 + value11;\n}\n`;

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function writeRepoFile(file, content) {
  mkdirSync(path.join(repo, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

function duplication(...files) {
  return spawnSync('node', [SCRIPT_PATH, '--path', 'src', ...files], { cwd: repo, encoding: 'utf-8' });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'duplication-changed-lines-test-')));
  git('init', '--quiet');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeRepoFile('src/original.ts', functionNamed('original'));
  git('add', '--all');
  git('commit', '--quiet', '-m', 'original code');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('fails on new code copied from existing code and names both places', () => {
  writeRepoFile('src/copy.ts', functionNamed('copy'));

  const result = duplication('src/copy.ts');

  assert.deepEqual([result.status, /src\/copy\.ts:\d+-\d+.*src\/original\.ts:\d+-\d+/.test(result.stdout)], [EXIT_FAILED, true]);
});

test('ignores a copy that already existed, because existing code keeps its old structure', () => {
  writeRepoFile('src/copy.ts', functionNamed('copy'));
  git('add', '--all');
  git('commit', '--quiet', '-m', 'old copy');
  writeRepoFile('src/copy.ts', `${functionNamed('copy')}\nexport const unrelated = 'new';\n`);

  const result = duplication('src/copy.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('scans only the files the pattern matches, so tests and production code can have their own thresholds', () => {
  writeRepoFile('src/copy.ts', functionNamed('copy'));

  const result = spawnSync('node', [SCRIPT_PATH, '--path', 'src', '--pattern', '**/*.test.ts', 'src/copy.ts'], { cwd: repo, encoding: 'utf-8' });

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('scans the existing folders when a scope folder does not exist yet, because a scope may name a folder that a later battle creates', () => {
  writeRepoFile('src/copy.ts', functionNamed('copy'));

  const result = spawnSync('node', [SCRIPT_PATH, '--path', 'src', '--path', 'missing', 'src/copy.ts'], { cwd: repo, encoding: 'utf-8' });

  assert.match(result.stdout, /src\/copy\.ts:\d+-\d+.*src\/original\.ts:\d+-\d+/);
});

test('fails when no scope folder exists, because a check that scanned nothing is not a pass', () => {
  writeRepoFile('src/fresh.ts', "export const fresh = 'unique';\n");

  const result = spawnSync('node', [SCRIPT_PATH, '--path', 'missing', 'src/fresh.ts'], { cwd: repo, encoding: 'utf-8' });

  assert.deepEqual([result.status, result.stdout.includes('No scope folder exists')], [EXIT_FAILED, true]);
});

test('passes new code without copies', () => {
  writeRepoFile('src/fresh.ts', "export const fresh = 'unique';\n");

  const result = duplication('src/fresh.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});
