import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bunfigText, formatMutationReport, mutateRanges, planMutationRuns, strykerConfig, summarizeReport } from '../scripts/mutation-plan.mjs';

const WEB = { name: 'web', root: 'apps/web' };
const API = { name: 'api', root: 'apps/api' };
const isTestFile = (file) => /\.test\.tsx?$/.test(file);
const projectOf = (file) => [WEB, API].find((project) => file.startsWith(`${project.root}/`)) ?? null;
const BUN_TEST = { bunArgs: ['--isolate'], preloads: ['/repo/setup-dom.ts'], env: { TZ: 'UTC' } };
const bunTestOf = () => BUN_TEST;

function plan(changed) {
  return planMutationRuns({ changed: new Map(Object.entries(changed)), isTestFile, projectOf, bunTestOf });
}

function mutant(overrides) {
  return {
    id: '1',
    mutatorName: 'EqualityOperator',
    replacement: 'price >= 0',
    status: 'Killed',
    location: { start: { line: 3, column: 10 }, end: { line: 3, column: 19 } },
    ...overrides,
  };
}

function report({ mutants, tests = [] }) {
  return {
    files: { 'src/price.ts': { mutants } },
    testFiles: { 'src/price.test.ts': { tests } },
  };
}

test('mutates each block of consecutive changed lines as one range', () => {
  const changed = new Map([['apps/web/src/price.ts', new Set([3, 4, 5, 9])]]);

  const ranges = mutateRanges(changed);

  assert.deepEqual(ranges, ['apps/web/src/price.ts:3-5', 'apps/web/src/price.ts:9-9']);
});

test('mutates a new file whole, because every line of it is changed', () => {
  const changed = new Map([['apps/web/src/price.ts', 'all']]);

  const ranges = mutateRanges(changed);

  assert.deepEqual(ranges, ['apps/web/src/price.ts']);
});

test('groups the changed sources and tests by project, with paths relative to the project root', () => {
  const changed = { 'apps/web/src/price.ts': new Set([2]), 'apps/web/src/price.test.ts': 'all', 'apps/api/src/total.ts': new Set([7]), 'apps/api/src/total.test.ts': new Set([1]) };

  const { runs } = plan(changed);

  assert.deepEqual(runs, [
    { project: 'api', projectRoot: 'apps/api', mutate: ['src/total.ts:7-7'], testFiles: ['src/total.test.ts'], bun: BUN_TEST },
    { project: 'web', projectRoot: 'apps/web', mutate: ['src/price.ts:2-2'], testFiles: ['src/price.test.ts'], bun: BUN_TEST },
  ]);
});

test('never mutates tests, stories, type declarations or files that are not code, because a fault there says nothing about the code', () => {
  const changed = {
    'apps/web/src/price.ts': new Set([2]),
    'apps/web/src/price.test.ts': 'all',
    'apps/web/src/Price.stories.tsx': 'all',
    'apps/web/src/types.d.ts': 'all',
    'apps/web/src/messages.json': 'all',
  };

  const { runs } = plan(changed);

  assert.deepEqual(runs[0].mutate, ['src/price.ts:2-2']);
});

test('does not run a project whose sources changed without a changed test, and names the reason', () => {
  const changed = { 'apps/web/src/price.ts': new Set([2]) };

  const { runs, notRun } = plan(changed);

  assert.deepEqual({ runs, notRun }, { runs: [], notRun: [{ file: 'apps/web/src/price.ts', reason: 'no changed test in project web' }] });
});

test('does not run a source outside any project, and names the reason', () => {
  const changed = { 'tools/script.ts': new Set([1]) };

  const { notRun } = plan(changed);

  assert.deepEqual(notRun, [{ file: 'tools/script.ts', reason: 'not in a project' }]);
});

test('does not run a project without a bun unit test target, and names the reason', () => {
  const changed = { 'apps/web/src/price.ts': new Set([2]), 'apps/web/src/price.test.ts': 'all' };

  const { runs, notRun } = planMutationRuns({ changed: new Map(Object.entries(changed)), isTestFile, projectOf, bunTestOf: () => null });

  assert.deepEqual({ runs, notRun }, { runs: [], notRun: [{ file: 'apps/web/src/price.ts', reason: 'no bun unit test target in project web' }] });
});

test('configures an in-place run of the bun runner with the given tests, test arguments and report file, no environment, because the config is written to disk, and time for a first run of many test files', () => {
  const run = { project: 'web', projectRoot: 'apps/web', mutate: ['src/price.ts:2-2'], testFiles: ['src/price.test.ts'], bun: BUN_TEST };

  const config = strykerConfig({ run, reportFile: '/runtime/web.json', bunfigFile: '/runtime/web.bunfig.toml', runnerPath: '/checks/runner.js' });

  assert.deepEqual(
    { inPlace: config.inPlace, mutate: config.mutate, plugins: config.plugins, report: config.jsonReporter.fileName, bun: config.bun },
    { inPlace: true, mutate: ['src/price.ts:2-2'], plugins: ['/checks/runner.js'], report: '/runtime/web.json', bun: { testFiles: ['src/price.test.ts'], bunArgs: ['--config=/runtime/web.bunfig.toml', '--isolate'], timeout: 300_000 } },
  );
});

