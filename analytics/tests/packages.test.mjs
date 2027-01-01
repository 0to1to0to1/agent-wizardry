import assert from 'node:assert/strict';
import { test } from 'node:test';

import { packageRows } from '../packages.mjs';

const at = (minute) => `2027-01-01T10:${String(minute).padStart(2, '0')}:00.000Z`;
const problem = (file, what = 'unused export a', name = 'knip') => ({ package: name, file, what });

function packageRun({ minute, files = ['a.ts'], found = [], packages = ['knip'], seconds = 1, branch = 'feature', isWholeBranch = false, commits = ['start', 'one'] }) {
  return { at: at(minute), branch, isWholeBranch, commits, packages, files, seconds, found };
}

const rowOf = (runs, name = 'knip') => packageRows(runs).find((row) => row.package === name);

test('counts a problem once while it stays, and as fixed when a later run of the file is clean', () => {
  const runs = [
    packageRun({ minute: 1, found: [problem('a.ts')] }),
    packageRun({ minute: 2, found: [problem('a.ts')] }),
    packageRun({ minute: 3 }),
  ];

  const { runs: count, found, fixed, left } = rowOf(runs);

  assert.deepEqual({ count, found, fixed, left }, { count: 3, found: 1, fixed: 1, left: 0 });
});

test('keeps a problem open when a later run did not check its file', () => {
  const runs = [packageRun({ minute: 1, found: [problem('a.ts')] }), packageRun({ minute: 2, files: ['b.ts'] })];

  const { fixed, left } = rowOf(runs);

  assert.deepEqual({ fixed, left }, { fixed: 0, left: 1 });
});

test('counts two equal problems of one file apart, so one fix is one fix', () => {
  const runs = [packageRun({ minute: 1, found: [problem('a.ts'), problem('a.ts')] }), packageRun({ minute: 2, found: [problem('a.ts')] })];

  const { found, fixed, left } = rowOf(runs);

  assert.deepEqual({ found, fixed, left }, { found: 2, fixed: 1, left: 1 });
});

test('a run without a result fixes nothing and is counted apart', () => {
  const runs = [packageRun({ minute: 1, found: [problem('a.ts')] }), packageRun({ minute: 2, found: null })];

  const { runs: count, fixed, left, noResult } = rowOf(runs);

  assert.deepEqual({ count, fixed, left, noResult }, { count: 2, fixed: 0, left: 1, noResult: 1 });
});

test('reads the runs in the order of their time, whatever their order in the file', () => {
  const runs = [packageRun({ minute: 2 }), packageRun({ minute: 1, found: [problem('a.ts')] })];

  assert.equal(rowOf(runs).fixed, 1);
});

test('gives the time of a shared run to its first package only, so the time is not counted twice', () => {
  const runs = [packageRun({ minute: 1, packages: ['eslint', 'eslint-plugin-sonarjs'], seconds: 3, found: [problem('a.ts', 'x', 'eslint-plugin-sonarjs')] })];

  const rows = packageRows(runs).map(({ package: name, seconds, found }) => [name, seconds, found]);

  assert.deepEqual(rows, [['eslint', 3, 0], ['eslint-plugin-sonarjs', null, 1]]);
});

test('counts a problem in a deleted file as fixed after a check of the whole branch, because deleting is how dead code is fixed', () => {
  const runs = [
    packageRun({ minute: 1, files: ['a.ts'], found: [problem('a.ts', 'unused file')], isWholeBranch: true }),
    packageRun({ minute: 2, files: ['b.ts'], isWholeBranch: true }),
  ];

  const { fixed, left } = rowOf(runs);

  assert.deepEqual({ fixed, left }, { fixed: 1, left: 0 });
});

test('keeps a problem of one branch open after a clean check of another branch, because that check looks at other lines', () => {
  const runs = [
    packageRun({ minute: 1, found: [problem('a.ts')], isWholeBranch: true }),
    packageRun({ minute: 2, branch: 'feature-m2', isWholeBranch: true }),
  ];

  const { fixed, left } = rowOf(runs);

  assert.deepEqual({ fixed, left }, { fixed: 0, left: 1 });
});

for (const { behavior, first, later, fixed } of [
  { behavior: 'keeps a problem open when a later check starts after its change, because that check looks at other lines', first: ['start', 'one'], later: ['one', 'two'], fixed: 0 },
  { behavior: 'keeps a problem open when a later check covers fewer commits from the same start', first: ['start', 'one', 'two'], later: ['start', 'one'], fixed: 0 },
  { behavior: 'keeps a problem open when a later check ends before its change', first: ['one', 'two'], later: ['start', 'one'], fixed: 0 },
  { behavior: 'keeps a problem open when a run does not say which commits it checked', first: ['start', 'one'], later: undefined, fixed: 0 },
  { behavior: 'counts a problem as fixed when a check from an earlier start covers its change', first: ['one', 'two'], later: ['start', 'one', 'two', 'fix'], fixed: 1 },
  { behavior: 'counts a problem as fixed when the changed commit replaces the old one', first: ['start', 'one'], later: ['start', 'amended'], fixed: 1 },
]) {
  test(behavior, () => {
    const runs = [{ ...packageRun({ minute: 1, found: [problem('a.ts')] }), commits: first }, { ...packageRun({ minute: 2 }), commits: later }];

    assert.equal(rowOf(runs).fixed, fixed);
  });
}

test('counts a problem once when a battle finds it, the next battle checks other lines, and the mission finds it again', () => {
  const runs = [
    packageRun({ minute: 1, commits: ['start', 'one'], found: [problem('a.ts')] }),
    packageRun({ minute: 2, commits: ['one', 'two'] }),
    packageRun({ minute: 3, commits: ['start', 'one', 'two'], found: [problem('a.ts')] }),
  ];

  const { found, fixed, left } = rowOf(runs);

  assert.deepEqual({ found, fixed, left }, { found: 1, fixed: 0, left: 1 });
});

test('keeps both equal problems open when a smaller check sees only one of them', () => {
  const runs = [
    packageRun({ minute: 1, commits: ['start', 'one'], found: [problem('a.ts')] }),
    packageRun({ minute: 2, commits: ['start', 'one', 'two'], found: [problem('a.ts'), problem('a.ts')] }),
    packageRun({ minute: 3, commits: ['start', 'one'], found: [problem('a.ts')] }),
  ];

  const { found, fixed, left } = rowOf(runs);

  assert.deepEqual({ found, fixed, left }, { found: 2, fixed: 0, left: 2 });
});
