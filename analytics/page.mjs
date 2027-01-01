import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { missNumbers } from './numbers.mjs';
import { PACKAGE_COLUMNS, packageCells, packageRows, totalPackageRows } from './packages.mjs';
import { BATTLE_ID, MISSION_ID, minutesBetween, readPackageRuns, readRuns, readStatus, RUNS_FILE, STATUS_FILE, sum } from './records.mjs';
import { checklistsIn } from './titles.mjs';

export const PAGE_FILE = 'analytics.html';

const GROUPS = [
  { title: 'Adventures', folder: 'tasks' },
  { title: 'Side quests', folder: 'side-quests' },
];
const WHOLE_WORK = ['Adventure', 'Side quest'];
const CAUSES = ['brief', 'plan', 'card', 'coder', 'could not be known'];
const STAGES = ['same battle', 'end of mission', 'end of adventure', 'pull request', 'production'];
const KINDS = ['app', 'only tests'];
const PARTS_TO_COMPARE = 3;
const MIN_MISTAKES_PER_SIDE = 3;
const SIZE = /(\d+) files?, (\d+) lines?/;
const DONE = 'done';
const NONE = '—';
const ALL_WORKS = 'All together';
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

const average = (values) => (values.length > 0 ? sum(values) / values.length : null);
const isDefined = (value) => value !== null;

function workMinutes({ progress }) {
  const isFinished = ({ from, to }) => isDefined(from) && isDefined(to);
  const missions = progress.filter(({ Id }) => MISSION_ID.test(Id));
  const parts = missions.length > 0 ? missions : progress.filter(({ Id }) => WHOLE_WORK.includes(Id));

  return sum(parts.filter(isFinished).map(({ from, to }) => minutesBetween(from, to)));
}

function shareRightTheFirstTime({ progress, missed }, runs) {
  const battlesWith = (isMatch) => new Set(runs.filter(isMatch).flatMap(({ works }) => works));
  const built = battlesWith(({ kind }) => kind === 'build');
  const fixed = battlesWith(({ kind }) => kind === 'fix');
  const fixedWithoutMiss = battlesWith(({ kind, misses }) => kind === 'fix' && misses.length === 0);
  const madeMistakes = new Set(missed.map((miss) => miss['Made in']));
  const onlyFixes = (id) => fixed.has(id) && !built.has(id);
  const isRight = (id) => !madeMistakes.has(id) && !fixedWithoutMiss.has(id);
  const battles = progress.filter(({ Id, Status }) => BATTLE_ID.test(Id) && Status === DONE).map(({ Id }) => Id).filter((id) => !onlyFixes(id));

  return battles.length > 0 ? battles.filter(isRight).length / battles.length : null;
}

export function summaryOf({ name, status, runs, packageRuns = [] }) {
  const misses = missNumbers(status, runs);
  const sizes = status.progress.map(({ Size = '' }) => Size.match(SIZE)).filter(Boolean);
  const usd = sum(runs.map((run) => run.usd ?? 0));

  return {
    name,
    misses,
    usd,
    packageRuns,
    flowVersion: status.flowVersion,
    result: status.result,
    minutes: workMinutes(status),
    usdPerRequirement: status.result?.proven ? usd / status.result.proven : null,
    files: sizes.length > 0 ? sum(sizes.map(([, files]) => Number(files))) : null,
    lines: sizes.length > 0 ? sum(sizes.map(([, , lines]) => Number(lines))) : null,
    firstTimeRight: shareRightTheFirstTime(status, runs),
    audits: status.audits,
    auditRuns: runs.filter(({ kind }) => kind === 'audit'),
    missMinutes: sum(misses.map(({ fixMin }) => fixMin ?? 0)),
    corrections: sum(status.progress.map(({ Corrections }) => Number(Corrections) || 0)),
  };
}

