import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { packageRunOf, savePackageRuns } from '../scripts/package-runs.mjs';

const FILES = ['web/Price.tsx', 'web/price.ts'];

const foundBy = (name, output) => packageRunOf({ name, files: FILES, hasPassed: false, output, seconds: 1 }).found;

let runtimeRoot;

beforeEach(() => {
  runtimeRoot = mkdtempSync(path.join(os.tmpdir(), 'package-runs-'));
});

afterEach(() => rmSync(runtimeRoot, { recursive: true, force: true }));

test('gives each lint error to the plugin that owns its rule, and a rule without a plugin to eslint', () => {
  const output = [
    'web/Price.tsx:6:5  react-you-might-not-need-an-effect/no-derived-state  error  Avoid storing derived state.',
    'web/price.ts:2:1  @typescript-eslint/no-magic-numbers  error  No magic number: 7.',
    'web/price.ts:9:1  curly  error  Expected { after if.',
    '3 error(s) on changed lines, 0 warning(s).',
  ].join('\n');

  const found = foundBy('lint (your rules)', output);

  assert.deepEqual(found, [
    { package: 'eslint-plugin-react-you-might-not-need-an-effect', file: 'web/Price.tsx', what: 'react-you-might-not-need-an-effect/no-derived-state' },
    { package: 'typescript-eslint', file: 'web/price.ts', what: '@typescript-eslint/no-magic-numbers' },
    { package: 'eslint', file: 'web/price.ts', what: 'curly' },
  ]);
});

test('leaves out lint warnings, because nobody has to fix them', () => {
  const output = 'web/price.ts:2:1  @typescript-eslint/no-explicit-any  warning  Unexpected any.\nweb/price.ts:9:1  curly  error  Expected {.';

  const found = foundBy('lint (your rules)', output);

  assert.deepEqual(found.map(({ what }) => what), ['curly']);
});

test('names every lint plugin also in a clean run, so a plugin that never finds anything is visible', () => {
  const { packages, found } = packageRunOf({ name: 'lint (your rules)', files: FILES, hasPassed: true, output: '', seconds: 1 });

  assert.deepEqual({ packages, found }, {
    packages: ['eslint', 'typescript-eslint', 'eslint-plugin-react-you-might-not-need-an-effect', 'eslint-plugin-sonarjs', 'eslint-plugin-jest', 'eslint-plugin-testing-library'],
    found: [],
  });
});

test('reads a forbidden import', () => {
  const found = foundBy('boundaries', 'web/price.ts:3  no-ui-in-domain  error  imports ui/Button.tsx\n1 boundary error(s) on changed lines, 0 warning(s).');

  assert.deepEqual(found, [{ package: 'dependency-cruiser', file: 'web/price.ts', what: 'no-ui-in-domain ui/Button.tsx' }]);
});

test('reads copied code without its line numbers, because they move when the file changes', () => {
  const found = foundBy('duplication tests', 'web/price.ts:3-20  copies  web/total.ts:8-25  (18 lines)\n1 copied block(s) touch changed lines.');

  assert.deepEqual(found, [{ package: 'jscpd', file: 'web/price.ts', what: 'copies web/total.ts' }]);
});

test('reads an unused export and an unused file', () => {
  const found = foundBy('dead code', 'web/price.ts:4  unused export  oldPrice\nweb/Price.tsx  unused file\n2 piece(s) of dead code added.');

  assert.deepEqual(found, [
    { package: 'knip', file: 'web/price.ts', what: 'unused export oldPrice' },
    { package: 'knip', file: 'web/Price.tsx', what: 'unused file' },
  ]);
});

test('gives an accessibility problem to the story file of the failed test that follows it', () => {
  const output = [
    "error: Expected the HTML found at $('button') to have no violations:",
    '<button></button>',
    '(fail) web/Price.stories.tsx > Empty renders, passes its play function and has no axe violations [12.00ms]',
  ].join('\n');

  const found = foundBy('stories render, play and pass axe', output);

  assert.deepEqual(found, [{ package: 'jest-axe', file: 'web/Price.stories.tsx', what: 'button' }]);
});

test('saves no result when a check fails without naming a problem, because the tool may have crashed', () => {
  assert.equal(foundBy('dead code', 'knip could not run:\nError: no config'), null);
});

test('saves nothing for a check that runs none of the packages', () => {
  assert.equal(packageRunOf({ name: 'Biome', files: FILES, hasPassed: true, output: '', seconds: 1 }), null);
});

const RUN = { packages: ['knip'], files: ['a.ts'], seconds: 2, found: [] };

function git(...args) {
  return spawnSync('git', ['-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], { cwd: runtimeRoot, encoding: 'utf-8' }).stdout.trim();
}

function commit(message) {
  git('commit', '--quiet', '--allow-empty', '-m', message);

  return git('rev-parse', 'HEAD');
}

const savedRuns = () => readFileSync(path.join(runtimeRoot, 'package-runs.jsonl'), 'utf-8').trim().split('\n').map((line) => JSON.parse(line));

test('adds the runs to the file with their time and branch, one line each', () => {
  git('init', '--quiet', '--initial-branch=feature/price');
  const head = commit('start');

  savePackageRuns({ runs: [RUN], repoRoot: runtimeRoot, runtimeRoot, now: new Date('2027-01-01T10:00:00Z') });
  savePackageRuns({ runs: [RUN], repoRoot: runtimeRoot, runtimeRoot, now: new Date('2027-01-01T11:00:00Z') });

  const saved = { branch: 'feature/price', commits: [head, 'uncommitted'], ...RUN };
  assert.deepEqual(savedRuns(), [{ at: '2027-01-01T10:00:00.000Z', ...saved }, { at: '2027-01-01T11:00:00.000Z', ...saved }]);
});

test('saves the commit before the given commits and then these commits, so a later check can be compared with it', () => {
  git('init', '--quiet');
  const [start, one, two] = ['start', 'one', 'two'].map(commit);

  savePackageRuns({ runs: [RUN], repoRoot: runtimeRoot, runtimeRoot, commits: [one, two] });

  assert.deepEqual(savedRuns()[0].commits, [start, one, two]);
});

test('starts at the commit where the branch left its base, because the base can move on', () => {
  git('init', '--quiet', '--initial-branch=base');
  const start = commit('start');
  git('checkout', '--quiet', '-b', 'feature');
  const one = commit('one');
  git('checkout', '--quiet', 'base');
  commit('base moved on');
  git('checkout', '--quiet', 'feature');

  savePackageRuns({ runs: [RUN], repoRoot: runtimeRoot, runtimeRoot, base: 'base' });

  assert.deepEqual(savedRuns()[0].commits, [start, one]);
});
