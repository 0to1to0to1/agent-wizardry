import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { cwd } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { changedLines, isOnChangedLine } from './changed-lines.mjs';

const PROJECT_TSC = 'node_modules/.bin/tsc';
const FALLBACK_TSC = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
const ERROR_LINE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;
const CONFIG_ERROR_LINE = /^(?:\S+: )?error TS\d+:/;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;

const USAGE = `Typechecks a tsconfig and reports only the errors on the lines a scope changed in the given files.

Usage:
  node typecheck-changed-lines.mjs --tsconfig <path> [--commit <hash>]... [--base <branch>] <files>

Uses the project's TypeScript (${PROJECT_TSC}), or the one installed with the global checks.`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { tsconfig: { type: 'string' }, commit: { type: 'string', multiple: true, default: [] }, base: { type: 'string' } },
});
if (!values.tsconfig) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const projectTsc = path.join(repoRoot, PROJECT_TSC);
const [command, prefixArgs] = existsSync(projectTsc) ? [projectTsc, []] : [process.execPath, [FALLBACK_TSC]];
const { stdout, stderr } = spawnSync(command, [...prefixArgs, '-p', values.tsconfig, '--noEmit', '--pretty', 'false'], {
  cwd: repoRoot,
  encoding: 'utf-8',
});

const outputLines = `${stdout}${stderr}`.split('\n');
const configErrors = outputLines.filter((line) => CONFIG_ERROR_LINE.test(line) && !ERROR_LINE.test(line));
if (configErrors.length > 0) {
  console.log(`The tsconfig could not be used:\n${configErrors.join('\n')}`);
  process.exit(EXIT_FAILED);
}

const checkedFiles = new Set(files);
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const errors = outputLines
  .map((line) => line.match(ERROR_LINE))
  .filter(Boolean)
  .map(([, file, line, column, code, message]) => ({
    file: path.relative(repoRoot, path.resolve(repoRoot, file)),
    line: Number(line),
    column,
    code,
    message,
  }))
  .filter(({ file, line }) => checkedFiles.has(file) && isOnChangedLine(changed, file, line));

for (const { file, line, column, code, message } of errors) {
  console.log(`${file}:${line}:${column}  ${code}  ${message}`);
}
console.log(`${errors.length} strict type error(s) on changed lines.`);
process.exit(errors.length > 0 ? EXIT_FAILED : EXIT_OK);
