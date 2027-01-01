import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { changedLines } from './changed-lines.mjs';
import { bunfigText, formatMutationReport, planMutationRuns, strykerConfig, summarizeReport } from './mutation-plan.mjs';
import { savePackageRuns } from './package-runs.mjs';
import { EXIT_CODES } from './run-checks-core.mjs';

const CHECKS_ROOT = fileURLToPath(new URL('..', import.meta.url));
const STRYKER_SCRIPT = path.join(CHECKS_ROOT, 'node_modules/@stryker-mutator/core/bin/stryker.js');
const RUNNER_PATH = path.join(CHECKS_ROOT, 'node_modules/@hughescr/stryker-bun-runner/dist/index.js');
const TEMP_FOLDER = '.stryker-tmp';
const STRYKER_PACKAGE = '@stryker-mutator/core';
const MS_PER_SECOND = 1000;
const USAGE = 'Usage: node .local-tools/scripts/run-mutation.mjs --base <commit before the battle>';

function git(args, repoRoot) {
  return spawnSync('git', args, { cwd: repoRoot, encoding: 'utf-8' }).stdout;
}

const lines = (text) => text.split('\n').filter(Boolean);

function changedFiles(base, repoRoot) {
  return lines(git(['diff', '--name-only', '--diff-filter=d', `${base}...HEAD`], repoRoot));
}

function uncommitted(files, repoRoot) {
  return files.length ? lines(git(['status', '--porcelain', '--', ...files], repoRoot)) : [];
}

function runFiles(run, context) {
  return {
    folder: path.join(context.runtimeRoot, 'mutation'),
    config: path.join(context.runtimeRoot, 'mutation', `${run.project}.config.json`),
    bunfig: path.join(context.runtimeRoot, 'mutation', `${run.project}.bunfig.toml`),
    report: path.join(context.runtimeRoot, 'mutation', `${run.project}.json`),
    log: path.join(context.runtimeRoot, 'mutation', `${run.project}.log`),
  };
}

function mutatedRepoFiles(run) {
  return run.mutate.map((range) => path.posix.join(run.projectRoot, range.replace(/:\d+-\d+$/, '')));
}

function runOne(run, context) {
  const files = runFiles(run, context);
  const projectDir = path.join(context.repoRoot, run.projectRoot);
  const tempFolder = path.join(projectDir, TEMP_FOLDER);
  const hadTempFolder = existsSync(tempFolder);
  mkdirSync(files.folder, { recursive: true });
  rmSync(files.report, { force: true });
  writeFileSync(files.bunfig, bunfigText(run.bun.preloads));
  writeFileSync(files.config, JSON.stringify(strykerConfig({ run, reportFile: files.report, bunfigFile: files.bunfig, runnerPath: context.runnerPath }), null, 2));
  const logFd = openSync(files.log, 'w');
  const { status } = spawnSync(process.execPath, [context.strykerScript, 'run', files.config], { cwd: projectDir, env: { ...process.env, ...run.bun.env }, stdio: ['ignore', logFd, logFd] });
  closeSync(logFd);

  const leftChanged = uncommitted(mutatedRepoFiles(run), context.repoRoot);
  if (leftChanged.length) {
    return { project: run.project, error: `files left changed, restore them from ${path.posix.join(run.projectRoot, TEMP_FOLDER)}/backup-*: ${leftChanged.join(', ')}` };
  }
  if (!hadTempFolder) rmSync(tempFolder, { recursive: true, force: true });
  const hasReport = status === EXIT_CODES.PASSED && existsSync(files.report);
  if (!hasReport) return { project: run.project, error: path.relative(context.repoRoot, files.log) };

  return { project: run.project, summary: summarizeReport({ report: JSON.parse(readFileSync(files.report, 'utf-8')), projectRoot: run.projectRoot }) };
}

function packageRunOf(run, { summary }, seconds) {
  const unnoticed = summary && [...summary.survived, ...summary.noCoverage];
  const found = unnoticed?.map(({ file, mutator, replacement }) => ({ package: STRYKER_PACKAGE, file, what: `${mutator} -> ${replacement}` })) ?? null;

  return { packages: [STRYKER_PACKAGE], files: mutatedRepoFiles(run), isWholeBranch: false, seconds, found };
}

function runAndRecord(run, context) {
  const began = performance.now();
  const result = runOne(run, context);
  savePackageRuns({ runs: [packageRunOf(run, result, (performance.now() - began) / MS_PER_SECOND)], repoRoot: context.repoRoot, runtimeRoot: context.runtimeRoot, base: context.base });

  return result;
}

export function runMutation({ repoRoot, runtimeRoot, base, isTestFile, projectOf, bunTestOf, strykerScript = STRYKER_SCRIPT, runnerPath = RUNNER_PATH }) {
  const files = changedFiles(base, repoRoot);
  const { runs, notRun } = planMutationRuns({ changed: changedLines({ files, base, repoRoot }), isTestFile, projectOf, bunTestOf });
  if (runs.length === 0) {
    return { exitCode: EXIT_CODES.NOT_VERIFIED, text: `${formatMutationReport({ results: [], notRun })}\nNothing to mutate.` };
  }
  const dirty = uncommitted(files, repoRoot);
  if (dirty.length) {
    return { exitCode: EXIT_CODES.NOT_VERIFIED, text: `Mutation check refused: files of the battle have uncommitted changes:\n${dirty.join('\n')}` };
  }

  const results = runs.map((run) => runAndRecord(run, { repoRoot, runtimeRoot, base, strykerScript, runnerPath }));
  const hasError = results.some(({ error }) => error);

  return { exitCode: hasError ? EXIT_CODES.FAILED : EXIT_CODES.PASSED, text: formatMutationReport({ results, notRun }) };
}

function baseOrExit(argv) {
  const { values } = parseArgs({ args: argv, options: { base: { type: 'string' } } });
  if (values.base) return values.base;
  console.error(USAGE);

  return process.exit(EXIT_CODES.USAGE);
}

export async function runMutationCli({ isTestFile, projectOf, bunTestOf }) {
  const base = baseOrExit(process.argv.slice(2));
  const { REPO_ROOT, RUNTIME_ROOT } = await import('./repo-paths.mjs');
  const { exitCode, text } = runMutation({ repoRoot: REPO_ROOT, runtimeRoot: RUNTIME_ROOT, base, isTestFile, projectOf, bunTestOf });
  console.log(text);
  process.exit(exitCode);
}
