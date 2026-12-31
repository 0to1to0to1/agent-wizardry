import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const RECORD_FILE = '.ai-tools-manifest.json';
export const STATUS = { OK: 'OK', MISSING: 'MISSING', STALE: 'STALE', EXTRA: 'EXTRA', CHANGED: 'CHANGED', CONFLICT: 'CONFLICT' };

const LINK = 'link';
const FILE = 'file';
const OTHER = 'other';
const EXCLUDE_START = '# >>> ai-install: this block is rewritten, do not edit';
const EXCLUDE_END = '# <<< ai-install';
const EXCLUDE_BLOCK = new RegExp(`${EXCLUDE_START}\n[\\s\\S]*?${EXCLUDE_END}\n`);

const hashOf = (content) => createHash('sha256').update(content).digest('hex');

export const linkItem = (file, target) => ({ file, kind: LINK, value: target, target });
export const fileItem = (file, content) => ({ file, kind: FILE, value: hashOf(content), content });

export function git(checkoutRoot, args) {
  const { status, stdout, stderr } = spawnSync('git', args, { cwd: checkoutRoot, encoding: 'utf-8' });
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${stderr.trim()}`);

  return stdout.trim();
}

export function trackedFiles(checkoutRoot, paths) {
  if (paths.length === 0) return [];

  return git(checkoutRoot, ['ls-files', '-z', '--', ...paths]).split('\0').filter(Boolean);
}

export function readRecord(checkoutRoot) {
  const recordPath = path.join(checkoutRoot, RECORD_FILE);
  const saved = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf-8')) : {};

  return { links: {}, files: {}, hiddenSkills: [], ...saved };
}

export function writeRecord(checkoutRoot, record) {
  writeFileSync(path.join(checkoutRoot, RECORD_FILE), `${JSON.stringify(record, null, 2)}\n`);
}

function stateOnDisk(absolute) {
  const stats = lstatSync(absolute, { throwIfNoEntry: false });
  if (!stats) return null;
  if (stats.isSymbolicLink()) return { kind: LINK, value: readlinkSync(absolute) };
  if (stats.isFile()) return { kind: FILE, value: hashOf(readFileSync(absolute)) };

  return { kind: OTHER };
}

function isReachedThroughLink(checkoutRoot, file) {
  let parent = path.dirname(file);
  while (!existsSync(path.join(checkoutRoot, parent))) parent = path.dirname(parent);

  return realpathSync(path.join(checkoutRoot, parent)) !== path.join(realpathSync(checkoutRoot), parent);
}

function isUnchangedSinceInstall({ file, state, record }) {
  const recorded = state.kind === LINK ? record.links[file] : record.files[file];

  return recorded !== undefined && recorded === state.value;
}

const isEditedCopy = ({ file, state, record }) => state.kind === FILE && file in record.files;

function wantedStatus({ item, state, isTeamPath, record }) {
  if (isTeamPath) return STATUS.CONFLICT;
  if (!state) return STATUS.MISSING;
  if (state.kind === item.kind && state.value === item.value) return STATUS.OK;

  const known = { file: item.file, state, record };
  if (isUnchangedSinceInstall(known)) return STATUS.STALE;

  return isEditedCopy(known) ? STATUS.CHANGED : STATUS.CONFLICT;
}

function leftoverStatus({ file, state, isTeamPath, record }) {
  if (!state || isTeamPath) return null;

  const known = { file, state, record };
  if (isUnchangedSinceInstall(known)) return STATUS.EXTRA;

  return isEditedCopy(known) ? STATUS.CHANGED : null;
}

export function planFiles({ checkoutRoot, items, record }) {
  const wantedFiles = new Set(items.map(({ file }) => file));
  const recordedFiles = new Set([...Object.keys(record.links), ...Object.keys(record.files)]);
  const leftovers = [...recordedFiles].filter((file) => !wantedFiles.has(file));
  const tracked = new Set(trackedFiles(checkoutRoot, [...wantedFiles, ...leftovers]));
  const contextOf = (file) => ({
    state: stateOnDisk(path.join(checkoutRoot, file)),
    isTeamPath: tracked.has(file) || isReachedThroughLink(checkoutRoot, file),
    record,
  });

  return [
    ...items.map((item) => ({ ...item, status: wantedStatus({ item, ...contextOf(item.file) }) })),
    ...leftovers.map((file) => ({ file, status: leftoverStatus({ file, ...contextOf(file) }) })).filter(({ status }) => status),
  ];
}

export function applyFiles({ checkoutRoot, plan, record }) {
  const links = {};
  const files = {};
  for (const { file, kind, value, target, content, status } of plan) {
    const absolute = path.join(checkoutRoot, file);
    const isRemovedFirst = status === STATUS.STALE || status === STATUS.EXTRA;
    const isWritten = status === STATUS.STALE || status === STATUS.MISSING;
    if (isRemovedFirst) rmSync(absolute);
    if (isWritten) {
      mkdirSync(path.dirname(absolute), { recursive: true });
      if (kind === LINK) symlinkSync(target, absolute);
      else writeFileSync(absolute, content);
    }

    if (status === STATUS.CHANGED) files[file] = record.files[file];
    if (isWritten || status === STATUS.OK) (kind === LINK ? links : files)[file] = value;
  }

  return { links, files };
}

export function writeExcludeBlock(checkoutRoot, files) {
  const excludePath = path.resolve(checkoutRoot, git(checkoutRoot, ['rev-parse', '--git-path', 'info/exclude']));
  const current = existsSync(excludePath) ? readFileSync(excludePath, 'utf-8') : '';
  const block = [EXCLUDE_START, ...files.map((file) => `/${file}`), EXCLUDE_END, ''].join('\n');
  const separator = current === '' || current.endsWith('\n') ? '' : '\n';
  const next = EXCLUDE_BLOCK.test(current) ? current.replace(EXCLUDE_BLOCK, () => block) : `${current}${separator}${block}`;

  mkdirSync(path.dirname(excludePath), { recursive: true });
  writeFileSync(excludePath, next);
}