test('lists the survived and not covered mutants with their repository path and line', () => {
  const mutants = [
    mutant({ id: '1', status: 'Killed', killedBy: ['t1'], coveredBy: ['t1'] }),
    mutant({ id: '2', status: 'Survived', coveredBy: ['t1'] }),
    mutant({ id: '3', status: 'NoCoverage', mutatorName: 'StringLiteral', replacement: '""', location: { start: { line: 2, column: 30 } } }),
  ];

  const summary = summarizeReport({ report: report({ mutants }), projectRoot: 'apps/web' });

  assert.deepEqual(
    { survived: summary.survived, noCoverage: summary.noCoverage },
    {
      survived: [{ file: 'apps/web/src/price.ts', line: 3, mutator: 'EqualityOperator', replacement: 'price >= 0' }],
      noCoverage: [{ file: 'apps/web/src/price.ts', line: 2, mutator: 'StringLiteral', replacement: '""' }],
    },
  );
});

test('lists a test that reaches mutants but is the first to catch none of them, by its path from the repository root', () => {
  const mutants = [mutant({ id: '1', status: 'Killed', killedBy: ['t1'], coveredBy: ['t1', 't2'] }), mutant({ id: '2', status: 'Survived', coveredBy: ['t2'] })];
  const tests = [
    { id: 't1', name: 'src/price.test.ts > shows free for a price of 0' },
    { id: 't2', name: 'src/price.test.ts > returns a string' },
  ];

  const summary = summarizeReport({ report: report({ mutants, tests }), projectRoot: 'apps/web' });

  assert.deepEqual(summary.testsWithoutKill, ['apps/web/src/price.test.ts > returns a string']);
});

test('counts the mutants of each status', () => {
  const mutants = [mutant({ status: 'Killed' }), mutant({ status: 'Timeout' }), mutant({ status: 'Survived' }), mutant({ status: 'NoCoverage' })];

  const summary = summarizeReport({ report: report({ mutants }), projectRoot: 'apps/web' });

  assert.deepEqual(summary.counts, { total: 4, killed: 2, survived: 1, noCoverage: 1 });
});

const WEB_RESULT = {
  project: 'web',
  summary: {
    counts: { total: 2, killed: 1, survived: 1, noCoverage: 0 },
    survived: [{ file: 'apps/web/src/price.ts', line: 3, mutator: 'EqualityOperator', replacement: 'price >= 0' }],
    noCoverage: [],
    testsWithoutKill: [],
  },
};

test('reports each survivor as path, line, mutator and replacement', () => {
  const text = formatMutationReport({ results: [WEB_RESULT], notRun: [] });

  assert.match(text, /apps\/web\/src\/price\.ts:3 {2}EqualityOperator -> price >= 0/);
});

test('reports each file not run with its reason', () => {
  const notRun = [{ file: 'apps/api/src/total.ts', reason: 'no changed test in project api' }];

  const text = formatMutationReport({ results: [], notRun });

  assert.match(text, /apps\/api\/src\/total\.ts: no changed test in project api/);
});

test('reports the not covered mutants as one line per file with their lines, because a file changed without a test can hold many', () => {
  const noCoverage = [3, 3, 7].map((line) => ({ file: 'apps/web/src/Page.tsx', line, mutator: 'ConditionalExpression', replacement: 'true' }));
  const result = { project: 'web', summary: { counts: { total: 3, killed: 0, survived: 0, noCoverage: 3 }, survived: [], noCoverage, testsWithoutKill: [] } };

  const text = formatMutationReport({ results: [result], notRun: [] });

  assert.match(text, /Not covered:\n {2}apps\/web\/src\/Page\.tsx: 3 mutants on lines 3, 7$/m);
});

test('leaves out files with markup, because most mistakes planted there change only the look, which stories prove', () => {
  const changed = {
    'apps/web/src/price.ts': new Set([2]),
    'apps/web/src/price.test.ts': 'all',
    'apps/web/src/PriceTable.tsx': 'all',
    'apps/web/src/PriceLabel.jsx': 'all',
  };

  const { runs, notRun } = plan(changed);

  assert.deepEqual({ mutate: runs[0].mutate, notRun }, { mutate: ['src/price.ts:2-2'], notRun: [] });
});

test('leaves out integration specs, test support folders and migrations, because no unit test proves them', () => {
  const changed = {
    'apps/web/src/price.ts': new Set([2]),
    'apps/web/src/price.test.ts': 'all',
    'apps/web/src/price.spec.ts': 'all',
    'apps/web/src/test/all-routes/priceRoutes.ts': 'all',
    'apps/web/src/tests/price.matrix.ts': 'all',
    'apps/web/src/__tests__/fixtures/price.ts': 'all',
    'apps/web/migrations/2026-add-price.ts': 'all',
  };

  const { runs, notRun } = plan(changed);

  assert.deepEqual({ mutate: runs[0].mutate, notRun }, { mutate: ['src/price.ts:2-2'], notRun: [] });
});

test('lists the setup files as test preloads of the bunfig, in their order, because the runner loads them there before the mutated files', () => {
  const text = bunfigText(['/repo/setup-dom.ts', '/repo/setup-library.ts']);

  assert.equal(text, '[test]\npreload = ["/repo/setup-dom.ts", "/repo/setup-library.ts"]\n');
});

test('does not run a source the battle only deleted lines from, because no changed line is left to mutate', () => {
  const changed = { 'apps/web/src/price.ts': new Set(), 'apps/web/src/price.test.ts': 'all' };

  const { runs } = plan(changed);

  assert.deepEqual(runs, []);
});
