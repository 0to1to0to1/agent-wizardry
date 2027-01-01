import assert from 'node:assert/strict';
import { test } from 'node:test';

import { missNumbers, workRows, withNumbers } from '../numbers.mjs';
import { readStatus } from '../records.mjs';
import { agentRun, at, mainRun, STATUS } from './sample.mjs';

const status = readStatus(STATUS);
const rowOf = (rows, work) => rows.find((row) => row.work === work);
const missOf = (runs, id, from = status) => missNumbers(from, runs).find((miss) => miss.id === id);

test('adds the main session and every run of a battle to its row', () => {
  const runs = [
    agentRun({ works: ['M1.1'], usd: 1.2 }),
    agentRun({ works: ['M1.1'], kind: 'fix', misses: ['X1'], usd: 0.3 }),
    mainRun({ works: ['M1.1'], kind: 'main', usd: 1.5 }),
  ];

  const row = rowOf(workRows(status, runs), 'M1.1');

  assert.deepEqual(
    { model: row.model, builds: row.builds, fixRuns: row.fixRuns, agentMin: row.agentMin, written: row.written, all: row.all, usd: row.usd },
    { model: 'coder-model', builds: 1, fixRuns: 1, agentMin: 20, written: 3000, all: 30000, usd: 3 },
  );
});

test('shows the work around the battles of a mission after them, and then the total of the mission', () => {
  const runs = [mainRun({ works: ['M1'], kind: 'main' }), agentRun({ works: ['M1'], kind: 'audit' }), agentRun({ works: ['M1'], kind: 'cases' })];

  const works = workRows(status, runs).map(({ work }) => work);

  assert.deepEqual(works, ['M1.1', 'M1.2', 'M1 cases', 'M1 audit', 'M1 main session', 'M1 total', 'M2.1', 'M2.2', 'M2 total', 'Total']);
});

test('adds everything of a mission to its total, and counts nothing twice in the total of the work', () => {
  const runs = [
    agentRun({ works: ['M1.1'], usd: 1 }),
    agentRun({ works: ['M1.1'], kind: 'audit', usd: 2 }),
    agentRun({ works: ['M1'], kind: 'audit', usd: 4 }),
    agentRun({ works: ['M1'], kind: 'cases', usd: 8 }),
    mainRun({ works: ['M1'], kind: 'main', usd: 16 }),
    agentRun({ works: ['M2.1'], usd: 32 }),
    agentRun({ kind: 'plan', usd: 64 }),
  ];

  const rows = workRows(status, runs);

  assert.deepEqual(['M1 total', 'M2 total', 'Total'].map((work) => rowOf(rows, work).usd), [31, 32, 127]);
});

test('gives a side quest no total of a mission, because it has no missions', () => {
  const sideQuest = readStatus('# Status: a\n| Id | Status |\n|---|---|\n| Side quest | done |\n| M1.1 | done |\n');

  const works = workRows(sideQuest, []).map(({ work }) => work);

  assert.deepEqual(works, ['M1.1', 'Total']);
});

test('shares the main session equally between two battles that ran at the same time', () => {
  const rows = workRows(status, [mainRun({ works: ['M2.1', 'M2.2'], kind: 'main', usd: 3 })]);

  assert.equal(rowOf(rows, 'M2.1').usd, 1.5);
  assert.equal(rowOf(rows, 'M2.2').usd, 1.5);
});

test('gives each kind of work outside a battle its own row, and the total adds them all', () => {
  const runs = [
    agentRun({ works: ['M1'], kind: 'audit', usd: 1 }),
    agentRun({ kind: 'audit', title: 'Audit end: refactor', usd: 2 }),
    agentRun({ kind: 'cases', usd: 4 }),
    agentRun({ kind: 'plan', usd: 8 }),
    mainRun({ kind: 'plan', usd: 16 }),
    mainRun({ kind: 'main', usd: 32 }),
    agentRun({ kind: 'other', usd: 64 }),
  ];

  const rows = workRows(status, runs);

  assert.deepEqual(
    ['M1 audit', 'Before the build', 'Test cases', 'Final audits', 'Main session, other', 'Other agents', 'Total'].map((work) => rowOf(rows, work).usd),
    [1, 24, 4, 2, 32, 64, 127],
  );
});

test('counts only the questions that the user answered as waiting for the user', () => {
  const rows = workRows(status, []);

  assert.equal(rowOf(rows, 'M1.2').userWaitMin, 3);
  assert.equal(rowOf(rows, 'M1.1').userWaitMin, 0);
});

test('measures a mistake from found to fixed, and since the build that made it', () => {
  const runs = [agentRun({ works: ['M1.1'], ended: '10:10' }), agentRun({ works: ['M1.1'], kind: 'fix', misses: ['X2'], usd: 0.12 }), mainRun({ works: ['M1.1'], misses: ['X2'], kind: 'main', usd: 0.3 })];

  const miss = missOf(runs, 'X2');

  assert.deepEqual({ delay: miss.delayMin, fix: miss.fixMin, runs: miss.fixRuns, usd: miss.usd, main: miss.mainUsd }, { delay: 10, fix: 6, runs: 1, usd: 0.12, main: 0.3 });
});

test('counts the delay of a mistake in the plan from the moment the plan was agreed', () => {
  assert.equal(missOf([], 'X5').delayMin, 110);
});

