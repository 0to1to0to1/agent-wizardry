import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const MODULE_URL = pathToFileURL(new URL('../scripts/repo-paths.mjs', import.meta.url).pathname).href;
const PRINT_PATHS = `import(${JSON.stringify(MODULE_URL)}).then((paths) => console.log(JSON.stringify(paths)))`;
const GIT_REPO = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'repo-paths-test-')));
const NESTED_FOLDER = path.join(GIT_REPO, 'apps', 'web');

spawnSync('git', ['init', '--quiet'], { cwd: GIT_REPO });
mkdirSync(NESTED_FOLDER, { recursive: true });

after(() => rmSync(GIT_REPO, { recursive: true, force: true }));

function envWithoutProjectDir() {
  const { CLAUDE_PROJECT_DIR, ...env } = process.env;

  return env;
}

function readPaths({ cwd, env }) {
  const { stdout } = spawnSync('node', ['--input-type=module', '-e', PRINT_PATHS], { cwd, env, encoding: 'utf-8' });

  return JSON.parse(stdout);
}

test('uses CLAUDE_PROJECT_DIR as the root, because hooks may run outside the project folder', () => {
  const projectDir = path.join(os.tmpdir(), 'any-project');

  const paths = readPaths({ cwd: NESTED_FOLDER, env: { ...envWithoutProjectDir(), CLAUDE_PROJECT_DIR: projectDir } });

  assert.equal(paths.REPO_ROOT, projectDir);
});

test('falls back to the git root of the working folder when CLAUDE_PROJECT_DIR is not set', () => {
  const paths = readPaths({ cwd: NESTED_FOLDER, env: envWithoutProjectDir() });

  assert.equal(paths.REPO_ROOT, GIT_REPO);
});

test('places the tools link and the runtime folder in the project root', () => {
  const paths = readPaths({ cwd: GIT_REPO, env: envWithoutProjectDir() });

  assert.deepEqual([paths.LOCAL_TOOLS_ROOT, paths.RUNTIME_ROOT], [path.join(GIT_REPO, '.local-tools'), path.join(GIT_REPO, '.local-tools-runtime')]);
});
