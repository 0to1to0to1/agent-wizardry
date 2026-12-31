import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cwd } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { changedLines, isOnChangedLine } from './changed-lines.mjs';

const JSCPD = fileURLToPath(new URL('../node_modules/.bin/jscpd', import.meta.url));
const REPORT_FILE = 'jscpd-report.json';
const SOURCE_FORMATS = 'typescript,tsx,javascript,jsx';
const DEFAULT_MIN_LINES = '5';
const DEFAULT_MIN_TOKENS = '50';
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;

const USAGE = `Finds copied code (jscpd) and reports only the copies that touch the lines a scope changed.

Usage:
  node duplication-changed-lines.mjs --path <folder>... [--min-lines <n>] [--min-tokens <n>] [--ignore <glob>]... [--pattern <glob>] [--commit <hash>]... [--base <branch>] <files>

The folders are scanned whole, so a change copied from existing code is found too.`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: {
    path: { type: 'string', multiple: true, default: [] },
    pattern: { type: 'string' },
    'min-lines': { type: 'string', default: DEFAULT_MIN_LINES },
    'min-tokens': { type: 'string', default: DEFAULT_MIN_TOKENS },
    ignore: { type: 'string', multiple: true, default: [] },
    commit: { type: 'string', multiple: true, default: [] },
    base: { type: 'string' },
  },
});
if (values.path.length === 0) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const existingScopeFolders = values.path.filter((folder) => existsSync(path.resolve(repoRoot, folder)));
if (existingScopeFolders.length === 0) {
  console.log(`No scope folder exists, nothing was scanned: ${values.path.join(', ')}`);
  process.exit(EXIT_FAILED);
}

const outputFolder = mkdtempSync(path.join(os.tmpdir(), 'duplication-'));
const ignoreArgs = values.ignore.length > 0 ? ['--ignore', values.ignore.join(',')] : [];
const patternArgs = values.pattern ? ['--pattern', values.pattern] : [];
const scanArgs = [
  '--min-lines',
  values['min-lines'],
  '--min-tokens',
  values['min-tokens'],
  '--format',
  SOURCE_FORMATS,
  ...ignoreArgs,
  ...patternArgs,
];
spawnSync(JSCPD, [...existingScopeFolders, ...scanArgs, '--absolute', '--reporters', 'json', '--output', outputFolder, '--silent'], {
  cwd: repoRoot,
  encoding: 'utf-8',
});
const reportPath = path.join(outputFolder, REPORT_FILE);
const duplicates = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, 'utf-8')).duplicates : null;
rmSync(outputFolder, { recursive: true, force: true });
if (duplicates === null) {
  console.log('jscpd wrote no report: the copy check could not run.');
  process.exit(EXIT_FAILED);
}

const checkedFiles = new Set(files);
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const toFragment = ({ name, start, end }) => ({ file: path.relative(repoRoot, name), start, end });

function touchesChange({ file, start, end }) {
  if (!checkedFiles.has(file)) return false;

  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset).some((line) => isOnChangedLine(changed, file, line));
}

const newCopies = duplicates
  .map(({ firstFile, secondFile, lines }) => ({ first: toFragment(firstFile), second: toFragment(secondFile), lines }))
  .filter(({ first, second }) => touchesChange(first) || touchesChange(second))
  .map((copy) => (touchesChange(copy.first) ? copy : { ...copy, first: copy.second, second: copy.first }));

for (const { first, second, lines } of newCopies) {
  console.log(`${first.file}:${first.start}-${first.end}  copies  ${second.file}:${second.start}-${second.end}  (${lines} lines)`);
}
console.log(`${newCopies.length} copied block(s) touch changed lines.`);
process.exit(newCopies.length > 0 ? EXIT_FAILED : EXIT_OK);