test('takes the time that the user needed for an answer off the time to fix', () => {
  const waiting = readStatus(STATUS.replace('2026-12-31 10:30 | 2026-12-31 10:33', '2026-12-31 10:42 | 2026-12-31 10:45'));

  assert.equal(missOf([], 'X3', waiting).fixMin, 5);
});

test('shares one fix run equally between the mistakes it fixed', () => {
  const runs = [agentRun({ works: ['M1.1'], kind: 'fix', misses: ['X1', 'X2'], usd: 0.5, written: 1000 })];

  assert.equal(missOf(runs, 'X1').usd, 0.25);
  assert.equal(missOf(runs, 'X2').written, 500);
});

test('leaves the time of a mistake empty and names it when a time is missing, instead of guessing', () => {
  const text = STATUS.replace('2026-12-31 10:20 | 2026-12-31 10:26', '2026-12-31 10:20 | ');

  const written = withNumbers(text, []);

  assert.equal(missOf([], 'X2', readStatus(text)).fixMin, null);
  assert.match(written, /Not measured:.*\n- X2: no time for found or fixed/);
});

test('names a fix run without a mistake id and a run without a known price', () => {
  const runs = [agentRun({ title: 'M1.1 fix: wrong row', works: ['M1.1'], kind: 'fix' }), agentRun({ title: 'M1.2: new', works: ['M1.2'], usd: null })];

  const written = withNumbers(STATUS, runs);

  assert.match(written, /- "M1\.1 fix: wrong row": no mistake id/);
  assert.match(written, /- "M1\.2: new": no known price/);
});

test('changes only its own section, also when another section follows, and gives the same text when it runs twice', () => {
  const text = `${STATUS}\n## Numbers\nold\n\n## Ideas\n- I1. Keep this.\n`;
  const runs = [agentRun({ works: ['M1.1'] })];

  const written = withNumbers(text, runs);

  assert.ok(written.startsWith(STATUS));
  assert.ok(written.endsWith('\n\n## Ideas\n- I1. Keep this.\n'));
  assert.doesNotMatch(written, /^old$/m);
  assert.equal(withNumbers(written, runs), written);
});

test('reads a cell that holds an escaped table border', () => {
  const text = STATUS.replace('Test reads the wrong row', 'Test reads a \\| b');

  assert.equal(readStatus(text).missed[0].What, 'Test reads a | b');
});

test('works with an old status file that has no lists and no times', () => {
  const old = readStatus('# Status: old\n| Id | Status | Start | Note |\n|---|---|---|---|\n| M1.1 | done | | |\n\n## Missed\n- X1. An old line.\n');

  const rows = workRows(old, [agentRun({ works: ['M1.1'] })]);

  assert.equal(rowOf(rows, 'M1.1').usd, 1);
  assert.deepEqual(missNumbers(old, []), []);
});

test('keeps the time zone out of the delay, because logs are in UTC and the table is in local time', () => {
  const runs = [{ ...agentRun({ works: ['M1.1'] }), ended: at('10:05') }];

  assert.equal(missOf(runs, 'X1').delayMin, 5);
});

const SIDE_QUEST_STATUS = `# Status: center-price

| Id | Status | Start | Began | Ended | Reverts | Corrections | Size | Note |
|---|---|---|---|---|---|---|---|---|
| Side quest | done | | 2026-12-31 10:00 | 2026-12-31 11:00 | | | | |
| M1.1 | done | | 2026-12-31 10:10 | 2026-12-31 10:50 | 0 | 0 | | |
`;
const packageRun = (branch, seconds = 1) => ({ at: at('10:30'), branch, isWholeBranch: false, packages: ['knip'], files: ['a.ts'], seconds, found: [] });
const packageTablesIn = (statusText, packageRuns) =>
  [...withNumbers(statusText, [], packageRuns).matchAll(/^(Check packages.*):\n\n\| Package .*\n\|[-|]+\n\| (knip \| \d+ \| \d+ s) /gm)].map(([, title, row]) => [title, row]);

test('shows the check packages of each mission in the order of the missions, and then all missions together', () => {
  const packageRuns = [packageRun('feature-price-m10', 4), packageRun('feature-price-m2', 2), packageRun('feature-price'), packageRun('feature-price')];

  const tables = packageTablesIn(STATUS, packageRuns);

  assert.deepEqual(tables, [
    ['Check packages of M1', 'knip | 2 | 2 s'],
    ['Check packages of M2', 'knip | 1 | 2 s'],
    ['Check packages of M10', 'knip | 1 | 4 s'],
    ['Check packages of all missions', 'knip | 4 | 8 s'],
  ]);
});

test('shows one table of check packages while only one mission has runs, because the summary would repeat it', () => {
  const tables = packageTablesIn(STATUS, [packageRun('feature-price')]);

  assert.deepEqual(tables, [['Check packages of M1', 'knip | 1 | 1 s']]);
});

test('shows one table of check packages for a side quest, also on the branch of a later mission', () => {
  const tables = packageTablesIn(SIDE_QUEST_STATUS, [packageRun('feature-price'), packageRun('feature-price-m2')]);

  assert.deepEqual(tables, [['Check packages', 'knip | 2 | 2 s']]);
});
