import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hasOnlyErrorsOutside, hasOnlyStoryErrors } from '../scripts/story-errors.mjs';

test('accepts output whose every type error is in a story file', () => {
  const output = [
    'libs/ui/Button/Button.stories.tsx(12,5): error TS2322: Type string is not assignable to type number.',
    'libs/ui/Card/Card.stories.ts(3,1): error TS2307: Cannot find module.',
  ].join('\n');

  assert.equal(hasOnlyStoryErrors(output), true);
});

test('rejects output with a type error outside story files', () => {
  const output = [
    'libs/ui/Button/Button.stories.tsx(12,5): error TS2322: Type string is not assignable to type number.',
    'libs/ui/Button/Button.tsx(8,3): error TS2322: Type string is not assignable to type number.',
  ].join('\n');

  assert.equal(hasOnlyStoryErrors(output), false);
});

test('rejects output with no recognizable type error, because the failure may be a crash', () => {
  const output = 'NX   Running target typecheck failed\nError: spawn tsc ENOENT';

  assert.equal(hasOnlyStoryErrors(output), false);
});

test('rejects output with a type error in one of the given files', () => {
  const output = 'libs/ui/Button/Button.stories.tsx(12,5): error TS2322: Type string is not assignable to type number.';

  assert.equal(hasOnlyErrorsOutside(output, ['libs/ui/Button/Button.stories.tsx']), false);
});

test('accepts output whose every type error is outside the given files', () => {
  const output = 'libs/ui/Card/Card.stories.tsx(3,1): error TS2307: Cannot find module.';

  assert.equal(hasOnlyErrorsOutside(output, ['libs/ui/Button/Button.stories.tsx']), true);
});
