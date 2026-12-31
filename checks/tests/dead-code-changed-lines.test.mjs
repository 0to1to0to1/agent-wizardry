import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/dead-code-changed-lines.mjs', import.meta.url));
const EXIT_OK = 0;
const EXIT_FAILED = 1;

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function writeRepoFile(file, content) {
  mkdirSync(path.join(repo, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

function deadCode(...files) {
  return spawnSync('node', [SCRIPT_PATH, '--config', 'knip.config.mjs', ...files], { cwd: repo, encoding: 'utf-8' });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'dead-code-changed-lines-test-')));
  git('init', '--quiet');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeRepoFile('package.json', '{ "name": "sample", "private": true, "type": "module" }\n');
  writeRepoFile('tsconfig.json', '{ "compilerOptions": { "module": "esnext", "moduleResolution": "bundler" } }\n');
  writeRepoFile('knip.config.mjs', "export default { entry: ['src/index.ts'], project: ['src/**/*.ts'] };\n");
  writeRepoFile('src/lib.ts', 'export const used = 1;\nexport const oldUnused = 2;\n');
  writeRepoFile('src/index.ts', "import { used } from './lib';\n\nconsole.log(used);\n");
  git('add', '--all');
  git('commit', '--quiet', '-m', 'base');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('fails on an unused export added in a changed line and names it', () => {
  writeRepoFile('src/lib.ts', 'export const used = 1;\nexport const oldUnused = 2;\nexport const newUnused = 3;\n');

  const result = deadCode('src/lib.ts');

  assert.deepEqual([result.status, /src\/lib\.ts:3\s+unused export\s+newUnused/.test(result.stdout)], [EXIT_FAILED, true]);
});

test('ignores an unused export that was there before, because existing code keeps its old state', () => {
  writeRepoFile('src/lib.ts', 'export const used = 1;\nexport const oldUnused = 2;\n\nconsole.log(used);\n');

  const result = deadCode('src/lib.ts');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('fails on a new file nothing imports', () => {
  writeRepoFile('src/orphan.ts', 'export const orphan = 1;\n');

  const result = deadCode('src/orphan.ts');

  assert.deepEqual([result.status, /src\/orphan\.ts\s+unused file/.test(result.stdout)], [EXIT_FAILED, true]);
});
