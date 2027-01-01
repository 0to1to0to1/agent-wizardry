import { PACKAGE_COLUMNS, packageCells, packageRows, packageRunsByMission } from './packages.mjs';
import { BATTLE_ID, minutesBetween, MISSION_ID, readStatus, sum } from './records.mjs';

const NUMBERS_SECTION = /^## Numbers\n[\s\S]*?(?=\n*^## |\n*(?![\s\S]))/m;
const USER = 'user';
const TOKENS_PER_K = 1000;
const TOKENS_PER_M = 1_000_000;
const PLAN_STEPS = ['brief', 'plan'];
const TOTAL = 'Total';
const ROWS_OUTSIDE_BATTLES = {
  plan: 'Before the build',
  cases: 'Test cases',
  audit: 'Final audits',
  main: 'Main session, other',
  other: 'Other agents',
};
const ROWS_OF_A_PLACE = { cases: 'cases', audit: 'audit' };
const MISSION_MAIN_SESSION = 'main session';
const PACKAGES_TITLE = 'Check packages';

const allTokens = ({ tokens }) => tokens.new + tokens.readAgain + tokens.written;
const shareOf = (values) => 1 / Math.max(values.length, 1);
const overlapMinutes = (left, right) => Math.max(0, minutesBetween(Math.max(left.from, right.from), Math.min(left.to, right.to)));
const isTimed = ({ from, to }) => from !== null && to !== null;
const userQuestions = (status) => status.questions.filter((question) => question['Answered by'] === USER && isTimed(question));

function rowNames({ works, kind }) {
  if (works.length === 0) return [ROWS_OUTSIDE_BATTLES[kind] ?? ROWS_OUTSIDE_BATTLES.other];

  return works.map((work) => {
    const suffix = ROWS_OF_A_PLACE[kind] ?? (MISSION_ID.test(work) ? MISSION_MAIN_SESSION : '');

    return `${work} ${suffix}`.trim();
  });
}

function toRow(work, shares, questions) {
  const runs = shares.map(({ run }) => run);
  const agents = runs.filter(({ who }) => who === 'agent');
  const builders = agents.filter(({ kind }) => kind === 'build' || kind === 'fix');
  const modelsOf = builders.length > 0 ? builders : runs;
  const total = (valueOf) => sum(shares.map(({ run, share }) => valueOf(run) * share));
  const isBattle = BATTLE_ID.test(work);

  return {
    work,
    model: [...new Set(modelsOf.map(({ model }) => model))].join(', '),
    builds: isBattle ? runs.filter(({ kind }) => kind === 'build').length : null,
    fixRuns: isBattle ? runs.filter(({ kind }) => kind === 'fix').length : null,
    agentMin: agents.length > 0 ? sum(agents.map(({ workMin }) => workMin)) : null,
    userWaitMin: isBattle ? sum(questions.filter(({ Battle }) => Battle === work).map(({ from, to }) => minutesBetween(from, to))) : null,
    written: total(({ tokens }) => tokens.written),
    all: total(allTokens),
    usd: total(({ usd }) => usd ?? 0),
  };
}

function toTotal(work, rows) {
  const total = (column) => sum(rows.map((row) => row[column] ?? 0));
  const columns = ['builds', 'fixRuns', 'agentMin', 'userWaitMin', 'written', 'all', 'usd'];

  return { work, model: '', ...Object.fromEntries(columns.map((column) => [column, total(column)])) };
}

function orderInPlan(battles) {
  const battlesByMission = Map.groupBy(battles, (id) => id.split('.')[0]);

  return [...battlesByMission].flatMap(([mission, ids]) => [
    ...ids.flatMap((id) => [id, `${id} audit`]),
    ...[ROWS_OF_A_PLACE.cases, ROWS_OF_A_PLACE.audit, MISSION_MAIN_SESSION].map((suffix) => `${mission} ${suffix}`),
  ]);
}

function withMissionTotals(rows, missions) {
  const missionOf = ({ work }) => missions.find((mission) => work.startsWith(`${mission}.`) || work.startsWith(`${mission} `));
  const rowsByMission = Map.groupBy(rows, missionOf);
  const missionRows = missions
    .filter((mission) => rowsByMission.has(mission))
    .flatMap((mission) => [...rowsByMission.get(mission), toTotal(`${mission} total`, rowsByMission.get(mission))]);

  return [...missionRows, ...(rowsByMission.get(undefined) ?? [])];
}

export function workRows(status, runs) {
  const shares = runs.flatMap((run) => rowNames(run).map((work, _, names) => ({ work, run, share: shareOf(names) })));
  const sharesByWork = Map.groupBy(shares, ({ work }) => work);
  const ids = status.progress.map(({ Id }) => Id);
  const battles = ids.filter((id) => BATTLE_ID.test(id));
  const missions = ids.filter((id) => MISSION_ID.test(id));
  const planOrder = orderInPlan(battles);
  const positionOf = (work) => (planOrder.includes(work) ? planOrder.indexOf(work) : planOrder.length);
  const questions = userQuestions(status);
  const works = [...new Set([...battles, ...sharesByWork.keys()])].toSorted((left, right) => positionOf(left) - positionOf(right));
  const rows = works.map((work) => toRow(work, sharesByWork.get(work) ?? [], questions));

  return [...withMissionTotals(rows, missions), toTotal(TOTAL, rows)];
}

