import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { buildPage, summaryOf } from '../page.mjs';
import { readStatus } from '../records.mjs';
import { agentRun, STATUS } from './sample.mjs';

let root;

const RUNS = [
  agentRun({ works: ['M1.1'], usd: 10 }),
  ...['M1.2', 'M2.1', 'M2.2'].map((battle) => agentRun({ works: [battle], usd: 0 })),
  agentRun({ works: ['M1.1'], kind: 'fix', misses: ['X1'], usd: 2 }),
  agentRun({ works: ['M1.2'], kind: 'fix', misses: ['X3'], usd: 2 }),
  agentRun({ works: ['M2.1'], kind: 'fix', misses: ['X5'], usd: 2 }),
];

function addWork(folder, statusText = STATUS, runs = RUNS) {
  const target = path.join(root, folder);
  mkdirSync(target, { recursive: true });
  writeFileSync(path.join(target, 'status.md'), statusText);
  if (runs) writeFileSync(path.join(target, 'runs.jsonl'), runs.map((run) => JSON.stringify(run)).join('\n'));
}

const pageText = () => readFileSync(buildPage(root), 'utf-8');

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'analytics-page-'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('sums up one adventure: cost, time, result, size, first time right, and the time lost on mistakes', () => {
  const summary = summaryOf({ name: 'feature-price', status: readStatus(STATUS), runs: RUNS });

  assert.deepEqual(
    {
      usd: summary.usd,
      minutes: summary.minutes,
      perRequirement: summary.usdPerRequirement,
      files: summary.files,
      lines: summary.lines,
      firstTimeRight: summary.firstTimeRight,
      missMinutes: summary.missMinutes,
      corrections: summary.corrections,
    },
    { usd: 16, minutes: 120, perRequirement: 2, files: 12, lines: 340, firstTimeRight: 0.5, missMinutes: 56, corrections: 1 },
  );
});

const firstTimeRight = (runs, statusText = STATUS) => summaryOf({ name: 'a', status: readStatus(statusText), runs }).firstTimeRight;
const builds = (...battles) => battles.map((battle) => agentRun({ works: [battle] }));

test('leaves a battle that only fixes mistakes out of "right the first time", because the battle that made them counts', () => {
  const text = STATUS.replace(/\| X[1-5] .*\n/g, '');

  const share = firstTimeRight([...builds('M1.1', 'M1.2', 'M2.1'), agentRun({ works: ['M2.2'], kind: 'fix', misses: ['X6'] })], text);

  assert.equal(share, 2 / 3);
});

test('counts a battle as wrong when its fix run names no mistake, because nobody knows who made it', () => {
  const text = STATUS.replace(/\| X\d .*\n/g, '');

  const share = firstTimeRight([...builds('M1.1', 'M1.2', 'M2.1', 'M2.2'), agentRun({ works: ['M1.2'], kind: 'fix' })], text);

  assert.equal(share, 0.75);
});

test('sums up each kind of audit over all work, with its cost, whatever the order of its checklists', () => {
  const audit = (title, usd) => agentRun({ title, kind: 'audit', usd });
  addWork('tasks/one', STATUS, [audit('Audit M1: code, over-engineering and tests', 2), audit('Audit M2: tests, code, over-engineering', 1), audit('Audit M1: check of findings', 0.5)]);
  addWork('tasks/two', STATUS, [audit('Audit M1: security', 3)]);

  const audits = pageText().split('Which audits find true problems?')[1].split('</table>')[0];

  const rows = [...audits.matchAll(/<tr>(<td>.*?)<\/tr>/g)].map(([, cells]) => [...cells.matchAll(/<td>(.*?)<\/td>/g)].map(([, cell]) => cell));
  assert.deepEqual(rows, [
    ['check of findings', '—', '—', '—', '$0.50'],
    ['code, over-engineering, tests', '12', '8', '4', '$3.00'],
    ['security', '2', '0', '0', '$3.00'],
  ]);
});

test('uses the time of the side quest itself, because it has no missions', () => {
  const text = '# Status: center-price\n| Id | Status | Began | Ended |\n|---|---|---|---|\n| Side quest | done | 2026-12-31 10:00 | 2026-12-31 10:40 |\n| M1.1 | done | 2026-12-31 10:10 | 2026-12-31 10:30 |\n';

  assert.equal(summaryOf({ name: 'center-price', status: readStatus(text), runs: [] }).minutes, 40);
});

test('gives no cost for a requirement when the result is not written down', () => {
  const status = readStatus(STATUS.replace('Result: 8 of 9 requirements proven\n', ''));

  assert.equal(summaryOf({ name: 'a', status, runs: RUNS }).usdPerRequirement, null);
});

test('shows adventures and side quests apart', () => {
  addWork('tasks/feature-price');
  addWork('side-quests/center-price');

  const [, adventures, sideQuests] = pageText().split(/<h2>(?:Adventures|Side quests)/);

  assert.match(adventures, /feature-price/);
  assert.doesNotMatch(adventures, /center-price/);
  assert.match(sideQuests, /center-price/);
});

test('leaves out a task without saved runs, because nothing was measured', () => {
  addWork('tasks/old-task', STATUS, null);

  assert.doesNotMatch(pageText(), /old-task/);
});

test('compares first and last mistakes only from 3 on each side, because fewer prove nothing', () => {
  addWork('tasks/six-mistakes');
  const extra = [7, 8, 9].map((n) => `| X${n} | Late one | app | M2.1 | audit | end of adventure | coder | 2026-12-31 11:30 | 2026-12-31 11:45 |`).join('\n');
  addWork('tasks/nine-mistakes', STATUS.replace('\n\n## Questions', `\n${extra}\n\n## Questions`));

  const comparison = pageText().split('First mistakes against the last ones')[1];

  assert.match(comparison, /six-mistakes<\/td>(<td[^>]*>[^<]*<\/td>)*<td[^>]*>too few/);
  assert.match(comparison, /nine-mistakes<\/td>(<td[^>]*>[^<]*<\/td>)*<td[^>]*>2\.7 times/);
});

test('writes text from the records as text, never as a tag', () => {
  addWork('tasks/feature-price', STATUS.replace('Test reads the wrong row', '<script>x</script>'));

  const text = pageText();

  assert.doesNotMatch(text, /<script>x/);
  assert.match(text, /&lt;script&gt;x/);
});

test('shows the check packages of each adventure, and all adventures together first', () => {
  const problem = { package: 'knip', file: 'a.ts', what: 'unused file' };
  const packageRun = (found) => JSON.stringify({ at: '2026-12-31T10:00:00.000Z', branch: 'x', packages: ['knip'], files: ['a.ts'], seconds: 2, found });
  for (const [name, found] of [['one', [problem]], ['two', []]]) {
    addWork(`tasks/${name}`);
    writeFileSync(path.join(root, 'tasks', name, 'packages.jsonl'), packageRun(found));
  }

  const packages = pageText().split('Which check packages help?')[1].split('</table>')[0];

  const rows = [...packages.matchAll(/<tr>(<td>.*?)<\/tr>/g)].map(([, cells]) => [...cells.matchAll(/<td>(.*?)<\/td>/g)].map(([, cell]) => cell));
  assert.deepEqual(rows, [
    ['All together', 'knip', '2', '4 s', '1', '0', '1', '0'],
    ['one', 'knip', '1', '2 s', '1', '0', '1', '0'],
    ['two', 'knip', '1', '2 s', '0', '0', '0', '0'],
  ]);
});
