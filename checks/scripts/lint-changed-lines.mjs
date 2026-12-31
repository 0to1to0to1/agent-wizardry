import path from 'node:path';
import { cwd } from 'node:process';
import { parseArgs } from 'node:util';
import { ESLint } from 'eslint';

import { changedLines, isOnChangedLine } from './changed-lines.mjs';

const ERROR_SEVERITY = 2;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;

const USAGE = `Lints files and reports only the problems on the lines a scope changed.

Usage:
  node lint-changed-lines.mjs --config <eslint config> [--commit <hash>]... [--base <branch>] <files>

Without --commit or --base, the scope is the uncommitted changes. Errors fail; warnings are shown.`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { config: { type: 'string' }, commit: { type: 'string', multiple: true, default: [] }, base: { type: 'string' } },
});
if (!values.config) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const eslint = new ESLint({ overrideConfigFile: path.resolve(values.config), cwd: repoRoot, errorOnUnmatchedPattern: false });
const results = await eslint.lintFiles(files);

const problems = results.flatMap(({ filePath, messages }) => {
  const file = path.relative(repoRoot, filePath);

  return messages.filter(({ line }) => isOnChangedLine(changed, file, line)).map((message) => ({ file, ...message }));
});

for (const { file, line, column, ruleId, message, severity } of problems) {
  const level = severity === ERROR_SEVERITY ? 'error' : 'warning';
  console.log(`${file}:${line}:${column}  ${ruleId ?? 'parse'}  ${level}  ${message}`);
}

const errorCount = problems.filter(({ severity }) => severity === ERROR_SEVERITY).length;
console.log(`${errorCount} error(s) on changed lines, ${problems.length - errorCount} warning(s).`);
process.exit(errorCount > 0 ? EXIT_FAILED : EXIT_OK);
