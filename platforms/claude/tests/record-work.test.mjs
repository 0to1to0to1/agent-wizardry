import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../record-work.mjs', import.meta.url));
const BRANCH = 'feature/invoice';
const STATUS = `# Status: feature-invoice
| Id | Status | Start | Began | Ended | Note |
|---|---|---|---|---|---|
| Adventure | in progress | | 2026-12-31 09:00 | | |
| M1 | done | | 2026-12-31 09:00 | 2026-12-31 11:00 | |
| M1.1 | done | | 2026-12-31 09:00 | 2026-12-31 10:00 | |
| M1.2 | done | | 2026-12-31 10:00 | 2026-12-31 11:00 | |

## Missed
| Id | What | Kind | Made in | Found in | Stage | Should be caught in | Found at | Fixed at |
|---|---|---|---|---|---|---|---|---|
| X1 | Wrong row | app | M1.1 | card | same battle | coder | 2026-12-31 09:40 | 2026-12-31 09:50 |
`;
const SIDE_QUEST = `# Status: center-price
| Id | Status | Began | Ended |
|---|---|---|---|
| Side quest | done | 2026-12-31 09:00 | 2026-12-31 09:30 |
| M1.1 | done | 2026-12-31 09:10 | 2026-12-31 09:20 |
`;

let root;

const statusFile = (folder = 'tasks/feature-invoice') => path.join(root, folder, 'status.md');
const at = (time) => new Date(`2026-12-31T${time}Z`).toISOString();
const run = (folder) => spawnSync(process.execPath, [SCRIPT, statusFile(folder), '--logs', path.join(root, 'logs'), '--checkout', path.join(root, 'checkout')], { encoding: 'utf-8', env: { ...process.env, TZ: 'UTC' } });
const savedRuns = (folder) =>
  readFileSync(path.join(path.dirname(statusFile(folder)), 'runs.jsonl'), 'utf-8').trim().split('\n').map((line) => JSON.parse(line));
const written = (runs) => runs.map(({ tokens }) => tokens.written);

function answer({ time, id, written: output = 0, usage = {}, model = 'claude-sonnet-5-5', branch = BRANCH }) {
  return { type: 'assistant', timestamp: at(time), gitBranch: branch, effort: 'medium', message: { id, model, content: [], usage: { input_tokens: 0, output_tokens: output, cache_read_input_tokens: 0, ...usage } } };
}

const message = (time, content = 'Go on') => ({ type: 'user', timestamp: at(time), gitBranch: BRANCH, message: { content } });
const toolResult = (time) => message(time, [{ type: 'tool_result' }]);

function writeLog(file, records) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, records.map((record) => JSON.stringify(record)).join('\n'));
}

function writeAgent(name, title, records, session = 'session') {
  const file = path.join(root, 'logs/checkout', session, 'subagents', `agent-${name}`);
  writeLog(`${file}.jsonl`, records);
  writeFileSync(`${file}.meta.json`, JSON.stringify({ description: title }));
}

const writeSession = (records, session = 'session') => writeLog(path.join(root, 'logs/checkout', `${session}.jsonl`), records);

