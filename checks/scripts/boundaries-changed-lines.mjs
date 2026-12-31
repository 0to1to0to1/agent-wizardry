import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cwd } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { changedLines, isOnChangedLine } from './changed-lines.mjs';

const DEPCRUISE = fileURLToPath(new URL('../node_modules/.bin/depcruise', import.meta.url));
const ERROR_SEVERITY = 'error';
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;

const USAGE = `Checks import boundaries (dependency-cruiser) and reports only the imports on the lines a scope changed.
It reads the whole roots, so a cycle through unchanged files is found, and keeps their graph in the cache folder,
so the next run reads only the files that changed.

Usage:
  node boundaries-changed-lines.mjs --config <dependency-cruiser config> --root <folder>... --cache <folder> [--tsconfig <path>] [--commit <hash>]... [--base <branch>] <files>`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: {
    config: { type: 'string' },
    root: { type: 'string', multiple: true, default: [] },
    cache: { type: 'string' },
    tsconfig: { type: 'string' },
    commit: { type: 'string', multiple: true, default: [] },
    base: { type: 'string' },
  },
});
const hasRequiredOptions = values.config && values.root.length > 0 && values.cache;
if (!hasRequiredOptions) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const tsconfigArgs = values.tsconfig ? ['--ts-config', values.tsconfig] : [];
const cruise = spawnSync(DEPCRUISE, [...values.root, '--config', values.config, ...tsconfigArgs, '--cache', values.cache, '--output-type', 'json'], {
  cwd: repoRoot,
  encoding: 'utf-8',
  maxBuffer: MAX_OUTPUT_BYTES,
});
if (cruise.status !== EXIT_OK && !cruise.stdout) {
  console.log(`dependency-cruiser could not run:\n${cruise.stderr}`);
  process.exit(EXIT_FAILED);
}

function importLine(file, specifier) {
  const absolute = path.join(repoRoot, file);
  if (!existsSync(absolute)) return null;

  const quotedSpecifiers = [`'${specifier}'`, `"${specifier}"`, `\`${specifier}\``];
  const index = readFileSync(absolute, 'utf-8')
    .split('\n')
    .findIndex((line) => quotedSpecifiers.some((quoted) => line.includes(quoted)));

  return index === -1 ? null : index + 1;
}

const checkedFiles = new Set(files);
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const violations = JSON.parse(cruise.stdout)
  .summary.violations.filter(({ from }) => checkedFiles.has(from))
  .map((violation) => ({ ...violation, line: importLine(violation.from, violation.unresolvedTo ?? violation.to) }))
  .filter(({ from, line }) => line !== null && isOnChangedLine(changed, from, line));

for (const { from, line, to, rule } of violations) {
  const level = rule.severity === ERROR_SEVERITY ? 'error' : 'warning';
  console.log(`${from}:${line}  ${rule.name}  ${level}  imports ${to}`);
}

const errorCount = violations.filter(({ rule }) => rule.severity === ERROR_SEVERITY).length;
console.log(`${errorCount} boundary error(s) on changed lines, ${violations.length - errorCount} warning(s).`);
process.exit(errorCount > 0 ? EXIT_FAILED : EXIT_OK);
