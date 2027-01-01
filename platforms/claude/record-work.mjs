#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { withNumbers } from '../../analytics/numbers.mjs';
import { buildPage } from '../../analytics/page.mjs';
import { BATTLE_ID, LATER_MISSION, minutesBetween, MISSION_ID, readJsonLines, readStatus, savePackageRuns, saveRuns, STATUS_FILE, sum } from '../../analytics/records.mjs';
import { parseTitle } from '../../analytics/titles.mjs';
import { priceOf } from './prices.mjs';

const DEFAULT_LOGS = path.join(os.homedir(), '.claude/projects');
const CHECKOUT_PACKAGE_RUNS = '.local-tools-runtime/package-runs.jsonl';
const SESSION_LOGS = '*/*.jsonl';
const AGENT_LOGS = '*/*/subagents/**/*.jsonl';
const LOG_END = /\.jsonl$/;
const SIDE_QUESTS = 'side-quests';
const SIDE_QUEST = 'Side quest';
const NO_MODEL = '<synthetic>';
const LONGEST_WORK_GAP_MIN = 10;
const MINUTE_MS = 60_000;
const DOLLAR_DIGITS = 4;
const MINUTE_DIGITS = 1;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;
const USAGE = `usage: record-work.mjs <work folder>/status.md [--logs <folder>] [--checkout <folder>]

Reads the session logs of Claude Code and saves the runs of an adventure or a side quest in runs.jsonl,
next to its status.md. Then it writes the section Numbers of status.md and the page over all work.
An adventure is found by its branch: the name of its folder is the branch, with / replaced by -.
A later mission has the same branch name with -m2, -m3 and so on.
A side quest is found by the session that wrote its status.md, and by its time.
Saved runs stay when Claude Code deletes their logs.
The runs of the check packages come from the checkout where the script is started, and are saved in packages.jsonl.`;

const round = (value, digits) => Number(value.toFixed(digits));
const timeOf = ({ timestamp }) => Date.parse(timestamp);

function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

const recordsIn = (text) => text.split('\n').map(parseLine).filter((record) => record?.type === 'assistant' || record?.type === 'user');

function isBranchOf(task, branch = '') {
  const name = branch.replaceAll('/', '-');

  return name === task || name.replace(LATER_MISSION, '') === task;
}

function readSideQuests(root) {
  return globSync(`${SIDE_QUESTS}/*/${STATUS_FILE}`, { cwd: root }).map((file) => {
    const { progress } = readStatus(readFileSync(path.join(root, file), 'utf-8'));
    const { from = null, to = null } = progress.find(({ Id }) => Id === SIDE_QUEST) ?? {};

    return { folder: path.dirname(file), from, to };
  });
}

const isDuring = ({ from, to }, time) => from !== null && from <= time && time < (to === null ? Infinity : to + MINUTE_MS);

function readSessions({ logs, sideQuests, isOwnRecord }) {
  return globSync(SESSION_LOGS, { cwd: logs }).toSorted().map((name) => {
    const text = readFileSync(path.join(logs, name), 'utf-8');
    const session = { source: name.replace(LOG_END, ''), sideQuests: sideQuests.filter(({ folder }) => text.includes(`${folder}/`)) };

    return { ...session, records: recordsIn(text).filter((record) => isOwnRecord(record, session)) };
  });
}

function answersIn(records, source, seenAnswers) {
  const answers = new Map();
  for (const record of records) {
    const { type, message, effort } = record;
    if (type !== 'assistant' || message.model === NO_MODEL || seenAnswers.has(message.id)) continue;
    if (!Number.isFinite(message.usage?.output_tokens)) throw new Error(`The log format of Claude Code has changed: no token count in ${source}`);
    answers.set(message.id, { time: timeOf(record), model: message.model, effort, usage: message.usage });
  }
  for (const id of answers.keys()) seenAnswers.add(id);

  return [...answers.values()];
}

