import { spawnSync } from 'node:child_process';

const ALL_LINES = 'all';
const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;
const FILE_HEADER = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/;
const NEW_FILE_MARKER = /^--- \/dev\/null$/;

function git(args, repoRoot) {
  return spawnSync('git', args, { cwd: repoRoot, encoding: 'utf-8' }).stdout;
}

function parseDiff(diff, changed) {
  let currentFile = null;
  let isNewFile = false;
  for (const line of diff.split('\n')) {
    if (NEW_FILE_MARKER.test(line)) isNewFile = true;
    const fileMatch = line.match(FILE_HEADER);
    if (fileMatch) {
      currentFile = fileMatch[1] ?? null;
      if (currentFile && isNewFile) changed.set(currentFile, ALL_LINES);
      isNewFile = false;
      continue;
    }

    const hunk = line.match(HUNK_HEADER);
    const lines = changed.get(currentFile);
    if (!hunk || !currentFile || lines === ALL_LINES) continue;

    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    const fileLines = lines ?? new Set();
    for (let lineNumber = start; lineNumber < start + count; lineNumber += 1) fileLines.add(lineNumber);
    changed.set(currentFile, fileLines);
  }

  return changed;
}

function untrackedFiles(files, repoRoot) {
  const untracked = new Set(
    git(['ls-files', '--others', '--exclude-standard', '--', ...files], repoRoot)
      .split('\n')
      .filter(Boolean),
  );

  return files.filter((file) => untracked.has(file));
}

export function changedLines({ files, commits = [], base, repoRoot }) {
  const changed = new Map();
  if (files.length === 0) return changed;

  if (base) return parseDiff(git(['diff', '-U0', `${base}...HEAD`, '--', ...files], repoRoot), changed);
  if (commits.length > 0) {
    for (const commit of commits) parseDiff(git(['show', '-U0', '--format=', commit, '--', ...files], repoRoot), changed);

    return changed;
  }

  parseDiff(git(['diff', '-U0', 'HEAD', '--', ...files], repoRoot), changed);
  for (const file of untrackedFiles(files, repoRoot)) changed.set(file, ALL_LINES);

  return changed;
}

export function isOnChangedLine(changed, file, line) {
  const lines = changed.get(file);

  return lines === ALL_LINES || (lines instanceof Set && lines.has(line));
}

function revisionBeforeChange({ commits, base, repoRoot }) {
  if (base) return git(['merge-base', base, 'HEAD'], repoRoot).trim();
  if (commits.length === 0) return 'HEAD';
  const oldestCommit = git(['merge-base', '--octopus', ...commits], repoRoot).trim();

  return `${oldestCommit}^`;
}

export function textBeforeChange({ file, commits = [], base, repoRoot }) {
  const revision = revisionBeforeChange({ commits, base, repoRoot });
  const { status, stdout } = spawnSync('git', ['show', `${revision}:${file}`], { cwd: repoRoot, encoding: 'utf-8' });

  return status === 0 ? stdout : null;
}
