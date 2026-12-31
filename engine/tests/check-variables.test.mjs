import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { variableProblems } from '../check-variables.mjs';

const CONTRACT = [
  '| Name | Meaning | Required | Value from |',
  '|---|---|---|---|',
  '| `APP-URL` | Address of the app | yes | checkout |',
  '| `APP-STORYBOOK` | Address of Storybook | no | checkout |',
  '| `CHECK-HOMEWORK` | Checks before a commit | yes | project |',
].join('\n');
const APP_URL_ROW = '| `APP-URL` | `.env.example` | `BASE_URL` |';
const CHECK_HOMEWORK_ROW = '| `CHECK-HOMEWORK` | `npm test` |';

let root;

function write(file, text) {
  mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
}

function writeVariables({ checkoutRows = [APP_URL_ROW], projectRows = [CHECK_HOMEWORK_ROW] } = {}) {
  const text = ['## Checkout values', ...checkoutRows, '## Project values', ...projectRows, '## Path aliases', '| `UI` | `libs/ui/src` |'].join('\n');
  write('project/variables.md', text);
}

const problems = () => variableProblems({ publicRoot: path.join(root, 'public'), projectRoot: path.join(root, 'project') });

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'check-variables-test-'));
  write('public/development/variables.contract.md', CONTRACT);
  writeVariables();
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('accepts a project whose names are all declared and defined, without the optional ones', () => {
  write('public/development/skills/example/SKILL.md', 'Open `APP-URL`.');
  write('project/rules/features/list.md', 'Buttons live in `UI`. Open `APP-URL`.');

  const found = problems();

  assert.deepEqual(found, []);
});

test('reports a name that a public file uses and the contract does not declare', () => {
  write('public/development/skills/example/SKILL.md', 'Open `ADMIN-URL`.');

  const found = problems();

  assert.deepEqual(found, ['development/skills/example/SKILL.md: ADMIN-URL is not in the contract']);
});

test('ignores installed packages, because their texts are not ours', () => {
  write('public/checks/node_modules/hashery/README.md', 'Uses `SHA-256`.');

  const found = problems();

  assert.deepEqual(found, []);
});

test('ignores a single upper case word in a public file, because the database rules name SQL words', () => {
  write('public/development/rules/database.md', 'Never run `DROP` or `TRUNCATE`.');

  const found = problems();

  assert.deepEqual(found, []);
});

test('reports a required checkout name without a row', () => {
  writeVariables({ checkoutRows: [] });

  const found = problems();

  assert.deepEqual(found, ['variables.md: APP-URL is required and has no row']);
});

test('reports a required project name without a row', () => {
  writeVariables({ projectRows: [] });

  const found = problems();

  assert.deepEqual(found, ['variables.md: CHECK-HOMEWORK is required and has no row']);
});

test('reports a project value whose name the contract does not declare', () => {
  writeVariables({ projectRows: [CHECK_HOMEWORK_ROW, '| `CHECK-HOMEWRK` | `npm test` |'] });

  const found = problems();

  assert.deepEqual(found, ['variables.md: CHECK-HOMEWRK is not in the contract']);
});

test('reports a checkout row whose name the contract does not declare', () => {
  writeVariables({ checkoutRows: [APP_URL_ROW, '| `APP-ADRESS` | `.env.example` | `BASE_URL` |'] });

  const found = problems();

  assert.deepEqual(found, ['variables.md: APP-ADRESS is not in the contract']);
});

for (const file of ['rules/frontend.md', 'instructions.md']) {
  test(`reports an alias that ${file} uses and variables.md does not define`, () => {
    write(`project/${file}`, 'Buttons live in `UII`.');

    const found = problems();

    assert.deepEqual(found, [`${file}: UII is not an alias in variables.md`]);
  });
}
