import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { LEVELS } from './levels.mjs';
import { isStoryFile } from './story-files.mjs';

function gitLines(args, repoRoot) {
  const { stdout } = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf-8' });

  return stdout.split('\n').filter(Boolean);
}

function uncommittedFiles(repoRoot) {
  return [...gitLines(['diff', '--name-only', 'HEAD'], repoRoot), ...gitLines(['ls-files', '--others', '--exclude-standard'], repoRoot)];
}

function commitFiles(commits, repoRoot) {
  return commits.flatMap((commit) => gitLines(['show', '--pretty=format:', '--name-only', commit], repoRoot));
}

function branchFiles(base, repoRoot) {
  return gitLines(['diff', '--name-only', `${base}...HEAD`], repoRoot);
}

function changedFiles({ commits, files, base, repoRoot }) {
  if (files.length > 0) {
    return files;
  }
  if (base) {
    return branchFiles(base, repoRoot);
  }

  return commits.length > 0 ? commitFiles(commits, repoRoot) : uncommittedFiles(repoRoot);
}

export function filesForScope({ level, commits = [], files = [], base, repoRoot }) {
  const keepsStories = level === LEVELS.STORYBOOK;
  const existingFiles = [...new Set(changedFiles({ commits, files, base, repoRoot }))].filter((file) => existsSync(path.join(repoRoot, file)));

  return existingFiles.filter((file) => keepsStories || !isStoryFile(file)).sort();
}