const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (char) => HTML_ESCAPES[char]);
const dollars = (value) => (isDefined(value) ? `$${value.toFixed(2)}` : NONE);
const minutes = (value) => (isDefined(value) ? `${Math.round(value)} min` : NONE);
const percent = (value) => (isDefined(value) ? `${Math.round(value * 100)}%` : NONE);

function table(header, rows) {
  const cells = (tag, values) => values.map((value) => `<${tag}>${escapeHtml(value)}</${tag}>`).join('');

  return `<div class="scroll"><table><thead><tr>${cells('th', header)}</tr></thead><tbody>${rows.map((row) => `<tr>${cells('td', row)}</tr>`).join('')}</tbody></table></div>`;
}

function workTable(summaries) {
  const rows = summaries.map((work) => [
    work.name,
    work.flowVersion || NONE,
    dollars(work.usd),
    minutes(work.minutes),
    work.result ? `${work.result.proven} of ${work.result.all}` : NONE,
    dollars(work.usdPerRequirement),
    isDefined(work.files) ? `${work.files} files, ${work.lines} lines` : NONE,
    percent(work.firstTimeRight),
    work.misses.length,
    percent(work.minutes > 0 ? work.missMinutes / work.minutes : null),
    work.corrections,
  ]);

  return table(['Name', 'Flow version', 'Cost', 'Time', 'Requirements done', 'Cost per requirement', 'Size', 'Right the first time', 'Mistakes', 'Time lost on mistakes', 'Your corrections'], rows);
}

function causeTable(misses) {
  const rows = CAUSES.map((cause) => {
    const found = misses.filter((miss) => miss.cause === cause);

    return [cause, found.length, minutes(sum(found.map(({ fixMin }) => fixMin ?? 0)))];
  });

  return table(['Should be caught in', 'Mistakes', 'Time to fix'], rows);
}

function stageTable(misses) {
  const rows = STAGES.map((stage) => [
    stage,
    ...KINDS.flatMap((kind) => {
      const found = misses.filter((miss) => miss.stage === stage && miss.kind === kind);

      return [found.length, minutes(average(found.map(({ fixMin }) => fixMin).filter(isDefined)))];
    }),
  ]);

  return table(['Found', 'App: mistakes', 'App: average time to fix', 'Only tests: mistakes', 'Only tests: average time to fix'], rows);
}

function auditTable(summaries) {
  const countsByAudit = Map.groupBy(summaries.flatMap(({ audits }) => audits), ({ Audit }) => checklistsIn(Audit));
  const runsByAudit = Map.groupBy(summaries.flatMap(({ auditRuns }) => auditRuns), ({ title }) => checklistsIn(title));
  const names = [...new Set([...countsByAudit.keys(), ...runsByAudit.keys()])].toSorted();
  const rows = names.map((name) => {
    const counts = countsByAudit.get(name);
    const runs = runsByAudit.get(name);
    const total = (column) => (counts ? sum(counts.map((row) => Number(row[column]) || 0)) : NONE);

    return [name, total('Findings'), total('True'), total('Fixed'), dollars(runs ? sum(runs.map(({ usd }) => usd ?? 0)) : null)];
  });

  return table(['Audit', 'Findings', 'True', 'Fixed', 'Cost'], rows);
}

function growthRow({ name, misses }) {
  const fixTimes = misses.filter(({ fixMin }) => isDefined(fixMin)).toSorted((left, right) => left.found - right.found).map(({ fixMin }) => fixMin);
  const size = Math.floor(fixTimes.length / PARTS_TO_COMPARE);
  if (size < MIN_MISTAKES_PER_SIDE) return [name, fixTimes.length, NONE, NONE, 'too few'];

  const first = average(fixTimes.slice(0, size));
  const last = average(fixTimes.slice(-size));

  return [name, fixTimes.length, minutes(first), minutes(last), first > 0 ? `${(last / first).toFixed(1)} times` : NONE];
}

