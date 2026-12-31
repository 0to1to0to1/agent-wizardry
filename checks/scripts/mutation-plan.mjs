import path from 'node:path';

import { NOT_MUTATED } from '../configs/not-mutated.mjs';

const ALL_LINES = 'all';
const CODE_FILE = /\.[cm]?[jt]sx?$/;
const KILLED_STATUSES = ['Killed', 'Timeout'];
const SURVIVED = 'Survived';
const NO_COVERAGE = 'NoCoverage';
const RUN_CONCURRENCY = 4;
const FIRST_RUN_TIMEOUT_MS = 300_000;

const isMutableSource = (file, isTestFile) => CODE_FILE.test(file) && !isTestFile(file) && !NOT_MUTATED.some((pattern) => pattern.test(file));

function blocksOf(lines) {
  const sorted = [...lines].sort((left, right) => left - right);
  const blocks = [];
  for (const line of sorted) {
    const last = blocks.at(-1);
    const continuesLast = last && line === last.end + 1;
    if (continuesLast) last.end = line;
    else blocks.push({ start: line, end: line });
  }

  return blocks;
}

export function mutateRanges(changed) {
  return [...changed.entries()].flatMap(([file, lines]) => (lines === ALL_LINES ? [file] : blocksOf(lines).map(({ start, end }) => `${file}:${start}-${end}`)));
}

function projectEntry(entries, project) {
  const entry = entries.get(project.name) ?? { project, sources: new Map(), testFiles: [] };
  entries.set(project.name, entry);

  return entry;
}

function groupByProject({ changed, isTestFile, projectOf, notRun }) {
  const entries = new Map();
  for (const [file, lines] of changed) {
    const isTest = isTestFile(file);
    if (!isTest && !isMutableSource(file, isTestFile)) continue;
    const project = projectOf(file);
    if (!project) {
      if (!isTest) notRun.push({ file, reason: 'not in a project' });
      continue;
    }
    const entry = projectEntry(entries, project);
    if (isTest) entry.testFiles.push(file);
    else if (lines === ALL_LINES || lines.size > 0) entry.sources.set(file, lines);
  }

  return [...entries.values()];
}

const relativeTo = (root, file) => path.posix.relative(root, file);

function runOf({ project, sources, testFiles }, bunTestOf, notRun) {
  const sourceFiles = [...sources.keys()];
  const skip = (reason) => {
    for (const file of sourceFiles) notRun.push({ file, reason: `${reason} ${project.name}` });

    return null;
  };
  if (sourceFiles.length === 0) return null;
  if (testFiles.length === 0) return skip('no changed test in project');
  const bun = bunTestOf(project);
  if (!bun) return skip('no bun unit test target in project');

  return {
    project: project.name,
    projectRoot: project.root,
    mutate: mutateRanges(sources).map((range) => relativeTo(project.root, range)),
    testFiles: testFiles.map((file) => relativeTo(project.root, file)).sort(),
    bun,
  };
}

export function planMutationRuns({ changed, isTestFile, projectOf, bunTestOf }) {
  const notRun = [];
  const runs = groupByProject({ changed, isTestFile, projectOf, notRun })
    .map((entry) => runOf(entry, bunTestOf, notRun))
    .filter(Boolean)
    .sort((left, right) => left.project.localeCompare(right.project));

  return { runs, notRun };
}

export const bunfigText = (preloads) => `[test]\npreload = [${preloads.map((file) => JSON.stringify(file)).join(', ')}]\n`;

export function strykerConfig({ run, reportFile, bunfigFile, runnerPath }) {
  return {
    testRunner: 'bun',
    plugins: [runnerPath],
    mutate: run.mutate,
    inPlace: true,
    reporters: ['json'],
    jsonReporter: { fileName: reportFile },
    coverageAnalysis: 'perTest',
    concurrency: RUN_CONCURRENCY,
    bun: { testFiles: run.testFiles, bunArgs: [`--config=${bunfigFile}`, ...run.bun.bunArgs], timeout: FIRST_RUN_TIMEOUT_MS },
  };
}

function mutantLine(file, mutant) {
  return { file, line: mutant.location.start.line, mutator: mutant.mutatorName, replacement: mutant.replacement };
}

function testNames(report, projectRoot) {
  const names = new Map();
  for (const { tests } of Object.values(report.testFiles ?? {})) {
    for (const { id, name } of tests) names.set(id, path.posix.join(projectRoot, name));
  }

  return names;
}

export function summarizeReport({ report, projectRoot }) {
  const mutants = Object.entries(report.files).flatMap(([file, { mutants: fileMutants }]) =>
    fileMutants.map((mutant) => ({ file: path.posix.join(projectRoot, file), mutant })),
  );
  const withStatus = (status) => mutants.filter(({ mutant }) => mutant.status === status).map(({ file, mutant }) => mutantLine(file, mutant));
  const reaching = new Set(mutants.flatMap(({ mutant }) => mutant.coveredBy ?? []));
  const killing = new Set(mutants.flatMap(({ mutant }) => mutant.killedBy ?? []));
  const names = testNames(report, projectRoot);
  const survived = withStatus(SURVIVED);
  const noCoverage = withStatus(NO_COVERAGE);

  return {
    counts: {
      total: mutants.length,
      killed: mutants.filter(({ mutant }) => KILLED_STATUSES.includes(mutant.status)).length,
      survived: survived.length,
      noCoverage: noCoverage.length,
    },
    survived,
    noCoverage,
    testsWithoutKill: [...reaching].filter((id) => !killing.has(id)).map((id) => names.get(id) ?? id),
  };
}

const mutantText = ({ file, line, mutator, replacement }) => `  ${file}:${line}  ${mutator} -> ${replacement}`;

function notCoveredText(mutants) {
  const linesByFile = Map.groupBy(mutants, ({ file }) => file);

  return [...linesByFile].map(([file, fileMutants]) => `  ${file}: ${fileMutants.length} mutants on lines ${[...new Set(fileMutants.map(({ line }) => line))].join(', ')}`);
}

function resultText({ project, summary, error }) {
  if (error) return [`${project}: ERROR -> ${error}`];
  const { total, killed, survived, noCoverage } = summary.counts;

  return [
    `${project}: ${total} mutants, ${killed} killed, ${survived} survived, ${noCoverage} not covered`,
    ...(summary.survived.length ? ['Survived:', ...summary.survived.map(mutantText)] : []),
    ...(summary.noCoverage.length ? ['Not covered:', ...notCoveredText(summary.noCoverage)] : []),
    ...(summary.testsWithoutKill.length
      ? ['Tests that were the first to catch no mutant (another test may have caught it first):', ...summary.testsWithoutKill.map((name) => `  ${name}`)]
      : []),
  ];
}

export function formatMutationReport({ results, notRun }) {
  return [
    'Mutation check',
    ...results.flatMap(resultText),
    ...(notRun.length ? ['Not run:', ...notRun.map(({ file, reason }) => `  ${file}: ${reason}`)] : []),
  ].join('\n');
}
