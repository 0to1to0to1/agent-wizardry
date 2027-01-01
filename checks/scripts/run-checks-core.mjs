import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { filesForScope } from './check-scope.mjs';
import { LEVELS } from './levels.mjs';
import { nxProjectsOf } from './nx-projects.mjs';
import { packageRunOf, savePackageRuns } from './package-runs.mjs';
import { isCoveredByLastPass, recordPass } from './pass-cache.mjs';
import { repositoryChecks } from './repository-checks.mjs';
import { hasOnlyErrorsOutside, hasOnlyStoryErrors } from './story-errors.mjs';
import { strictChecks } from './strict-checks.mjs';

export const EXIT_CODES = { PASSED: 0, FAILED: 1, NOT_VERIFIED: 2, USAGE: 64 };

const CHECKS_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_LINT_CONFIG = path.join(CHECKS_ROOT, 'configs/eslint.global.config.mjs');
const LINT_SCRIPT = path.join(CHECKS_ROOT, 'scripts/lint-changed-lines.mjs');
const TYPECHECK_SCRIPT = path.join(CHECKS_ROOT, 'scripts/typecheck-changed-lines.mjs');
const BOUNDARIES_SCRIPT = path.join(CHECKS_ROOT, 'scripts/boundaries-changed-lines.mjs');
const DUPLICATION_SCRIPT = path.join(CHECKS_ROOT, 'scripts/duplication-changed-lines.mjs');
const DEAD_CODE_SCRIPT = path.join(CHECKS_ROOT, 'scripts/dead-code-changed-lines.mjs');
const ESLINT_PACKAGE = path.join(CHECKS_ROOT, 'node_modules/eslint/package.json');
const PASSING_EXIT_CODES = [0];
const KEPT_LOG_RUNS = 10;
const MS_PER_SECOND = 1000;
const CACHE_FOLDER = 'cache';
const STORY_ERRORS_IGNORED = 'story errors ignored';
const ERRORS_OUTSIDE_GUARDED_FILES_IGNORED = 'errors outside the changed stories ignored';
const REUSED_CHANGES_PASS = { name: 'checks of these changes', status: 'PASS', detail: 'reused: unchanged since the last passing run' };
const REQUIRED_SCOPE_FLAG = { [LEVELS.BATTLE]: 'commit', [LEVELS.FINAL]: 'base', [LEVELS.COMMIT]: 'file', [LEVELS.EDIT]: 'file' };
const USAGE = `Usage: node .local-tools/scripts/run-checks.mjs --level <${Object.values(LEVELS).join('|')}> [--commit <hash>]... [--file <path>]... [--base <branch>] [--verbose]`;

export function parseRunArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      level: { type: 'string' },
      commit: { type: 'string', multiple: true },
      file: { type: 'string', multiple: true },
      base: { type: 'string' },
      verbose: { type: 'boolean', default: false },
    },
  });
  const { level, base, verbose } = values;
  const commits = values.commit ?? [];
  const files = values.file ?? [];
  if (!Object.values(LEVELS).includes(level)) {
    throw new Error(`Unknown level: ${level}. Levels: ${Object.values(LEVELS).join(', ')}`);
  }

  const requiredFlag = REQUIRED_SCOPE_FLAG[level];
  const missesCommit = requiredFlag === 'commit' && commits.length === 0;
  const missesBase = requiredFlag === 'base' && !base;
  const missesFile = requiredFlag === 'file' && files.length === 0;
  if (missesCommit) {
    throw new Error(`${level} needs --commit <hash>`);
  }
  if (missesBase) {
    throw new Error(`${level} needs --base <branch>`);
  }
  if (missesFile) {
    throw new Error(`${level} needs --file <path>`);
  }

  return { level, commits, files, base, verbose };
}

const pad = (value, length = 2) => String(value).padStart(length, '0');

