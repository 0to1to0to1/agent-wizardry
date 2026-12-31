import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../challenge-stats.mjs', import.meta.url));
const BRANCH = 'feature/invoice';
const STATUS = `# Status: feature-invoice
| Id | Status | Start | Began | Ended | Note |
|---|---|---|---|---|---|
| Challenge | in progress | | 2026-12-31 09:00 | | |
| M1 | done | | 2026-12-31 09:00 | 2026-12-31 11:00 | |
| M1.1 | done | | 2026-12-31 09:00 | 2026-12-31 10:00 | |
| M1.2 | done | | 2026-12-31 10:00 | 2026-12-31 11:00 | |

## Ideas
- I1. Keep this line.
`;

let root;
let statusFile;

const at = (time) => new Date(`2026-12-31T${time}`).toISOString();
const run = () => spawnSync(process.execPath, [SCRIPT, statusFile, '--logs', path.join(root, 'logs')], { encoding: 'utf-8', env: { ...process.env, TZ: 'UTC' } });
const cellsOf = (work) => {
  const line = readFileSync(statusFile, 'utf-8').split('## Numbers')[1]?.split('\n').find((row) => row.startsWith(`| ${work} |`));

  return line?.split('|').slice(2, -1).map((cell) => cell.trim());
};

function answer({ time, id, written = 0, cached = 0, model = 'claude-haiku-5-5', branch = BRANCH }) {
  return { type: 'assistant', timestamp: at(time), gitBranch: branch, message: { id, model, content: [], usage: { output_tokens: written, cache_read_input_tokens: cached } } };
}

const message = (time) => ({ type: 'user', timestamp: at(time), gitBranch: BRANCH, message: { content: 'Go on' } });
const toolResult = (time) => ({ type: 'user', timestamp: at(time), gitBranch: BRANCH, message: { content: [{ type: 'tool_result' }] } });

function writeLog(file, records) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, records.map((record) => JSON.stringify(record)).join('\n'));
}

function writeAgent(name, title, records) {
  const file = path.join(root, 'logs/checkout/session/subagents', `agent-${name}`);
  writeLog(`${file}.jsonl`, records);
  writeFileSync(`${file}.meta.json`, JSON.stringify({ description: title }));
}

const writeSession = (records) => writeLog(path.join(root, 'logs/checkout/session.jsonl'), records);

beforeEach(() => {
  process.env.TZ = 'UTC';
  root = mkdtempSync(path.join(os.tmpdir(), 'challenge-stats-'));
  statusFile = path.join(root, 'feature-invoice/status.md');
  mkdirSync(path.dirname(statusFile));
  mkdirSync(path.join(root, 'logs'));
  writeFileSync(statusFile, STATUS);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('adds up all runs of a spell, and shows its time from start to end', () => {
  writeAgent('a', 'M1.1 period end', [message('09:00'), answer({ time: '09:10', id: '1', written: 5000, cached: 90000 })]);
  writeAgent('b', 'M1.1 period end, new coder', [message('09:20'), answer({ time: '09:25', id: '2', written: 3000, cached: 10000 })]);

  run();

  assert.deepEqual(cellsOf('M1.1'), ['haiku-5-5', '60', '15', '8', '100']);
});

test('counts a tool that runs long as work, and the wait for the next message not', () => {
  writeAgent('a', 'M1.1', [message('09:00'), answer({ time: '09:01', id: '1' }), toolResult('09:09'), answer({ time: '09:10', id: '2' }), message('09:50'), answer({ time: '09:52', id: '3' })]);

  run();

  assert.equal(cellsOf('M1.1')[2], '12');
});

test('counts an answer once when the log holds it in several lines', () => {
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 }), answer({ time: '09:02', id: '1', written: 4000 })]);

  run();

  assert.equal(cellsOf('M1.1')[3], '4');
});

