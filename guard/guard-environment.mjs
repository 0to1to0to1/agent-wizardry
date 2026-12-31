import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { loadGuardConfig, toProjectPath } from './guard-config.mjs';
import { checkToolCall } from './guard-core.mjs';

const CHECK_RUNNER = '.local-tools/scripts/run-checks.mjs';
const COMMIT_LEVEL = 'commit';

function gitIn(projectRoot) {
  return (args) => spawnSync('git', args, { cwd: projectRoot, encoding: 'utf-8' });
}

export function findProjectRoot(folder) {
  const { status, stdout } = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: folder, encoding: 'utf-8' });

  return status === 0 ? stdout.trim() : folder;
}

function gitCommonDir(folder) {
  const { status, stdout } = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: folder, encoding: 'utf-8' });

  return status === 0 ? stdout.trim() : null;
}

export function workingProjectFolder(cwd, sessionProjectDir) {
  if (!sessionProjectDir) return cwd;

  const repository = gitCommonDir(cwd);
  const isSessionRepositoryOrItsWorktree = repository !== null && repository === gitCommonDir(sessionProjectDir);

  return isSessionRepositoryOrItsWorktree ? cwd : sessionProjectDir;
}

function gitState(projectRoot) {
  const git = gitIn(projectRoot);

  return {
    currentBranch: () => git(['branch', '--show-current']).stdout.trim(),
    branches: () => git(['branch', '--format=%(refname:short)']).stdout.split('\n').filter(Boolean),
    hasStagedChanges: () => git(['diff', '--cached', '--quiet']).status !== 0,
    resolveCommit: (ref) => {
      const { status, stdout } = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`]);

      return status === 0 ? stdout.trim() : null;
    },
    commitsWithSubject: (subject) =>
      git(['log', '--format=%H%x09%s', '--fixed-strings', `--grep=${subject}`, 'HEAD'])
        .stdout.split('\n')
        .map((line) => line.split('\t'))
        .filter(([, commitSubject]) => commitSubject === subject)
        .map(([hash]) => hash),
    isOnRemote: (hash) => git(['branch', '--remotes', '--contains', hash]).stdout.trim() !== '',
    unpushedSubjects: (revisions, remote) =>
      git(['log', '--format=%s', ...revisions, '--not', remote === null ? '--remotes' : `--remotes=${remote}`]).stdout.split('\n').filter(Boolean),
  };
}

function commitChecksRunner(projectRoot) {
  return (files) => {
    if (!existsSync(path.join(projectRoot, CHECK_RUNNER))) return null;

    const fileArgs = files.flatMap((file) => ['--file', file]);
    const { status, stdout, stderr } = spawnSync('node', [CHECK_RUNNER, '--level', COMMIT_LEVEL, ...fileArgs], {
      cwd: projectRoot,
      encoding: 'utf-8',
    });

    return { status, output: `${stdout}${stderr}` };
  };
}

export function createEnvironment(projectRoot) {
  return { config: loadGuardConfig(), git: gitState(projectRoot), runCommitChecks: commitChecksRunner(projectRoot) };
}

export function guardToolCall({ kind, command, files = [], agent = null, cwd }) {
  const projectRoot = findProjectRoot(cwd);
  const projectFiles = files.map((file) => toProjectPath(path.isAbsolute(file) ? file : path.join(cwd, file), projectRoot));

  return checkToolCall({ kind, command, files: projectFiles, agent }, createEnvironment(projectRoot));
}