function madeAt(miss, status, runs) {
  const madeIn = miss['Made in'];
  const isPlanStep = PLAN_STEPS.includes(madeIn.toLowerCase());
  if (isPlanStep) return status.progress.find(({ Id }) => Id.toLowerCase() === madeIn.toLowerCase())?.to ?? null;

  const builds = runs.filter(({ kind, works }) => kind === 'build' && works.includes(madeIn)).map(({ ended }) => Date.parse(ended));

  return builds.filter((ended) => ended <= miss.from).toSorted((left, right) => right - left)[0] ?? null;
}

export function missNumbers(status, runs) {
  const questions = userQuestions(status);

  return status.missed.map((miss) => {
    const ownRuns = runs.filter(({ misses }) => misses.includes(miss.Id));
    const fixes = ownRuns.filter(({ who }) => who === 'agent');
    const mainRuns = ownRuns.filter(({ who }) => who === 'main');
    const total = (from, valueOf) => sum(from.map((run) => valueOf(run) * shareOf(run.misses)));
    const made = miss.from === null ? null : madeAt(miss, status, runs);

    return {
      id: miss.Id,
      what: miss.What,
      kind: miss.Kind,
      stage: miss.Stage,
      cause: miss['Should be caught in'],
      found: miss.from,
      delayMin: made === null ? null : minutesBetween(made, miss.from),
      fixMin: isTimed(miss) ? minutesBetween(miss.from, miss.to) - sum(questions.map((question) => overlapMinutes(miss, question))) : null,
      fixRuns: fixes.length,
      written: total(fixes, ({ tokens }) => tokens.written),
      usd: total(fixes, ({ usd }) => usd ?? 0),
      mainUsd: total(mainRuns, ({ usd }) => usd ?? 0),
    };
  });
}

const minutes = (value) => (value === null ? '' : `${Math.round(value)} min`);
const dollars = (value) => `$${value.toFixed(2)}`;
const thousands = (value) => `${Math.round(value / TOKENS_PER_K)}k`;
const millions = (value) => `${(value / TOKENS_PER_M).toFixed(1)}M`;

function toTable(header, rows) {
  const lineOf = (cells) => `| ${cells.map((cell) => String(cell ?? '').replaceAll('|', '\\|')).join(' | ')} |`;

  return [lineOf(header), `|${'---|'.repeat(header.length)}`, ...rows.map(lineOf)].join('\n');
}

function notMeasured(status, runs, misses) {
  const withoutTime = misses.filter(({ fixMin }) => fixMin === null).map(({ id }) => `- ${id}: no time for found or fixed`);
  const withoutMiss = runs.filter(({ kind, misses: ids }) => kind === 'fix' && ids.length === 0).map(({ title }) => `- "${title}": no mistake id`);
  const withoutPrice = runs.filter(({ usd }) => usd === null).map(({ title, model }) => `- "${title || 'main session'}": no known price for ${model}`);
  const gaps = [...new Set([...withoutTime, ...withoutMiss, ...withoutPrice])];

  return gaps.length > 0 ? `\n\nNot measured:\n${gaps.join('\n')}` : '';
}

const packageTable = (title, packageRuns) => `${title}:\n\n${toTable(PACKAGE_COLUMNS, packageCells(packageRows(packageRuns)))}`;

function packageTables(status, packageRuns) {
  if (packageRuns.length === 0) return [];

  const hasMissions = status.progress.some(({ Id }) => MISSION_ID.test(Id));
  if (!hasMissions) return [packageTable(PACKAGES_TITLE, packageRuns)];

  const missionTables = packageRunsByMission(packageRuns).map(({ mission, runs }) => packageTable(`${PACKAGES_TITLE} of ${mission}`, runs));

  return missionTables.length > 1 ? [...missionTables, packageTable(`${PACKAGES_TITLE} of all missions`, packageRuns)] : missionTables;
}

function numbersSection(status, runs, packageRuns) {
  const misses = missNumbers(status, runs);
  const work = toTable(
    ['Work', 'Model', 'Builds', 'Fix runs', 'Agent time', 'Waiting for the user', 'Tokens written', 'Tokens, all', 'Cost'],
    workRows(status, runs).map((row) => [row.work, row.model, row.builds, row.fixRuns, minutes(row.agentMin), minutes(row.userWaitMin), thousands(row.written), millions(row.all), dollars(row.usd)]),
  );
  const mistakes = toTable(
    ['Mistake', 'Found after', 'Time to fix', 'Fix runs', 'Tokens written', 'Fix cost', 'Main session meanwhile'],
    misses.map((miss) => [miss.id, minutes(miss.delayMin), minutes(miss.fixMin), miss.fixRuns, thousands(miss.written), dollars(miss.usd), dollars(miss.mainUsd)]),
  );

  const tables = [work, ...(misses.length > 0 ? [mistakes] : []), ...packageTables(status, packageRuns)];

  return `## Numbers\n${tables.join('\n\n')}${notMeasured(status, runs, misses)}`;
}

export function withNumbers(statusText, runs, packageRuns = []) {
  const section = numbersSection(readStatus(statusText), runs, packageRuns);

  return NUMBERS_SECTION.test(statusText) ? statusText.replace(NUMBERS_SECTION, () => section) : `${statusText.trimEnd()}\n\n${section}\n`;
}
