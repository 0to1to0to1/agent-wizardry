import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { filesForScope } from '../scripts/check-scope.mjs';
import { LEVELS } from '../scripts/levels.mjs';

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' }).stdout.trim();
}

function writeFile(file, content = 'export {};\n') {
  writeFileSync(path.join(repo, file), content);
}

function commitAll(message) {
  git('add', '--all');
  git('commit', '--quiet', '-m', message);

  return git('rev-parse', 'HEAD');
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'check-scope-test-')));
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeFile('base.ts');
  commitAll('base');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('without a scope flag takes the changed and the new untracked files', () => {
  writeFile('base.ts', 'export const changed = 1;\n');
  writeFile('new.ts');

  const files = filesForScope({ level: LEVELS.CHANGES, repoRoot: repo });

  assert.deepEqual(files, ['base.ts', 'new.ts']);
});

test('drops deleted files, because no check can read them', () => {
  unlinkSync(path.join(repo, 'base.ts'));
  writeFile('new.ts');

  const files = filesForScope({ level: LEVELS.CHANGES, repoRoot: repo });

  assert.deepEqual(files, ['new.ts']);
});

test('takes the union of the files of every given commit', () => {
  writeFile('first.ts');
  const firstCommit = commitAll('first');
  writeFile('second.ts');
  const secondCommit = commitAll('second');
  writeFile('third.ts');
  commitAll('third');

  const files = filesForScope({ level: LEVELS.BATTLE, commits: [firstCommit, secondCommit], repoRoot: repo });

  assert.deepEqual(files, ['first.ts', 'second.ts']);
});

test('takes the files the branch changed against the base', () => {
  git('switch', '--quiet', '-c', 'feature');
  writeFile('feature.ts');
  commitAll('feature');

  const files = filesForScope({ level: LEVELS.FINAL, base: 'main', repoRoot: repo });

  assert.deepEqual(files, ['feature.ts']);
});

test('drops story files outside the storybook level, because stories are updated only in the Storybook stage', () => {
  writeFile('Button.tsx');
  writeFile('Button.stories.tsx');

  const files = filesForScope({ level: LEVELS.CHANGES, repoRoot: repo });

  assert.deepEqual(files, ['Button.tsx']);
});

test('keeps story files at the storybook level', () => {
  writeFile('Button.stories.tsx');

  const files = filesForScope({ level: LEVELS.STORYBOOK, repoRoot: repo });

  assert.deepEqual(files, ['Button.stories.tsx']);
});

test('takes exactly the given files, because the commit gate checks the files a commit names', () => {
  writeFile('named.ts');
  writeFile('other.ts');

  const files = filesForScope({ level: LEVELS.COMMIT, files: ['named.ts'], repoRoot: repo });

  assert.deepEqual(files, ['named.ts']);
});
