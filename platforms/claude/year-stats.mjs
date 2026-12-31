#!/usr/bin/env node
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const DEFAULT_LOGS = path.join(os.homedir(), '.claude/projects');
const SESSION_LOGS = '*/*.jsonl';
const AGENT_LOGS = '*/*/subagents/**/*.jsonl';
const BRANCH_IN_LOG = /"gitBranch":"([^"]+)"/g;
const HOMEWORK_ID = /\bM\d+\.\d+\b/;
const NUMBERS_SECTION = /^## Numbers\n[\s\S]*?(?=\n*^## |\n*(?![\s\S]))/m;
const TABLE_ROW = /^\|(.*)\|\s*$/;
const HEADER = `| Work | Model | Start to end, min | Working time, min | Tokens written, k | Tokens from cache, k |
|---|---|---|---|---|---|`;
const TOTAL = 'Total';
const NO_MODEL = '<synthetic>';
const MS_PER_MINUTE = 60_000;
const TOKENS_PER_K = 1000;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;
const USAGE = `usage: year-stats.mjs <task folder>/status.md [--logs <folder>]

Writes the time and the tokens of a year into the section Numbers of its status.md.
It reads the session logs of Claude Code. The name of the task folder is the branch, with / replaced by -.
A saved number is never replaced by a smaller one, because Claude Code deletes old logs.`;

const sum = (values) => values.reduce((total, value) => total + value, 0);
const taskOf = (branch) => branch?.replaceAll('/', '-');
const timeOf = (record) => Date.parse(record.timestamp);

function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function readLog(file, task) {
  const text = readFileSync(file, 'utf-8');
  const belongsToTask = [...text.matchAll(BRANCH_IN_LOG)].some(([, branch]) => taskOf(branch) === task);
  if (!belongsToTask) return [];

  return text.split('\n').map(parseLine).filter((record) => record?.type === 'assistant' || record?.type === 'user');
}

function answersOf(records, file) {
  const answers = new Map();
  for (const { type, message, timestamp } of records) {
    if (type !== 'assistant' || message.model === NO_MODEL) continue;
    if (!Number.isFinite(message.usage?.output_tokens)) throw new Error(`The log format of Claude Code has changed: no token count in ${file}`);
    answers.set(message.id, {
      time: Date.parse(timestamp),
      model: message.model.replace('claude-', ''),
      written: message.usage.output_tokens,
      cached: message.usage.cache_read_input_tokens ?? 0,
    });
  }

  return [...answers.values()];
}

function isNewMessage({ type, message }) {
  if (type !== 'user') return false;

  return typeof message.content === 'string' || !message.content.some((part) => part.type === 'tool_result');
}

const workingMinutes = (records) =>
  sum(records.slice(1).map((record, index) => (isNewMessage(record) ? 0 : timeOf(record) - timeOf(records[index])))) / MS_PER_MINUTE;

function agentWork(logs, task) {
  return globSync(AGENT_LOGS, { cwd: logs }).flatMap((name) => {
    const file = path.join(logs, name);
    const metaFile = file.replace(/\.jsonl$/, '.meta.json');
    const records = readLog(file, task);
    if (records.length === 0 || !existsSync(metaFile)) return [];
    const title = JSON.parse(readFileSync(metaFile, 'utf-8')).description.replaceAll('|', '/').trim();

    return [{ work: title.match(HOMEWORK_ID)?.[0] ?? title, began: timeOf(records[0]), working: workingMinutes(records), answers: answersOf(records, file) }];
  });
}

function sessionWork(logs, task, homeworks) {
  const homeworksAt = (time) => homeworks.filter(({ began, ended }) => began <= time && time < (ended || Infinity)).map(({ id }) => id);

  return globSync(SESSION_LOGS, { cwd: logs }).flatMap((name) => {
    const file = path.join(logs, name);
    const records = readLog(file, task).filter(({ gitBranch }) => taskOf(gitBranch) === task);

    return answersOf(records, file).map((answer) => ({
      work: `Main session, ${homeworksAt(answer.time).join(' + ') || 'other'}`,
      began: answer.time,
      answers: [answer],
    }));
  });
}

const cellsOf = (line) => line.match(TABLE_ROW)?.[1].split('|').map((cell) => cell.trim());

function readTimes(statusText) {
  const rows = statusText.split('\n## ')[0].split('\n').map(cellsOf).filter(Boolean);
  const [header = [], , ...body] = rows;
  const timeIn = (row, column) => Date.parse((row[header.indexOf(column)] ?? '').replace(' ', 'T'));

  return body.map((row) => ({ id: row[0], began: timeIn(row, 'Began'), ended: timeIn(row, 'Ended') }));
}