function spentOn(answers) {
  const total = (...fields) => sum(answers.flatMap(({ usage }) => fields.map((field) => usage[field] ?? 0)));
  const prices = answers.map(({ model, usage }) => priceOf(model, usage));
  const namesOf = (field) => [...new Set(answers.map((answer) => answer[field]).filter(Boolean))].join(', ');

  return {
    model: namesOf('model').replaceAll('claude-', ''),
    effort: namesOf('effort'),
    tokens: { new: total('input_tokens', 'cache_creation_input_tokens'), readAgain: total('cache_read_input_tokens'), written: total('output_tokens') },
    usd: prices.includes(null) ? null : round(sum(prices), DOLLAR_DIGITS),
  };
}

function isNewMessage({ type, message }) {
  if (type !== 'user') return false;

  return typeof message.content === 'string' || !message.content.some((part) => part.type === 'tool_result');
}

function timeSpent(records) {
  const gaps = records.slice(1).map((record, index) => (isNewMessage(record) ? 0 : minutesBetween(timeOf(records[index]), timeOf(record))));
  const isWork = (gap) => gap <= LONGEST_WORK_GAP_MIN;

  return {
    workMin: round(sum(gaps.filter(isWork)), MINUTE_DIGITS),
    waitMin: round(sum(gaps.filter((gap) => !isWork(gap))), MINUTE_DIGITS),
  };
}

const periodOf = (times) => ({ began: new Date(Math.min(...times)).toISOString(), ended: new Date(Math.max(...times)).toISOString() });

function agentRuns({ logs, sessions, isOwnAgent, seenAnswers }) {
  const sessionBySource = new Map(sessions.map((session) => [session.source, session]));

  return globSync(AGENT_LOGS, { cwd: logs }).toSorted().flatMap((name) => {
    const source = name.replace(LOG_END, '');
    const metaFile = path.join(logs, `${source}.meta.json`);
    const session = sessionBySource.get(name.split(path.sep).slice(0, 2).join('/'));
    const records = recordsIn(readFileSync(path.join(logs, name), 'utf-8'));
    if (records.length === 0 || !existsSync(metaFile) || !isOwnAgent({ records, session })) return [];

    const answers = answersIn(records, source, seenAnswers);
    if (answers.length === 0) return [];
    const title = JSON.parse(readFileSync(metaFile, 'utf-8')).description.trim();

    return [{ source, who: 'agent', title, ...parseTitle(title), ...spentOn(answers), ...periodOf(records.map(timeOf)), ...timeSpent(records) }];
  });
}

function mainSessionPlace(status) {
  const startedRows = (idPattern) => status.progress.filter(({ Id, from }) => idPattern.test(Id) && from !== null);
  const battles = startedRows(BATTLE_ID);
  const missions = startedRows(MISSION_ID);
  const buildBegan = battles.length > 0 ? Math.min(...battles.map(({ from }) => from)) : -Infinity;
  const idsAt = (rows, time) => rows.filter(({ from, to }) => from !== null && from <= time && time < (to ?? Infinity)).map(({ Id }) => Id);

  return (time) => {
    const isBeforeBuild = time < buildBegan;
    const runningBattles = idsAt(battles, time);
    const isBetweenBattles = !isBeforeBuild && runningBattles.length === 0;

    return {
      works: isBetweenBattles ? idsAt(missions, time) : runningBattles,
      kind: isBeforeBuild ? 'plan' : 'main',
      misses: idsAt(status.missed, time),
    };
  };
}

function mainRuns({ sessions, status, seenAnswers }) {
  const placeAt = mainSessionPlace(status);

  return sessions.flatMap((session) => {
    const answers = answersIn(session.records, session.source, seenAnswers);
    const answersByPlace = Map.groupBy(answers, ({ time }) => JSON.stringify(placeAt(time)));

    return [...answersByPlace].map(([place, placeAnswers]) => ({
      source: session.source,
      who: 'main',
      title: '',
      ...JSON.parse(place),
      ...spentOn(placeAnswers),
      ...periodOf(placeAnswers.map(({ time }) => time)),
      workMin: null,
      waitMin: null,
    }));
  });
}

