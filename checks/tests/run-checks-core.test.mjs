import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { EXIT_CODES, exitCodeFor, formatReport, parseRunArgs, runChecks } from '../scripts/run-checks-core.mjs';

const KEPT_LOG_RUNS = 10;

let workFolder;

beforeEach(() => {
  workFolder = mkdtempSync(path.join(os.tmpdir(), 'run-checks-core-test-'));
});

afterEach(() => rmSync(workFolder, { recursive: true, force: true }));

function nodeCheck(name, script, extra = {}) {
  return { name, command: process.execPath, args: ['-e', script], ...extra };
}

function run(checks) {
  return runChecks({ checks, repoRoot: workFolder, logsRoot: path.join(workFolder, 'logs') });
}

const waitForFile = (file) =>
  `const fs = require('node:fs'); const end = Date.now() + 5000; while (!fs.existsSync(${JSON.stringify(file)}) && Date.now() < end) {} process.exit(fs.existsSync(${JSON.stringify(file)}) ? 0 : 1)`;
const writeFile = (file) => `require('node:fs').writeFileSync(${JSON.stringify(file)}, 'x')`;

test('reads the level and every repeated commit flag', () => {
  const args = parseRunArgs(['--level', 'battle', '--commit', 'aaa', '--commit', 'bbb']);

  assert.deepEqual(args, { level: 'battle', commits: ['aaa', 'bbb'], files: [], base: undefined, verbose: false });
});

test('rejects an unknown level', () => {
  assert.throws(() => parseRunArgs(['--level', 'task']), /Unknown level: task/);
});

test('rejects the final level without a base, because there is no default branch', () => {
  assert.throws(() => parseRunArgs(['--level', 'final']), /final needs --base/);
});

test('rejects the battle level without a commit, because it must check committed work', () => {
  assert.throws(() => parseRunArgs(['--level', 'battle']), /battle needs --commit/);
});

test('marks a check that exits with 0 as passed and one that exits otherwise as failed', async () => {
  const results = await run([nodeCheck('passing', 'process.exit(0)'), nodeCheck('failing', 'process.exit(1)')]);

  assert.deepEqual(
    results.map(({ status }) => status),
    ['PASS', 'FAIL'],
  );
});

test('passes a failed typecheck whose only errors are in story files', async () => {
  const storyError = 'console.log("libs/ui/Button.stories.tsx(1,1): error TS2322: wrong type."); process.exit(1)';

  const [result] = await run([nodeCheck('typecheck', storyError, { ignoreStoryErrors: true })]);

  assert.deepEqual([result.status, result.detail], ['PASS', 'story errors ignored']);
});

test('passes a failed typecheck whose errors are all outside the files it must guard, because old broken files must not block a story battle', async () => {
  const otherStoryError = 'console.log("libs/ui/Card.stories.tsx(1,1): error TS2322: wrong type."); process.exit(1)';

  const [result] = await run([nodeCheck('typecheck', otherStoryError, { failOnlyOnErrorsIn: ['libs/ui/Button.stories.tsx'] })]);

  assert.deepEqual([result.status, result.detail], ['PASS', 'errors outside the changed stories ignored']);
});

test('fails a typecheck with an error in a file it must guard', async () => {
  const ownStoryError = 'console.log("libs/ui/Button.stories.tsx(1,1): error TS2322: wrong type."); process.exit(1)';

  const [result] = await run([nodeCheck('typecheck', ownStoryError, { failOnlyOnErrorsIn: ['libs/ui/Button.stories.tsx'] })]);

  assert.equal(result.status, 'FAIL');
});

test('fails a guarded typecheck with no recognizable type error, because the failure may be a crash', async () => {
  const crash = 'console.log("Error: spawn tsc ENOENT"); process.exit(1)';

  const [result] = await run([nodeCheck('typecheck', crash, { failOnlyOnErrorsIn: ['libs/ui/Button.stories.tsx'] })]);

  assert.equal(result.status, 'FAIL');
});

test('accepts the exit codes a check declares as passing, because a fixer exits 1 after fixing', async () => {
  const [result] = await run([nodeCheck('auto-fix', 'process.exit(1)', { passingExitCodes: [0, 1] })]);

  assert.equal(result.status, 'PASS');
});

