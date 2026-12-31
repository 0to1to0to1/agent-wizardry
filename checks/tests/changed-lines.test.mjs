import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { changedLines, isOnChangedLine } from '../scripts/changed-lines.mjs';

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' }).stdout.trim();
}

const lines = (count, changed = {}) => `${Array.from({ length: count }, (_, index) => changed[index + 1] ?? `line ${index + 1}`).join('\n')}\n`;

function commitFile(file, content, message) {
  writeFileSync(path.join(repo, file), content);
  git('add', file);
  git('commit', '--quiet', '-m', message);

  return git('rev-parse', 'HEAD');
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'changed-lines-test-')));
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  commitFile('a.ts', lines(10), 'base');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('finds the uncommitted changed lines of a file', () => {
  writeFileSync(path.join(repo, 'a.ts'), lines(10, { 3: 'changed', 7: 'changed' }));

  const changed = changedLines({ files: ['a.ts'], repoRoot: repo });

  assert.deepEqual(
    [...changed.get('a.ts')].sort((left, right) => left - right),
    [3, 7],
  );
});

test('treats every line of a new file as changed', () => {
  writeFileSync(path.join(repo, 'new.ts'), lines(3));

  const changed = changedLines({ files: ['new.ts'], repoRoot: repo });

  assert.equal(changed.get('new.ts'), 'all');
});

test('finds the changed lines of the given commits', () => {
  const commit = commitFile('a.ts', lines(10, { 5: 'changed' }), 'change line 5');
  commitFile('a.ts', lines(10, { 5: 'changed', 9: 'changed' }), 'change line 9');

  const changed = changedLines({ files: ['a.ts'], commits: [commit], repoRoot: repo });

  assert.deepEqual([...changed.get('a.ts')], [5]);
});

test('finds the lines a branch changed against its base', () => {
  git('switch', '--quiet', '-c', 'feature');
  commitFile('a.ts', lines(10, { 2: 'changed' }), 'change line 2');

  const changed = changedLines({ files: ['a.ts'], base: 'main', repoRoot: repo });

  assert.deepEqual([...changed.get('a.ts')], [2]);
});

test('a problem counts only on a changed line, so old code is not forced into a refactor', () => {
  const changed = new Map([
    ['a.ts', new Set([3])],
    ['new.ts', 'all'],
  ]);

  assert.deepEqual(
    [
      isOnChangedLine(changed, 'a.ts', 3),
      isOnChangedLine(changed, 'a.ts', 4),
      isOnChangedLine(changed, 'new.ts', 40),
      isOnChangedLine(changed, 'other.ts', 1),
    ],
    [true, false, true, false],
  );
});