test('gives the tokens of the main session to the spell that was running', () => {
  writeSession([
    answer({ time: '08:30', id: '1', written: 1000 }),
    answer({ time: '09:30', id: '2', written: 2000 }),
    answer({ time: '10:00', id: '3', written: 3000 }),
  ]);

  run();

  assert.equal(cellsOf('Main session, M1.1')[3], '2');
  assert.equal(cellsOf('Main session, M1.2')[3], '3');
  assert.equal(cellsOf('Main session, other')[3], '1');
});

test('names both spells when two ran at the same time', () => {
  writeFileSync(statusFile, STATUS.replace('2026-12-31 10:00 | 2026-12-31 11:00', '2026-12-31 09:00 | 2026-12-31 11:00'));
  writeSession([answer({ time: '09:30', id: '1', written: 2000 })]);

  run();

  assert.equal(cellsOf('Main session, M1.1 + M1.2')[3], '2');
});

test('leaves out the work of another branch', () => {
  writeSession([answer({ time: '09:30', id: '1', written: 2000 }), answer({ time: '09:31', id: '2', written: 7000, branch: 'other' })]);
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '3', written: 9000, branch: 'other' })]);

  run();

  assert.equal(cellsOf('Total')[3], '2');
});

test('shows an agent without a spell under its title', () => {
  writeAgent('a', 'Check the plan | round 1', [answer({ time: '08:01', id: '1', written: 4000 })]);

  run();

  assert.equal(cellsOf('Check the plan / round 1')[3], '4');
});

test('changes only its own section, also when another section follows it', () => {
  writeFileSync(statusFile, `${STATUS}\n## Numbers\nold\n\n## Missed\n- X1. Keep this too.\n`);
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 })]);

  run();
  const text = readFileSync(statusFile, 'utf-8');

  assert.ok(text.startsWith(STATUS));
  assert.ok(text.endsWith('\n\n## Missed\n- X1. Keep this too.\n'));
  assert.doesNotMatch(text, /^old$/m);
});

test('gives the same file when it runs twice', () => {
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 })]);
  run();
  const first = readFileSync(statusFile, 'utf-8');

  run();

  assert.equal(readFileSync(statusFile, 'utf-8'), first);
});

test('keeps the saved numbers of work whose logs are deleted', () => {
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 })]);
  writeAgent('b', 'Check the plan', [answer({ time: '08:01', id: '2', written: 6000 })]);
  run();
  rmSync(path.join(root, 'logs/checkout'), { recursive: true });
  writeAgent('c', 'M1.2', [answer({ time: '10:01', id: '3', written: 1000 })]);

  run();

  assert.equal(cellsOf('M1.1')[3], '4');
  assert.equal(cellsOf('Check the plan')[3], '6');
  assert.equal(cellsOf('Total')[3], '11');
});

test('works with an old status table that has no times', () => {
  writeFileSync(statusFile, '# Status: feature-invoice\n| Id | Status | Start | Note |\n|---|---|---|---|\n| M1.1 | done | | |\n');
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 })]);

  run();

  assert.deepEqual(cellsOf('M1.1'), ['haiku-5-5', '', '0', '4', '0']);
});

test('reads a log whose last line is still being written', () => {
  writeAgent('a', 'M1.1', [answer({ time: '09:01', id: '1', written: 4000 })]);
  const log = path.join(root, 'logs/checkout/session/subagents/agent-a.jsonl');
  writeFileSync(log, `${readFileSync(log, 'utf-8')}\n{"type":"assis`);

  run();

  assert.equal(cellsOf('M1.1')[3], '4');
});

test('stops and changes nothing when the log no longer holds token counts', () => {
  const record = answer({ time: '09:01', id: '1' });
  delete record.message.usage;
  writeAgent('a', 'M1.1', [record]);

  const { status, stderr } = run();

  assert.equal(status, 1);
  assert.match(stderr, /format/);
  assert.equal(readFileSync(statusFile, 'utf-8'), STATUS);
});

test('stops and changes nothing when no log belongs to the task', () => {
  const { status, stderr } = run();

  assert.equal(status, 1);
  assert.match(stderr, /feature-invoice/);
  assert.equal(readFileSync(statusFile, 'utf-8'), STATUS);
});