function readSavedRows(statusText) {
  const [, , ...body] = (statusText.match(NUMBERS_SECTION)?.[0] ?? '').split('\n').map(cellsOf).filter(Boolean);
  const numberIn = (cell) => (cell ? Number(cell) : null);

  return body
    .filter(([work]) => work !== TOTAL)
    .map(([work, model, elapsed, working, written, cached]) => ({
      work,
      model,
      elapsed: numberIn(elapsed),
      working: numberIn(working),
      written: numberIn(written),
      cached: numberIn(cached),
    }));
}

function toRow(work, runs) {
  const answers = runs.flatMap((run) => run.answers);
  const timedRuns = runs.filter(({ working }) => working !== undefined);

  return {
    work,
    model: [...new Set(answers.map(({ model }) => model))].join(', '),
    elapsed: null,
    working: timedRuns.length > 0 ? Math.round(sum(timedRuns.map(({ working }) => working))) : null,
    written: Math.round(sum(answers.map(({ written }) => written)) / TOKENS_PER_K),
    cached: Math.round(sum(answers.map(({ cached }) => cached)) / TOKENS_PER_K),
  };
}

const larger = (left, right) => (left === null || right === null ? (left ?? right) : Math.max(left, right));

function mergeRows(saved, row) {
  if (!saved) return row;

  return {
    work: row.work,
    model: row.model || saved.model,
    elapsed: row.elapsed ?? saved.elapsed,
    working: larger(saved.working, row.working),
    written: larger(saved.written, row.written),
    cached: larger(saved.cached, row.cached),
  };
}

function buildRows({ times, runs, savedRows }) {
  const elapsedRows = times
    .filter(({ began, ended }) => began && ended)
    .map(({ id, began, ended }) => ({ work: id, model: '', elapsed: Math.round((ended - began) / MS_PER_MINUTE), working: null, written: null, cached: null }));
  const runsByWork = Map.groupBy(runs.toSorted((left, right) => left.began - right.began), ({ work }) => work);
  const measuredRows = [...runsByWork].map(([work, workRuns]) => toRow(work, workRuns));

  const rows = new Map();
  for (const row of [...savedRows, ...elapsedRows, ...measuredRows]) rows.set(row.work, mergeRows(rows.get(row.work), row));

  const planOrder = times.map(({ id }) => id);
  const position = ({ work }) => (planOrder.includes(work) ? planOrder.indexOf(work) : planOrder.length);

  return [...rows.values()].toSorted((left, right) => position(left) - position(right));
}

function toSection(rows) {
  const total = (column) => sum(rows.map((row) => row[column] ?? 0));
  const totalRow = { work: TOTAL, model: '', elapsed: null, working: total('working'), written: total('written'), cached: total('cached') };
  const lines = [...rows, totalRow].map(
    ({ work, model, elapsed, working, written, cached }) => `| ${[work, model, elapsed, working, written, cached].map((cell) => cell ?? '').join(' | ')} |`,
  );

  return `## Numbers\n${HEADER}\n${lines.join('\n')}`;
}

const withSection = (text, section) => (NUMBERS_SECTION.test(text) ? text.replace(NUMBERS_SECTION, () => section) : `${text.trimEnd()}\n\n${section}\n`);

function updateNumbers(statusFile, logs) {
  const task = path.basename(path.dirname(path.resolve(statusFile)));
  const statusText = readFileSync(statusFile, 'utf-8');
  const times = readTimes(statusText);
  const homeworks = times.filter(({ id, began }) => HOMEWORK_ID.test(id) && began);
  const runs = [...agentWork(logs, task), ...sessionWork(logs, task, homeworks)];
  if (runs.length === 0) throw new Error(`No log in ${logs} belongs to the task ${task}`);

  const section = toSection(buildRows({ times, runs, savedRows: readSavedRows(statusText) }));
  writeFileSync(statusFile, withSection(statusText, section));

  return section;
}

const { values, positionals } = parseArgs({ options: { logs: { type: 'string', default: DEFAULT_LOGS } }, allowPositionals: true });
if (positionals.length !== 1) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}
try {
  console.log(updateNumbers(positionals[0], values.logs));
} catch (error) {
  console.error(`year-stats: ${error.message}`);
  process.exit(EXIT_FAILED);
}
