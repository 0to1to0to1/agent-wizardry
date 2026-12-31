import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isInsideFolders, toGlobs } from '../scripts/scope-globs.mjs';

const SKIPPED_FOLDERS = ['apps/web/src/pages/schedule'];

test('turns each folder into a glob of its TypeScript files by default', () => {
  const globs = toGlobs(['libs/ui', 'apps/web']);

  assert.deepEqual(globs, ['libs/ui/**/*.{ts,tsx}', 'apps/web/**/*.{ts,tsx}']);
});

test('uses the given extension pattern instead of the default', () => {
  const globs = toGlobs(['libs/ui'], 'stories.tsx');

  assert.deepEqual(globs, ['libs/ui/**/*.stories.tsx']);
});

test('finds a file inside one of the folders', () => {
  const isInside = isInsideFolders('apps/web/src/pages/schedule/Week.tsx', SKIPPED_FOLDERS);

  assert.equal(isInside, true);
});

test('does not match a sibling folder that only shares the name prefix', () => {
  const isInside = isInsideFolders('apps/web/src/pages/schedule2/Week.tsx', SKIPPED_FOLDERS);

  assert.equal(isInside, false);
});

test('finds nothing when no folders are given', () => {
  const isInside = isInsideFolders('apps/web/src/pages/Week.tsx', []);

  assert.equal(isInside, false);
});
