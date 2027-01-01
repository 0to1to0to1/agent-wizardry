import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

import { BOUNDARIES_NAME, DEAD_CODE_NAME, DUPLICATION_NAME, LINT_NAME } from './strict-checks.mjs';

const PACKAGE_RUNS_FILE = 'package-runs.jsonl';
const UNCOMMITTED = 'uncommitted';
const ESLINT = 'eslint';
const PACKAGE_BY_RULE_PREFIX = {
  '@typescript-eslint': 'typescript-eslint',
  'react-you-might-not-need-an-effect': 'eslint-plugin-react-you-might-not-need-an-effect',
  sonarjs: 'eslint-plugin-sonarjs',
  jest: 'eslint-plugin-jest',
  'testing-library': 'eslint-plugin-testing-library',
};
const AXE_CHECK = /\baxe\b/;
const LINT_ERROR = /^(.+?):\d+:\d+ {2}(\S+) {2}error {2}/gm;
const BOUNDARY_ERROR = /^(.+?):\d+ {2}(.+?) {2}error {2}imports (.+)$/gm;
const COPY = /^(.+?):\d+-\d+ {2}copies {2}(.+?):\d+-\d+ {2}/gm;
const DEAD_CODE = /^(.+?)(?::\d+)? {2}(unused \w+(?: {2}.+)?)$/gm;
const AXE_LINE = /found at \$\('(.+)'\) to have no violations|^\(fail\) (\S+) > /gm;

const packageOfRule = (rule) => {
  const prefix = rule.slice(0, Math.max(rule.lastIndexOf('/'), 0));

  return prefix === '' ? ESLINT : (PACKAGE_BY_RULE_PREFIX[prefix] ?? prefix);
};

function readLint(output) {
  return [...output.matchAll(LINT_ERROR)].map(([, file, rule]) => ({ package: packageOfRule(rule), file, what: rule }));
}

function readAxe(output) {
  const found = [];
  let selectorsOfTest = [];
  for (const [, selector, failedFile] of output.matchAll(AXE_LINE)) {
    if (selector) {
      selectorsOfTest.push(selector);
      continue;
    }
    found.push(...selectorsOfTest.map((what) => ({ package: 'jest-axe', file: failedFile, what })));
    selectorsOfTest = [];
  }

  return found;
}

const PACKAGE_CHECKS = [
  { isCheck: (name) => name === LINT_NAME, packages: [ESLINT, ...Object.values(PACKAGE_BY_RULE_PREFIX)], read: readLint },
  {
    isCheck: (name) => name === BOUNDARIES_NAME,
    packages: ['dependency-cruiser'],
    read: (output) => [...output.matchAll(BOUNDARY_ERROR)].map(([, file, rule, to]) => ({ package: 'dependency-cruiser', file, what: `${rule} ${to}` })),
  },
  {
    isCheck: (name) => name.startsWith(DUPLICATION_NAME),
    packages: ['jscpd'],
    read: (output) => [...output.matchAll(COPY)].map(([, file, copied]) => ({ package: 'jscpd', file, what: `copies ${copied}` })),
  },
  {
    isCheck: (name) => name === DEAD_CODE_NAME,
    packages: ['knip'],
    read: (output) => [...output.matchAll(DEAD_CODE)].map(([, file, what]) => ({ package: 'knip', file, what: what.replace('  ', ' ') })),
  },
  { isCheck: (name) => AXE_CHECK.test(name), packages: ['jest-axe'], read: readAxe },
];

export function packageRunOf({ name, files, isWholeBranch, hasPassed, output, seconds }) {
  const check = PACKAGE_CHECKS.find(({ isCheck }) => isCheck(name));
  if (!check) return null;

  const problems = check.read(output);
  const hasResult = hasPassed || problems.length > 0;

  return { packages: check.packages, files, isWholeBranch, seconds, found: hasResult ? problems : null };
}

function checkedCommits({ commits, base, git }) {
  if (base) {
    const [start] = git('merge-base', base, 'HEAD');

    return [start, ...git('rev-list', '--reverse', `${start}..HEAD`)];
  }

  return commits.length > 0 ? git('rev-parse', `${commits[0]}^`, ...commits) : [...git('rev-parse', 'HEAD'), UNCOMMITTED];
}

export function savePackageRuns({ runs, repoRoot, runtimeRoot, commits = [], base, now = new Date() }) {
  if (runs.length === 0) return;

  const git = (...args) => spawnSync('git', args, { cwd: repoRoot, encoding: 'utf-8' }).stdout.split('\n').filter(Boolean);
  const [branch = ''] = git('branch', '--show-current');
  const scope = { at: now.toISOString(), branch, commits: checkedCommits({ commits, base, git }) };
  mkdirSync(runtimeRoot, { recursive: true });
  appendFileSync(path.join(runtimeRoot, PACKAGE_RUNS_FILE), runs.map((run) => `${JSON.stringify({ ...scope, ...run })}\n`).join(''));
}