test('keeps only the last ten log runs', async () => {
  const logsRoot = path.join(workFolder, 'logs');
  for (let run = 0; run < KEPT_LOG_RUNS + 2; run += 1) {
    mkdirSync(path.join(logsRoot, `2020-01-01-00-00-${String(run).padStart(2, '0')}`), { recursive: true });
  }

  await runChecks({ checks: [nodeCheck('passing', 'process.exit(0)')], repoRoot: workFolder, logsRoot });

  assert.equal(readdirSync(logsRoot).length, KEPT_LOG_RUNS);
});

test('writes the output of a failed check to the log it names', async () => {
  const [result] = await run([nodeCheck('failing', 'console.log("broken"); process.exit(1)')]);

  assert.equal(existsSync(path.join(workFolder, result.detail)), true);
});

test('prints one line per check in the report format', () => {
  const results = [
    { name: 'Biome', status: 'PASS', detail: '' },
    { name: 'typecheck web', status: 'FAIL', detail: 'logs/run/02-typecheck-web.log' },
    { name: 'related tests', status: 'SKIP', detail: 'no changed source files' },
  ];

  const report = formatReport('level: changes', results, '2026-10-13 14:20');

  assert.equal(
    report,
    [
      'Checks (level: changes, 2026-10-13 14:20)',
      'PASS  Biome',
      'FAIL  typecheck web  -> logs/run/02-typecheck-web.log',
      'SKIP  related tests: no changed source files',
    ].join('\n'),
  );
});

test('exits with the failure code when any check failed', () => {
  const code = exitCodeFor([{ status: 'PASS' }, { status: 'FAIL' }, { status: 'SKIP' }]);

  assert.equal(code, EXIT_CODES.FAILED);
});

test('exits with the success code when nothing failed and a check ran', () => {
  const code = exitCodeFor([{ status: 'PASS' }, { status: 'SKIP' }]);

  assert.equal(code, EXIT_CODES.PASSED);
});

test('exits with the not-verified code when every check skipped, because a skip is never a pass', () => {
  const code = exitCodeFor([{ status: 'SKIP' }, { status: 'SKIP' }]);

  assert.equal(code, EXIT_CODES.NOT_VERIFIED);
});

test('exits with the not-verified code when the level has no checks', () => {
  const code = exitCodeFor([]);

  assert.equal(code, EXIT_CODES.NOT_VERIFIED);
});

test('reads every repeated file flag', () => {
  const args = parseRunArgs(['--level', 'commit', '--file', 'a.ts', '--file', 'b.ts']);

  assert.deepEqual(args.files, ['a.ts', 'b.ts']);
});

test('rejects the commit level without a file, because the gate checks the files a commit names', () => {
  assert.throws(() => parseRunArgs(['--level', 'commit']), /commit needs --file/);
});

test('runs independent checks at the same time, so a run takes as long as its slowest check', async () => {
  const marker = path.join(workFolder, 'second-started');

  const results = await run([nodeCheck('first', waitForFile(marker)), nodeCheck('second', writeFile(marker))]);

  assert.deepEqual(
    results.map(({ status }) => status),
    ['PASS', 'PASS'],
  );
});

test('runs a check that writes files before the others start, because they must read the fixed files', async () => {
  const marker = path.join(workFolder, 'fixed');

  const results = await run([nodeCheck('reader', `process.exit(require('node:fs').existsSync(${JSON.stringify(marker)}) ? 0 : 1)`), nodeCheck('fixer', writeFile(marker), { writesFiles: true })]);

  assert.deepEqual(
    results.map(({ name, status }) => [name, status]),
    [
      ['reader', 'PASS'],
      ['fixer', 'PASS'],
    ],
  );
});

test('hands over the output and the time of each check that ran, so its findings can be saved', async () => {
  const finished = [];

  await runChecks({
    checks: [nodeCheck('boundaries', "console.log('one problem'); process.exit(1)"), { name: 'dead code', skipReason: 'no files' }],
    repoRoot: workFolder,
    logsRoot: path.join(workFolder, 'logs'),
    onFinished: ({ seconds, ...check }) => finished.push({ ...check, isTimed: seconds > 0 }),
  });

  assert.deepEqual(finished, [{ name: 'boundaries', hasPassed: false, output: 'one problem\n', isTimed: true }]);
});
