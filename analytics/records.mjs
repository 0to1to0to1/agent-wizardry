import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const STATUS_FILE = 'status.md';
export const RUNS_FILE = 'runs.jsonl';
export const PACKAGES_FILE = 'packages.jsonl';
export const BATTLE_ID = /^M\d+\.\d+$/;
export const MISSION_ID = /^M\d+$/;
export const LATER_MISSION = /-m(\d+)$/;

const TABLE_ROW = /^\|(.*)\|\s*$/;
const CELL_BORDER = /(?<!\\)\|/;
const ESCAPED_BORDER = /\\\|/g;
const SEPARATOR_ROW = /^\|[\s:|-]+\|\s*$/;
const TABLE_TIME = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/;
const MS_PER_MINUTE = 60_000;

export const sum = (values) => values.reduce((total, value) => total + value, 0);
export const minutesBetween = (from, to) => (to - from) / MS_PER_MINUTE;

export function tableTime(cell = '') {
  const match = cell.match(TABLE_TIME);

  return match ? Date.parse(`${match[1]}T${match[2]}`) : null;
}

const cellsOf = (line) => line.match(TABLE_ROW)[1].split(CELL_BORDER).map((cell) => cell.trim().replace(ESCAPED_BORDER, '|'));

function rowsOf(section) {
  const [header, ...body] = section.split('\n').filter((line) => TABLE_ROW.test(line) && !SEPARATOR_ROW.test(line)).map(cellsOf);

  return body.map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])));
}

function withTimes(row, fromColumn, toColumn) {
  return { ...row, from: tableTime(row[fromColumn]), to: tableTime(row[toColumn]) };
}

export function readStatus(text) {
  const [head, ...sections] = text.split(/\n(?=## )/);
  const section = (title) => sections.find((part) => part.startsWith(`## ${title}\n`)) ?? '';
  const result = head.match(/^Result: (\d+) of (\d+)/m);

  return {
    flowVersion: head.match(/^Flow version: (.+)$/m)?.[1] ?? '',
    result: result && { proven: Number(result[1]), all: Number(result[2]) },
    progress: rowsOf(head).map((row) => withTimes(row, 'Began', 'Ended')),
    missed: rowsOf(section('Missed')).map((row) => withTimes(row, 'Found at', 'Fixed at')),
    questions: rowsOf(section('Questions')).map((row) => withTimes(row, 'Asked at', 'Answered at')),
    audits: rowsOf(section('Audits')),
  };
}

export function readJsonLines(file) {
  if (!existsSync(file)) return [];

  return readFileSync(file, 'utf-8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

export const readRuns = (folder) => readJsonLines(path.join(folder, RUNS_FILE));
export const readPackageRuns = (folder) => readJsonLines(path.join(folder, PACKAGES_FILE));

export function savePackageRuns(folder, freshRuns) {
  const lines = [...readPackageRuns(folder), ...freshRuns].map((run) => JSON.stringify(run));
  if (lines.length === 0) return [];
  const uniqueLines = [...new Set(lines)];
  writeFileSync(path.join(folder, PACKAGES_FILE), `${uniqueLines.join('\n')}\n`);

  return uniqueLines.map((line) => JSON.parse(line));
}

export function saveRuns(folder, freshRuns) {
  const freshSources = new Set(freshRuns.map(({ source }) => source));
  const runsOfDeletedLogs = readRuns(folder).filter(({ source }) => !freshSources.has(source));
  const runs = [...runsOfDeletedLogs, ...freshRuns].toSorted((left, right) => left.began.localeCompare(right.began));
  writeFileSync(path.join(folder, RUNS_FILE), `${runs.map((run) => JSON.stringify(run)).join('\n')}\n`);

  return runs;
}