function timestamp(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function logFolderName(date = new Date()) {
  return `${timestamp(date).replace(/[: ]/g, '-')}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
}

function newLogFolder(logsRoot) {
  const logFolder = path.join(logsRoot, logFolderName());
  mkdirSync(logFolder, { recursive: true });
  const runs = readdirSync(logsRoot).sort();
  for (const oldRun of runs.slice(0, Math.max(0, runs.length - KEPT_LOG_RUNS))) {
    rmSync(path.join(logsRoot, oldRun), { recursive: true, force: true });
  }

  return logFolder;
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function runProcess(check, logPath, repoRoot) {
  return new Promise((resolve) => {
    const logFd = openSync(logPath, 'w');
    const child = spawn(check.command, check.args, { cwd: repoRoot, stdio: ['ignore', logFd, logFd], env: check.env ?? process.env });
    const finish = (status) => {
      closeSync(logFd);
      resolve(status);
    };
    child.on('error', () => finish(null));
    child.on('close', finish);
  });
}

async function runCheck(check, index, { logFolder, repoRoot, verbose, onFinished }) {
  if (check.skipReason) {
    return { name: check.name, status: 'SKIP', detail: check.skipReason };
  }

  const logPath = path.join(logFolder, `${pad(index + 1)}-${slug(check.name)}.log`);
  const began = performance.now();
  const status = await runProcess(check, logPath, repoRoot);
  const output = readFileSync(logPath, 'utf-8');
  onFinished({ name: check.name, hasPassed: status === EXIT_CODES.PASSED, output, seconds: (performance.now() - began) / MS_PER_SECOND });
  if (verbose) {
    process.stdout.write(`\n=== ${check.name}\n${output}`);
  }

  const passingExitCodes = check.passingExitCodes ?? PASSING_EXIT_CODES;
  if (passingExitCodes.includes(status)) {
    return { name: check.name, status: 'PASS', detail: '' };
  }

  const failsOnlyOnStories = check.ignoreStoryErrors && hasOnlyStoryErrors(output);
  if (failsOnlyOnStories) {
    return { name: check.name, status: 'PASS', detail: STORY_ERRORS_IGNORED };
  }

  const failsOnlyOutsideGuardedFiles = check.failOnlyOnErrorsIn && hasOnlyErrorsOutside(output, check.failOnlyOnErrorsIn);

  return failsOnlyOutsideGuardedFiles
    ? { name: check.name, status: 'PASS', detail: ERRORS_OUTSIDE_GUARDED_FILES_IGNORED }
    : { name: check.name, status: 'FAIL', detail: path.relative(repoRoot, logPath) };
}

export async function runChecks({ checks, repoRoot, logsRoot, verbose = false, onFinished = () => {} }) {
  const context = { logFolder: newLogFolder(logsRoot), repoRoot, verbose, onFinished };
  const indexed = checks.map((check, index) => ({ check, index }));
  const results = new Array(checks.length);
  for (const { check, index } of indexed.filter(({ check }) => check.writesFiles)) {
    results[index] = await runCheck(check, index, context);
  }
  const readers = indexed.filter(({ check }) => !check.writesFiles);
  const readerResults = await Promise.all(readers.map(({ check, index }) => runCheck(check, index, context)));
  readers.forEach(({ index }, position) => {
    results[index] = readerResults[position];
  });

  return results;
}

const REPORT_SUFFIX = {
  PASS: (detail) => (detail ? ` (${detail})` : ''),
  FAIL: (detail) => `  -> ${detail}`,
  SKIP: (detail) => `: ${detail}`,
};

export function formatReport(label, results, time = timestamp()) {
  const lines = results.map(({ name, status, detail }) => `${status.padEnd(4)}  ${name}${REPORT_SUFFIX[status](detail)}`);

  return [`Checks (${label}, ${time})`, ...lines].join('\n');
}

export function exitCodeFor(results) {
  if (results.some(({ status }) => status === 'FAIL')) {
    return EXIT_CODES.FAILED;
  }

  return results.some(({ status }) => status === 'PASS') ? EXIT_CODES.PASSED : EXIT_CODES.NOT_VERIFIED;
}

function parseOrExit(argv) {
  try {
    return parseRunArgs(argv);
  } catch (error) {
    console.error(`${error.message}\n${USAGE}`);

    return process.exit(EXIT_CODES.USAGE);
  }
}

export async function runChecksCli({
  testCommand,
  lintConfig = DEFAULT_LINT_CONFIG,
  typecheckProjects = [],
  boundaries = null,
  duplication = null,
  deadCode = null,
  storyChecks = [],
} = {}) {
  const args = parseOrExit(process.argv.slice(2));
  const { REPO_ROOT, RUNTIME_ROOT } = await import('./repo-paths.mjs');
  const files = filesForScope({ ...args, repoRoot: REPO_ROOT });
  const cacheScope = { files, repoRoot: REPO_ROOT, runtimeRoot: RUNTIME_ROOT };
  const isReusedPass = args.level === LEVELS.COMMIT && files.length > 0 && isCoveredByLastPass(cacheScope);
  const tools = {
    installed: existsSync(ESLINT_PACKAGE),
    lintScript: LINT_SCRIPT,
    lintConfig,
    typecheckScript: TYPECHECK_SCRIPT,
    typecheckProjects,
    boundariesScript: BOUNDARIES_SCRIPT,
    boundaries,
    cacheRoot: path.join(RUNTIME_ROOT, CACHE_FOLDER),
    duplicationScript: DUPLICATION_SCRIPT,
    duplication,
    deadCodeScript: DEAD_CODE_SCRIPT,
    deadCode,
    storyChecks,
  };
  const checks = [
    ...repositoryChecks({ level: args.level, files, base: args.base, projectsOf: (sources) => nxProjectsOf(sources, REPO_ROOT), testCommand }),
    ...strictChecks({ level: args.level, files, commits: args.commits, base: args.base, tools }),
  ];
  const finished = [];
  const onFinished = (check) => finished.push(check);
  const results = isReusedPass
    ? [REUSED_CHANGES_PASS]
    : await runChecks({ checks, repoRoot: REPO_ROOT, logsRoot: path.join(RUNTIME_ROOT, 'logs'), verbose: args.verbose, onFinished });
  const packageRuns = finished.map((check) => packageRunOf({ ...check, files, isWholeBranch: args.level === LEVELS.FINAL })).filter(Boolean);
  savePackageRuns({ runs: packageRuns, repoRoot: REPO_ROOT, runtimeRoot: RUNTIME_ROOT, commits: args.commits, base: args.base });
  const exitCode = exitCodeFor(results);
  if (args.level === LEVELS.CHANGES && exitCode === EXIT_CODES.PASSED) recordPass(cacheScope);
  console.log(formatReport(`level: ${args.level}`, results));
  process.exit(exitCode);
}