function missTable(summaries) {
  const rows = summaries.flatMap(({ name, misses }) =>
    misses.map((miss) => [name, miss.id, miss.what, miss.kind, miss.cause, miss.stage, minutes(miss.delayMin), minutes(miss.fixMin), dollars(miss.usd + miss.mainUsd)]),
  );

  return table(['Name', 'Id', 'What', 'Kind', 'Should be caught in', 'Found', 'Found after', 'Time to fix', 'Cost with the main session'], rows);
}

function packageTable(summaries) {
  const measured = summaries.filter(({ packageRuns }) => packageRuns.length > 0);
  if (measured.length === 0) return '<p>Nothing measured yet.</p>';

  const namedCells = (name, rows) => packageCells(rows).map((cells) => [name, ...cells]);
  const totals = measured.length > 1 ? namedCells(ALL_WORKS, totalPackageRows(measured.map(({ packageRuns }) => packageRuns))) : [];
  const rowsOfWorks = measured.flatMap(({ name, packageRuns }) => namedCells(name, packageRows(packageRuns)));

  return table(['Name', ...PACKAGE_COLUMNS], [...totals, ...rowsOfWorks]);
}

function groupHtml({ title, summaries }) {
  if (summaries.length === 0) return `<h2>${title}</h2><p>Nothing measured yet.</p>`;

  const misses = summaries.flatMap((summary) => summary.misses);

  return `<h2>${title} (${summaries.length} measured)</h2>
${workTable(summaries)}
<h3>Mistakes by cause</h3>
${causeTable(misses)}
<h3>Do late mistakes cost more?</h3>
${stageTable(misses)}
<h3>Which audits find true problems?</h3>
${auditTable(summaries)}
<h3>Which check packages help?</h3>
<p>Many found and few fixed means noise. Nothing found in many runs means that the package may not be needed. Fixed means that a later check of the same changes did not find the problem again.</p>
${packageTable(summaries)}
<h3>First mistakes against the last ones</h3>
<p>The average time to fix in the first and in the last third of the mistakes. It needs ${MIN_MISTAKES_PER_SIDE} mistakes on each side.</p>
${table(['Name', 'Mistakes', 'First third', 'Last third', 'Growth'], summaries.map(growthRow))}
<h3>All mistakes</h3>
${missTable(summaries)}`;
}

const pageHtml = (groups) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Analytics of the work</title>
<style>
:root { color-scheme: light dark; --line: light-dark(#d5d9df, #3b414b); --head: light-dark(#f2f4f7, #23272e); }
body { font: 15px/1.5 system-ui, sans-serif; max-width: 1280px; margin: 0 auto; padding: 24px 16px 64px; background: light-dark(#fff, #181b20); color: light-dark(#1d2129, #e4e7ec); }
h2 { margin-top: 48px; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 6px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
th { background: var(--head); }
</style>
</head>
<body>
<h1>Analytics of the work</h1>
<p>Costs are list prices, not a bill. A few adventures prove nothing: look at how many stand behind a number.</p>
${groups.map(groupHtml).join('\n')}
</body>
</html>
`;

function readWorks(root, folder) {
  return globSync(`${folder}/*/${RUNS_FILE}`, { cwd: root })
    .map((file) => path.join(root, path.dirname(file)))
    .filter((workFolder) => existsSync(path.join(workFolder, STATUS_FILE)))
    .toSorted()
    .map((workFolder) => ({
      name: path.basename(workFolder),
      status: readStatus(readFileSync(path.join(workFolder, STATUS_FILE), 'utf-8')),
      runs: readRuns(workFolder),
      packageRuns: readPackageRuns(workFolder),
    }));
}

export function buildPage(root) {
  const groups = GROUPS.map(({ title, folder }) => ({ title, summaries: readWorks(root, folder).map(summaryOf) }));
  const file = path.join(root, PAGE_FILE);
  writeFileSync(file, pageHtml(groups));

  return file;
}
