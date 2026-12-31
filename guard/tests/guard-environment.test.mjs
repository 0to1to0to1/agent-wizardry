import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { createEnvironment, findProjectRoot } from '../guard-environment.mjs';

let repo;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' });
}

function writeFile(file, content = 'export {};\n') {
  mkdirSync(path.join(repo, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'guard-environment-test-')));
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeFile('base.ts');
  git('add', '--all');
  git('commit', '--quiet', '-m', 'base');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('finds the project root from a folder inside it', () => {
  mkdirSync(path.join(repo, 'apps/web'), { recursive: true });

  assert.equal(findProjectRoot(path.join(repo, 'apps/web')), repo);
});

test('reads the current branch and every local branch', () => {
  git('branch', 'backup-main-2610131200');

  const env = createEnvironment(repo);

  assert.deepEqual([env.git.currentBranch(), env.git.branches().sort()], ['main', ['backup-main-2610131200', 'main']]);
});

test('tells whether anything is staged', () => {
  const env = createEnvironment(repo);
  const before = env.git.hasStagedChanges();
  writeFile('base.ts', 'export const changed = 1;\n');
  git('add', 'base.ts');

  assert.deepEqual([before, env.git.hasStagedChanges()], [false, true]);
});

test('runs no commit checks in a project without a check runner', () => {
  const env = createEnvironment(repo);

  assert.equal(env.runCommitChecks(['base.ts']), null);
});

test('runs the commit level of the project check runner on the named files', () => {
  writeFile('.local-tools/scripts/run-checks.mjs', 'console.log(process.argv.slice(2).join(" ")); process.exit(1);\n');

  const checks = createEnvironment(repo).runCommitChecks(['a.ts', 'b.ts']);

  assert.deepEqual([checks.status, checks.output.trim()], [1, '--level commit --file a.ts --file b.ts']);
});

function commitFile(file, subject) {
  writeFile(file);
  git('add', file);
  git('commit', '--quiet', '-m', subject);
}

function pushBaseToRemote() {
  const remote = path.join(repo, '..', `${path.basename(repo)}-remote.git`);
  spawnSync('git', ['init', '--quiet', '--bare', remote]);
  git('remote', 'add', 'origin', remote);
  git('push', '--quiet', 'origin', 'main');

  return remote;
}

test('resolves a commit by name, and nothing for a name that is no commit', () => {
  const env = createEnvironment(repo);
  const head = git('rev-parse', 'HEAD').stdout.trim();

  assert.deepEqual([env.git.resolveCommit('HEAD'), env.git.resolveCommit('no-such-commit'), env.git.resolveCommit('--output=x')], [head, null, null]);
});

test('finds the commits whose subject is exactly the given one', () => {
  commitFile('a.ts', 'feat: a');
  commitFile('b.ts', 'feat: a and b');
  const env = createEnvironment(repo);
  const featureA = git('rev-parse', 'HEAD~1').stdout.trim();

  assert.deepEqual([env.git.commitsWithSubject('feat: a'), env.git.commitsWithSubject('feat: c')], [[featureA], []]);
});

test('tells a commit that a remote branch holds from one that it does not', () => {
  const remote = pushBaseToRemote();
  commitFile('a.ts', 'feat: a');
  const env = createEnvironment(repo);

  assert.deepEqual([env.git.isOnRemote('HEAD~1'), env.git.isOnRemote('HEAD')], [true, false]);
  rmSync(remote, { recursive: true, force: true });
});

test('lists the subjects of the commits a push would send, and none that the remote holds', () => {
  const remote = pushBaseToRemote();
  commitFile('a.ts', 'feat: a');
  commitFile('b.ts', 'fixup! feat: a');
  const env = createEnvironment(repo);
  const unsent = ['fixup! feat: a', 'feat: a'];

  assert.deepEqual(
    [env.git.unpushedSubjects(['HEAD'], null), env.git.unpushedSubjects(['HEAD'], 'origin'), env.git.unpushedSubjects(['main~2'], 'origin')],
    [unsent, unsent, []],
  );
  rmSync(remote, { recursive: true, force: true });
});