function ownerRules(workFolder) {
  const name = path.basename(workFolder);
  const isSideQuest = path.basename(path.dirname(workFolder)) === SIDE_QUESTS;
  const sideQuestsAt = (session, time) => (session?.sideQuests ?? []).filter((sideQuest) => isDuring(sideQuest, time));

  if (isSideQuest) {
    const isOwnTime = (session, time) => sideQuestsAt(session, time).some(({ folder }) => path.basename(folder) === name);

    return {
      isOwnRecord: (record, session) => isOwnTime(session, timeOf(record)),
      isOwnAgent: ({ records, session }) => isOwnTime(session, timeOf(records[0])),
    };
  }

  return {
    isOwnRecord: (record, session) => isBranchOf(name, record.gitBranch) && sideQuestsAt(session, timeOf(record)).length === 0,
    isOwnAgent: ({ records, session }) => records.some(({ gitBranch }) => isBranchOf(name, gitBranch)) && sideQuestsAt(session, timeOf(records[0])).length === 0,
  };
}

function currentCheckout() {
  const gitRoot = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf-8' }).stdout.trim();

  return process.env.CLAUDE_PROJECT_DIR ?? gitRoot;
}

function ownPackageRuns({ workFolder, checkout, sessions }) {
  const name = path.basename(workFolder);
  const isSideQuest = path.basename(path.dirname(workFolder)) === SIDE_QUESTS;
  const sideQuests = sessions.filter(({ records }) => records.length > 0).flatMap((session) => session.sideQuests);
  const isDuringSideQuest = (time) => sideQuests.some((sideQuest) => isDuring(sideQuest, time));
  const ownSideQuest = sideQuests.find(({ folder }) => path.basename(folder) === name);
  const isOwn = ({ at, branch }) => {
    const time = Date.parse(at);
    if (isSideQuest) return ownSideQuest !== undefined && isDuring(ownSideQuest, time);

    return isBranchOf(name, branch) && !isDuringSideQuest(time);
  };

  return readJsonLines(path.join(checkout, CHECKOUT_PACKAGE_RUNS)).filter(isOwn);
}

function recordWork({ statusFile, logs, checkout }) {
  const workFolder = path.dirname(path.resolve(statusFile));
  const root = path.resolve(workFolder, '../..');
  const statusText = readFileSync(statusFile, 'utf-8');
  const { isOwnRecord, isOwnAgent } = ownerRules(workFolder);
  const sessions = readSessions({ logs, sideQuests: readSideQuests(root), isOwnRecord });
  const shared = { logs, sessions, isOwnAgent, status: readStatus(statusText), seenAnswers: new Set() };
  const freshRuns = [...agentRuns(shared), ...mainRuns(shared)];
  if (freshRuns.length === 0) throw new Error(`No log in ${logs} belongs to ${path.basename(workFolder)}`);

  const packageRuns = savePackageRuns(workFolder, ownPackageRuns({ workFolder, checkout, sessions }));
  const statusWithNumbers = withNumbers(statusText, saveRuns(workFolder, freshRuns), packageRuns);
  writeFileSync(statusFile, statusWithNumbers);

  return `${statusWithNumbers.slice(statusWithNumbers.indexOf('## Numbers'))}\nPage: ${buildPage(root)}`;
}

const { values, positionals } = parseArgs({ options: { logs: { type: 'string', default: DEFAULT_LOGS }, checkout: { type: 'string' } }, allowPositionals: true });
if (positionals.length !== 1) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}
try {
  console.log(recordWork({ statusFile: positionals[0], logs: values.logs, checkout: values.checkout ?? currentCheckout() }));
} catch (error) {
  console.error(`record-work: ${error.message}`);
  process.exit(EXIT_FAILED);
}
