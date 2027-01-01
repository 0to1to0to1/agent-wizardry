import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseTitle } from '../titles.mjs';

const CASES = [
  ['M1.1: show the price', { works: ['M1.1'], kind: 'build', misses: [] }],
  ['M1.1: fix the price column', { works: ['M1.1'], kind: 'build', misses: [] }],
  ['M1.2 fix X3: reminder test', { works: ['M1.2'], kind: 'fix', misses: ['X3'] }],
  ['M1.2 fix X3, X4: two tests', { works: ['M1.2'], kind: 'fix', misses: ['X3', 'X4'] }],
  ['M1.2 Fix: no id given', { works: ['M1.2'], kind: 'fix', misses: [] }],
  ['Audit M1: code and tests', { works: ['M1'], kind: 'audit', misses: [] }],
  ['Audit end: refactor', { works: [], kind: 'audit', misses: [] }],
  ['Cases M1: run them', { works: ['M1'], kind: 'cases', misses: [] }],
  ['Plan: check round 1', { works: [], kind: 'plan', misses: [] }],
  ['Look for a file', { works: [], kind: 'other', misses: [] }],
];

for (const [title, expected] of CASES) {
  test(`reads the title "${title}" as ${expected.kind}`, () => {
    assert.deepEqual(parseTitle(title), expected);
  });
}
