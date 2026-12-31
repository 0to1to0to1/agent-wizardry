import { spawnSync } from 'node:child_process';
import { cwd } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { changedLines, isOnChangedLine } from './changed-lines.mjs';

const KNIP = fileURLToPath(new URL('../node_modules/.bin/knip', import.meta.url));
const ALL_LINES = 'all';
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;

const USAGE = `Finds dead code (knip) and reports only what a scope added: a new unused file, or an unused export or type on a changed line.

Usage:
  node dead-code-changed-lines.mjs --config <knip config> [--commit <hash>]... [--base <branch>] <files>`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { config: { type: 'string' }, commit: { type: 'string', multiple: true, default: [] }, base: { type: 'string' } },
});
if (!values.config) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const knip = spawnSync(KNIP, ['--config', values.config, '--reporter', 'json', '--include', 'files,exports,types', '--no-progress'], {
  cwd: repoRoot,
  encoding: 'utf-8',
  maxBuffer: MAX_OUTPUT_BYTES,
});

let report;
try {
  report = JSON.parse(knip.stdout);
} catch {
  console.log(`knip could not run:\n${knip.stdout}${knip.stderr}`);
  process.exit(EXIT_FAILED);
}

const checkedFiles = new Set(files);
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const isNewFile = (file) => changed.get(file) === ALL_LINES;

const findings = report.issues
  .filter(({ file }) => checkedFiles.has(file))
  .flatMap(({ file, files: unusedFiles, exports, types }) => [
    ...(unusedFiles.length > 0 && isNewFile(file) ? [{ file, kind: 'unused file', name: '' }] : []),
    ...exports
      .filter(({ line }) => isOnChangedLine(changed, file, line))
      .map(({ name, line }) => ({ file: `${file}:${line}`, kind: 'unused export', name })),
    ...types
      .filter(({ line }) => isOnChangedLine(changed, file, line))
      .map(({ name, line }) => ({ file: `${file}:${line}`, kind: 'unused type', name })),
  ]);

for (const { file, kind, name } of findings) {
  console.log(`${file}  ${kind}  ${name}`.trimEnd());
}
console.log(`${findings.length} piece(s) of dead code added.`);
process.exit(findings.length > 0 ? EXIT_FAILED : EXIT_OK);