function addStatus(folder, text) {
  mkdirSync(path.dirname(statusFile(folder)), { recursive: true });
  writeFileSync(statusFile(folder), text);
}

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'record-work-'));
  addStatus('tasks/feature-invoice', STATUS);
  mkdirSync(path.join(root, 'logs'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('saves one line for each agent run, with its place, model, effort, tokens, price and time', () => {
  const usage = { input_tokens: 1000, cache_read_input_tokens: 1_000_000, cache_creation_input_tokens: 300_000, cache_creation: { ephemeral_5m_input_tokens: 200_000, ephemeral_1h_input_tokens: 100_000 } };
  writeAgent('a', 'M1.1 fix X1: read the saved row', [message('09:40'), answer({ time: '09:45', id: '1', written: 10_000, usage })]);

  run();

  assert.deepEqual(savedRuns(), [
    {
      source: 'checkout/session/subagents/agent-a',
      who: 'agent',
      title: 'M1.1 fix X1: read the saved row',
      works: ['M1.1'],
      kind: 'fix',
      misses: ['X1'],
      model: 'sonnet-5-5',
      effort: 'medium',
      tokens: { new: 301_000, readAgain: 1_000_000, written: 10_000 },
      usd: 1.102,
      began: at('09:40'),
      ended: at('09:45'),
      workMin: 5,
      waitMin: 0,
    },
  ]);
});

test('asks the higher price of Haiku 5.5 for a prompt over 100,000 tokens', () => {
  const price = (tokens) => answer({ time: '09:01', id: String(tokens), model: 'claude-haiku-5-5', usage: { cache_read_input_tokens: tokens } });
  writeAgent('a', 'M1.1: short', [price(100_000)]);
  writeAgent('b', 'M1.2: long', [price(200_000)]);

  run();

  assert.deepEqual(savedRuns().map(({ usd }) => usd), [0.001, 0.01]);
});

test('saves no price for a model that the price list does not know, instead of guessing', () => {
  writeAgent('a', 'M1.1: new', [answer({ time: '09:01', id: '1', model: 'claude-unknown-9', written: 5 })]);

  const { stdout } = run();

  assert.equal(savedRuns()[0].usd, null);
  assert.match(stdout, /no known price for unknown-9/);
});

test('counts a tool that runs up to 10 minutes as work, a longer gap as waiting, and the time before a new message not at all', () => {
  writeAgent('a', 'M1.1: price', [message('09:00'), answer({ time: '09:01', id: '1' }), toolResult('09:09'), answer({ time: '09:10', id: '2' }), toolResult('09:40'), message('10:30'), answer({ time: '10:32', id: '3' })]);

  run();

  const [{ workMin, waitMin }] = savedRuns();
  assert.deepEqual({ workMin, waitMin }, { workMin: 12, waitMin: 30 });
});

test('counts an answer once, also when a second session holds a copy of it', () => {
  const copied = answer({ time: '09:01', id: '1', written: 4000 });
  writeSession([copied, copied]);
  writeSession([copied, answer({ time: '09:02', id: '2', written: 1000 })], 'session-2');

  run();

  assert.equal(written(savedRuns()).reduce((total, value) => total + value, 0), 5000);
});

test('splits the main session by battle, by mistake, and by the time before the build', () => {
  writeSession([
    answer({ time: '08:30', id: '1', written: 1 }),
    answer({ time: '09:30', id: '2', written: 2 }),
    answer({ time: '09:45', id: '3', written: 3 }),
    answer({ time: '10:00', id: '4', written: 4 }),
    answer({ time: '11:30', id: '5', written: 5 }),
  ]);

  run();

  assert.deepEqual(
    savedRuns().map(({ who, kind, works, misses, tokens }) => [who, kind, works, misses, tokens.written]),
    [
      ['main', 'plan', [], [], 1],
      ['main', 'main', ['M1.1'], [], 2],
      ['main', 'main', ['M1.1'], ['X1'], 3],
      ['main', 'main', ['M1.2'], [], 4],
      ['main', 'main', [], [], 5],
    ],
  );
});

test('gives the main session between two battles to the mission that is running', () => {
  addStatus('tasks/feature-invoice', STATUS.replace('2026-12-31 10:00 | 2026-12-31 11:00', '2026-12-31 10:20 | 2026-12-31 10:40'));
  writeSession([answer({ time: '10:10', id: '1' }), answer({ time: '11:30', id: '2' })]);

  run();

  assert.deepEqual(savedRuns().map(({ kind, works }) => [kind, works]), [['main', ['M1']], ['main', []]]);
});

test('does not call work "before the build" when no battle has a time, because that is not known', () => {
  addStatus('tasks/feature-invoice', '# Status: old\n| Id | Status |\n|---|---|\n| M1.1 | done |\n');
  writeSession([answer({ time: '09:30', id: '1' })]);

  run();

  assert.equal(savedRuns()[0].kind, 'main');
});

test('names both battles when two ran at the same time', () => {
  addStatus('tasks/feature-invoice', STATUS.replace('2026-12-31 10:00 | 2026-12-31 11:00', '2026-12-31 09:00 | 2026-12-31 11:00'));
  writeSession([answer({ time: '09:30', id: '1' })]);

  run();

  assert.deepEqual(savedRuns()[0].works, ['M1.1', 'M1.2']);
});

test('leaves out another branch, and counts the branches of later missions', () => {
  writeSession([
    answer({ time: '09:30', id: '1', written: 2 }),
    answer({ time: '09:31', id: '2', written: 7, branch: `${BRANCH}-m2` }),
    answer({ time: '09:32', id: '3', written: 5, branch: `${BRANCH}-mobile` }),
  ]);
  writeAgent('a', 'M1.1: other', [answer({ time: '09:01', id: '4', written: 1, branch: 'other' })]);

  run();

  assert.deepEqual(written(savedRuns()), [9]);
});

test('finds a side quest by the session that wrote its status, on any branch, within its time', () => {
  addStatus('side-quests/center-price', SIDE_QUEST);
  const own = message('09:00', 'Write side-quests/center-price/status.md');
  writeSession([own, answer({ time: '08:50', id: '1', written: 1, branch: 'main' }), answer({ time: '09:05', id: '2', written: 2, branch: 'main' }), answer({ time: '09:40', id: '3', written: 4 })]);
  writeSession([answer({ time: '09:05', id: '4', written: 8 })], 'session-2');
  writeAgent('a', 'M1.1: center the price', [answer({ time: '09:12', id: '5', written: 16 })]);

  run('side-quests/center-price');

  assert.deepEqual(written(savedRuns('side-quests/center-price')), [2, 16]);
});

test('does not count a side quest again in the adventure on the same branch', () => {
  addStatus('side-quests/center-price', SIDE_QUEST);
  writeSession([message('09:00', 'Write side-quests/center-price/status.md'), answer({ time: '09:05', id: '1', written: 1 }), answer({ time: '09:45', id: '2', written: 2 })]);
  writeAgent('a', 'M1.1: center the price', [answer({ time: '09:12', id: '3', written: 4 })]);

  run();

  assert.deepEqual(written(savedRuns()), [2]);
});

test('writes the numbers into the status file and builds the page', () => {
  writeAgent('a', 'M1.1: price', [answer({ time: '09:01', id: '1', written: 4000 })]);

  run();

  assert.match(readFileSync(statusFile(), 'utf-8'), /## Numbers\n[\s\S]*\| M1\.1 \| sonnet-5-5 \| 1 \| 0 \|/);
  assert.match(readFileSync(path.join(root, 'analytics.html'), 'utf-8'), /feature-invoice/);
});

test('gives the same files when it runs twice', () => {
  writeAgent('a', 'M1.1: price', [answer({ time: '09:01', id: '1', written: 4000 })]);
  run();
  const first = [readFileSync(statusFile(), 'utf-8'), savedRuns()];

  run();

  assert.deepEqual([readFileSync(statusFile(), 'utf-8'), savedRuns()], first);
});

test('keeps the saved runs whose logs are deleted', () => {
  writeAgent('a', 'M1.1: price', [answer({ time: '09:01', id: '1', written: 4 })]);
  run();
  rmSync(path.join(root, 'logs/checkout'), { recursive: true });
  writeAgent('b', 'M1.2: letter', [answer({ time: '10:01', id: '2', written: 1 })]);

  run();

  assert.deepEqual(written(savedRuns()), [4, 1]);
});

test('reads a log whose last line is still being written', () => {
  writeAgent('a', 'M1.1: price', [answer({ time: '09:01', id: '1', written: 4 })]);
  const log = path.join(root, 'logs/checkout/session/subagents/agent-a.jsonl');
  writeFileSync(log, `${readFileSync(log, 'utf-8')}\n{"type":"assis`);

  run();

  assert.deepEqual(written(savedRuns()), [4]);
});

test('stops and changes nothing when the log no longer holds token counts', () => {
  const record = answer({ time: '09:01', id: '1' });
  delete record.message.usage;
  writeAgent('a', 'M1.1: price', [record]);

  const { status, stderr } = run();

  assert.equal(status, 1);
  assert.match(stderr, /format/);
  assert.equal(readFileSync(statusFile(), 'utf-8'), STATUS);
});

test('stops and changes nothing when no log belongs to the work', () => {
  const { status, stderr } = run();

  assert.equal(status, 1);
  assert.match(stderr, /feature-invoice/);
  assert.equal(existsSync(path.join(root, 'analytics.html')), false);
});

const packageRun = ({ time, branch = BRANCH }) => ({ at: at(time), branch, packages: ['knip'], files: ['a.ts'], seconds: 1, found: [] });

function writePackageRuns(runs) {
  const folder = path.join(root, 'checkout/.local-tools-runtime');
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'package-runs.jsonl'), runs.map((line) => `${JSON.stringify(line)}\n`).join(''));
}

const savedPackageTimes = (folder) =>
  readFileSync(path.join(path.dirname(statusFile(folder)), 'packages.jsonl'), 'utf-8').trim().split('\n').map((line) => JSON.parse(line).at);

test('saves the package runs of the branch, also of a later mission, and shows them in Numbers', () => {
  writeSession([message('09:00'), answer({ time: '09:05', id: '1' })]);
  writePackageRuns([packageRun({ time: '09:10' }), packageRun({ time: '09:20', branch: `${BRANCH}-m2` }), packageRun({ time: '09:30', branch: 'other' })]);

  run();

  assert.deepEqual(savedPackageTimes(), [at('09:10'), at('09:20')]);
  assert.match(readFileSync(statusFile(), 'utf-8'), /\| knip \| 2 \| 2 s \| 0 \| 0 \| 0 \| 0 \|/);
});

test('keeps saved package runs when a worktree is gone, and adds no run twice', () => {
  writeSession([message('09:00'), answer({ time: '09:05', id: '1' })]);
  writePackageRuns([packageRun({ time: '09:10' })]);
  run();
  run();
  writePackageRuns([packageRun({ time: '09:40' })]);

  run();

  assert.deepEqual(savedPackageTimes(), [at('09:10'), at('09:40')]);
});

test('gives the package runs during a side quest to the side quest only', () => {
  addStatus('side-quests/center-price', SIDE_QUEST);
  writeSession([message('09:05', 'side-quests/center-price/status.md'), answer({ time: '09:06', id: '1' }), answer({ time: '10:30', id: '2' })]);
  writePackageRuns([packageRun({ time: '09:15' }), packageRun({ time: '10:30' })]);

  run();
  run('side-quests/center-price');

  assert.deepEqual([savedPackageTimes(), savedPackageTimes('side-quests/center-price')], [[at('10:30')], [at('09:15')]]);
});
