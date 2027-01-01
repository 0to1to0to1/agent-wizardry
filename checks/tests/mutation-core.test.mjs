import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { runMutation } from '../scripts/mutation-core.mjs';
import { EXIT_CODES } from '../scripts/run-checks-core.mjs';

const SURVIVOR_REPORT = {
  files: { 'src/price.ts': { mutants: [{ id: '1', mutatorName: 'EqualityOperator', replacement: 'price >= 0', status: 'Survived', coveredBy: ['t1'], location: { start: { line: 2, column: 1 } } }] } },
  testFiles: { 'src/price.test.ts': { tests: [{ id: 't1', name: 'returns a string' }] } },
};

let repo;
let base;

function git(...args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf-8' }).stdout.trim();
}

function write(file, content) {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

function commitAll(message) {
  git('add', '.');
  git('commit', '--quiet', '-m', message);
}

function fakeStryker({ exitCode = 0, writeReport = true, createTempFolder = false, changeFile = null, requiredEnv = null, requiredPreload = null }) {
  const script = path.join(repo, '..', `fake-stryker-${path.basename(repo)}.mjs`);
  writeFileSync(
    script,
    `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(process.argv[3], 'utf-8'));
if (${JSON.stringify(requiredEnv)} && process.env[${JSON.stringify(requiredEnv)}] !== 'test') process.exit(3);
const configFlag = config.bun.bunArgs.find((arg) => arg.startsWith('--config='));
if (${JSON.stringify(requiredPreload)} && !readFileSync(configFlag.slice('--config='.length), 'utf-8').includes(${JSON.stringify(requiredPreload)})) process.exit(4);
if (${createTempFolder}) mkdirSync('.stryker-tmp/backup-x', { recursive: true });
if (${JSON.stringify(changeFile)}) writeFileSync(${JSON.stringify(changeFile)}, 'instrumented');
if (${writeReport}) writeFileSync(config.jsonReporter.fileName, ${JSON.stringify(JSON.stringify(SURVIVOR_REPORT))});
process.exit(${exitCode});
`,
  );

  return script;
}

function mutate(strykerScript) {
  return runMutation({
    repoRoot: repo,
    runtimeRoot: path.join(repo, '.runtime'),
    base,
    isTestFile: (file) => file.endsWith('.test.ts'),
    projectOf: (file) => (file.startsWith('web/') ? { name: 'web', root: 'web' } : null),
    bunTestOf: () => ({ bunArgs: [], preloads: ['/repo/setup-dom.ts'], env: { MUTATION_TEST_MARKER: 'test' } }),
    strykerScript,
    runnerPath: '/checks/runner.js',
  });
}

beforeEach(() => {
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'mutation-core-test-')));
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  write('.gitignore', '.runtime/\n');
  write('web/src/price.ts', 'export const a = 1;\n');
  commitAll('base');
  base = git('rev-parse', 'HEAD');
  write('web/src/price.ts', 'export const a = 1;\nexport const b = 2;\n');
  write('web/src/price.test.ts', 'test();\n');
  commitAll('battle');
});

afterEach(() => {
  rmSync(path.join(repo, '..', `fake-stryker-${path.basename(repo)}.mjs`), { force: true });
  rmSync(repo, { recursive: true, force: true });
});

test('refuses to run while a file the battle changed has uncommitted changes, because the run overwrites it in place', () => {
  write('web/src/price.ts', 'export const a = 3;\n');

  const { exitCode, text } = mutate(fakeStryker({}));

  assert.deepEqual({ exitCode, refused: /uncommitted changes.*web\/src\/price\.ts/s.test(text) }, { exitCode: EXIT_CODES.NOT_VERIFIED, refused: true });
});

test('reports the survivors of a finished run with their repository path', () => {
  const { exitCode, text } = mutate(fakeStryker({}));

  assert.deepEqual({ exitCode, survivor: text.includes('web/src/price.ts:2  EqualityOperator -> price >= 0') }, { exitCode: EXIT_CODES.PASSED, survivor: true });
});

test('removes the temporary folder the run created in the project', () => {
  mutate(fakeStryker({ createTempFolder: true }));

  assert.equal(existsSync(path.join(repo, 'web/.stryker-tmp')), false);
});

test('keeps the backup folder and reports an error when the run leaves a mutated file changed', () => {
  const { exitCode, text } = mutate(fakeStryker({ exitCode: 1, createTempFolder: true, changeFile: 'src/price.ts' }));

  assert.deepEqual(
    { exitCode, backupKept: existsSync(path.join(repo, 'web/.stryker-tmp')), named: /left changed.*web\/src\/price\.ts/s.test(text) },
    { exitCode: EXIT_CODES.FAILED, backupKept: true, named: true },
  );
});

test('reports an error with the log path when the run writes no report', () => {
  const { exitCode, text } = mutate(fakeStryker({ exitCode: 1, writeReport: false }));

  assert.deepEqual({ exitCode, logNamed: /web: ERROR -> .*web\.log/.test(text) }, { exitCode: EXIT_CODES.FAILED, logNamed: true });
});

test('reports not verified when the battle changed no source that can be mutated', () => {
  write('web/src/price.test.ts', 'test(2);\n');
  commitAll('tests only');
  base = git('rev-parse', 'HEAD~1');

  const { exitCode } = mutate(fakeStryker({}));

  assert.equal(exitCode, EXIT_CODES.NOT_VERIFIED);
});

test('passes the project test environment to the run through its process, so no value is written to disk', () => {
  const { exitCode } = mutate(fakeStryker({ requiredEnv: 'MUTATION_TEST_MARKER' }));

  assert.equal(exitCode, EXIT_CODES.PASSED);
});

test('writes the setup files into the bunfig the run names', () => {
  const { exitCode } = mutate(fakeStryker({ requiredPreload: '/repo/setup-dom.ts' }));

  assert.equal(exitCode, EXIT_CODES.PASSED);
});

const savedPackageRun = () => JSON.parse(readFileSync(path.join(repo, '.runtime/package-runs.jsonl'), 'utf-8'));

test('saves the mistakes that no test noticed, so the analytics can show if Stryker helps', () => {
  mutate(fakeStryker({}));

  const { branch, commits, packages, files, found } = savedPackageRun();
  assert.deepEqual({ branch, commits, packages, files, found }, {
    branch: 'main',
    commits: [base, git('rev-parse', 'HEAD')],
    packages: ['@stryker-mutator/core'],
    files: ['web/src/price.ts'],
    found: [{ package: '@stryker-mutator/core', file: 'web/src/price.ts', what: 'EqualityOperator -> price >= 0' }],
  });
});

test('saves a crashed run as a run without a result', () => {
  mutate(fakeStryker({ exitCode: 1, writeReport: false }));

  assert.equal(savedPackageRun().found, null);
});
