import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/boundaries-changed-lines.mjs', import.meta.url));
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const RULES = `module.exports = {
  forbidden: [
    { name: 'ui-no-app', severity: 'error', comment: 'ui never imports app code', from: { path: '^ui/' }, to: { path: '^app/' } },
    { name: 'ui-no-legacy', severity: 'warn', comment: 'avoid legacy', from: { path: '^ui/' }, to: { path: '^legacy/' } },
  ],
  options: { doNotFollow: { path: 'node_modules' } },
};
`;

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function writeRepoFile(file, content) {
  mkdirSync(path.join(repo, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

const ROOT_ARGS = ['--root', 'ui', '--root', 'app', '--root', 'legacy'];
const CACHE_FOLDER = 'runtime/cache/boundaries';

function boundaries(...files) {
  return spawnSync('node', [SCRIPT_PATH, '--config', 'rules.cjs', ...ROOT_ARGS, '--cache', CACHE_FOLDER, ...files], { cwd: repo, encoding: 'utf-8' });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'boundaries-changed-lines-test-')));
  git('init', '--quiet');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeRepoFile('rules.cjs', RULES);
  writeRepoFile('app/store.js', 'export const store = {};\n');
  writeRepoFile('legacy/old.js', 'export const old = 1;\n');
  git('add', '--all');
  git('commit', '--quiet', '-m', 'base');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('fails on a forbidden import added in a changed line and names the rule', () => {
  writeRepoFile('ui/button.js', "import { store } from '../app/store.js';\n\nexport const button = store;\n");

  const result = boundaries('ui/button.js');

  assert.deepEqual([result.status, /ui\/button\.js:1\s+ui-no-app/.test(result.stdout)], [EXIT_FAILED, true]);
});

test('ignores a forbidden import that was there before, because existing code keeps its old structure', () => {
  writeRepoFile('ui/button.js', "import { store } from '../app/store.js';\n\nexport const button = store;\n");
  git('add', '--all');
  git('commit', '--quiet', '-m', 'old code');
  writeRepoFile('ui/button.js', "import { store } from '../app/store.js';\n\nexport const button = store;\nexport const size = 2;\n");

  const result = boundaries('ui/button.js');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('reports a warning rule without failing', () => {
  writeRepoFile('ui/card.js', "import { old } from '../legacy/old.js';\n\nexport const card = old;\n");

  const result = boundaries('ui/card.js');

  assert.deepEqual([result.status, /ui-no-legacy\s+warning/.test(result.stdout)], [EXIT_OK, true]);
});

test('reports only the changed files, although it reads the whole roots', () => {
  writeRepoFile('ui/other.js', "import { store } from '../app/store.js';\n\nexport const other = store;\n");
  writeRepoFile('ui/button.js', 'export const button = 1;\n');

  const result = boundaries('ui/button.js');

  assert.equal(result.status, EXIT_OK, result.stdout);
});

test('keeps the dependency graph of the roots in the cache folder, so the next run reads only the changed files', () => {
  writeRepoFile('ui/button.js', 'export const button = 1;\n');

  boundaries('ui/button.js');

  assert.ok(readdirSync(path.join(repo, CACHE_FOLDER)).length > 0);
});
