import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { resolveVariable } from '../resolve-variable.mjs';

const CONTRACT = [
  '| Name | Meaning | Required | Value from |',
  '|---|---|---|---|',
  '| `APP-URL` | Address of the app | yes | checkout |',
  '| `TEST-COMMAND` | Runs the tests | no | project |',
].join('\n');
const VARIABLES = [
  '## Checkout values',
  '| Name | Env file | Variable |',
  '|---|---|---|',
  '| `APP-URL` | `.env.example` | `BASE_URL` |',
  '| `TEST-COMMAND` | `.env.example` | `SECRET` |',
  '| `DB-PASSWORD` | `.env.example` | `SECRET` |',
].join('\n');

let checkoutRoot;

const writeEnv = (text) => writeFileSync(path.join(checkoutRoot, '.env.example'), text);
const resolve = (name, variablesText = VARIABLES) => resolveVariable({ name, contractText: CONTRACT, variablesText, checkoutRoot });

beforeEach(() => {
  checkoutRoot = mkdtempSync(path.join(os.tmpdir(), 'resolve-variable-test-'));
});

afterEach(() => rmSync(checkoutRoot, { recursive: true, force: true }));

test('returns only the value of the asked name, without its quotes', () => {
  writeEnv('SECRET=hidden\nBASE_URL="https://example.test"\n');

  const result = resolve('APP-URL');

  assert.deepEqual(result, { value: 'https://example.test' });
});

test('refuses a name that is not in the contract, so a row alone cannot open a secret', () => {
  writeEnv('SECRET=hidden\n');

  const result = resolve('DB-PASSWORD');

  assert.deepEqual(result, { problem: 'DB-PASSWORD is not a checkout value in the contract' });
});

test('refuses a name whose value comes from the project', () => {
  writeEnv('SECRET=hidden\n');

  const result = resolve('TEST-COMMAND');

  assert.deepEqual(result, { problem: 'TEST-COMMAND is not a checkout value in the contract' });
});

test('reports a name without a row in variables.md', () => {
  const result = resolve('APP-URL', '## Checkout values\n');

  assert.deepEqual(result, { problem: 'APP-URL has no row in variables.md' });
});

test('reports a missing env file', () => {
  const result = resolve('APP-URL');

  assert.deepEqual(result, { problem: `APP-URL: .env.example does not exist in ${checkoutRoot}` });
});

for (const [state, text] of [['missing', 'SECRET=hidden\n'], ['empty', 'BASE_URL=\nSECRET=hidden\n']]) {
  test(`reports a variable that is ${state} in the env file, and shows no other line of it`, () => {
    writeEnv(text);

    const result = resolve('APP-URL');

    assert.deepEqual(result, { problem: 'APP-URL: BASE_URL is not set in .env.example' });
  });
}
