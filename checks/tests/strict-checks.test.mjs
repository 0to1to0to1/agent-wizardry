import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LEVELS } from '../scripts/levels.mjs';
import { strictChecks } from '../scripts/strict-checks.mjs';

const TOOLS = { installed: true, lintScript: '/checks/scripts/lint-changed-lines.mjs', lintConfig: '/project/eslint.config.mjs' };

function checksFor(level, overrides = {}) {
  return strictChecks({ level, files: ['src/App.tsx', 'README.md'], commits: [], tools: TOOLS, ...overrides });
}

test('lints the changed source files with the project config at the changes level', () => {
  const [lint] = checksFor(LEVELS.CHANGES);

  assert.deepEqual([lint.name, lint.args], ['lint (your rules)', [TOOLS.lintScript, '--config', TOOLS.lintConfig, 'src/App.tsx']]);
});

test('lints only the lines of the given commits', () => {
  const [lint] = checksFor(LEVELS.CHANGES, { commits: ['abc'] });

  assert.deepEqual(lint.args, [TOOLS.lintScript, '--config', TOOLS.lintConfig, '--commit', 'abc', 'src/App.tsx']);
});

test('lints at the commit gate too', () => {
  assert.equal(checksFor(LEVELS.COMMIT).length, 1);
});

test('lints after each edit, and runs nothing slower', () => {
  assert.deepEqual(checksFor(LEVELS.EDIT).map(({ name }) => name), ['lint (your rules)']);
});

test('adds no strict check at the battle, storybook and final levels yet', () => {
  const levels = [LEVELS.BATTLE, LEVELS.STORYBOOK, LEVELS.FINAL];

  assert.deepEqual(
    levels.map((level) => checksFor(level).length),
    [0, 0, 0],
  );
});

test('skips the lint and says how to install, when the tools are not installed', () => {
  const [lint] = checksFor(LEVELS.CHANGES, { tools: { ...TOOLS, installed: false } });

  assert.match(lint.skipReason, /npm install/);
});

const LAYERS = {
  ...TOOLS,
  typecheckScript: '/checks/scripts/typecheck-changed-lines.mjs',
  typecheckProjects: [
    { name: 'frontend', tsconfig: '/project/frontend.strict.json', scope: ['src'] },
    { name: 'backend', tsconfig: '/project/backend.strict.json', scope: ['server'] },
  ],
};

test('runs the strict typecheck of each layer the changed files touch, with only that layer files', () => {
  const checks = checksFor(LEVELS.CHANGES, { tools: LAYERS, files: ['src/App.tsx', 'src/tests/App.test.tsx'] });

  assert.deepEqual(
    checks.filter(({ name }) => name.startsWith('strict typecheck')).map(({ name, args }) => [name, args]),
    [['strict typecheck frontend', [LAYERS.typecheckScript, '--tsconfig', '/project/frontend.strict.json', 'src/App.tsx', 'src/tests/App.test.tsx']]],
  );
});

test('runs the strict typecheck at the battle level on the lines of its commits', () => {
  const checks = checksFor(LEVELS.BATTLE, { tools: LAYERS, commits: ['abc'], files: ['server/route.ts'] });

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args]),
    [['strict typecheck backend', [LAYERS.typecheckScript, '--tsconfig', '/project/backend.strict.json', '--commit', 'abc', 'server/route.ts']]],
  );
});

const WITH_BOUNDARIES = {
  ...TOOLS,
  boundariesScript: '/checks/scripts/boundaries-changed-lines.mjs',
  boundaries: { config: '/project/boundaries.cjs', tsconfig: 'tsconfig.base.json', roots: ['apps', 'libs'] },
  cacheRoot: '/runtime/cache',
};

test('checks the import boundaries of the changed source files with the project rules, reading the project roots through a cache', () => {
  const checks = checksFor(LEVELS.BATTLE, { tools: WITH_BOUNDARIES, commits: ['abc'] });

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args]),
    [
      [
        'boundaries',
        [
          WITH_BOUNDARIES.boundariesScript,
          '--config',
          '/project/boundaries.cjs',
          '--tsconfig',
          'tsconfig.base.json',
          '--root',
          'apps',
          '--root',
          'libs',
          '--cache',
          '/runtime/cache/boundaries',
          '--commit',
          'abc',
          'src/App.tsx',
        ],
      ],
    ],
  );
});

test('adds no boundaries check when the project has no boundary rules', () => {
  const checks = checksFor(LEVELS.BATTLE);

  assert.equal(
    checks.some(({ name }) => name === 'boundaries'),
    false,
  );
});

const WITH_DUPLICATION = {
  ...TOOLS,
  duplicationScript: '/checks/scripts/duplication-changed-lines.mjs',
  duplication: [
    { name: 'code', paths: ['src', 'lib'], ignore: ['**/*.stories.*'], minLines: 5, minTokens: 50 },
    { name: 'tests', paths: ['src'], pattern: '**/*.test.tsx', minLines: 15, minTokens: 50 },
  ],
};

test('looks for copies of the branch changes at the final level, across the project areas, once per duplication run', () => {
  const checks = checksFor(LEVELS.FINAL, { tools: WITH_DUPLICATION, base: 'develop' });

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args]),
    [
      [
        'duplication code',
        [
          WITH_DUPLICATION.duplicationScript,
          '--path',
          'src',
          '--path',
          'lib',
          '--ignore',
          '**/*.stories.*',
          '--min-lines',
          '5',
          '--min-tokens',
          '50',
          '--base',
          'develop',
          'src/App.tsx',
        ],
      ],
      [
        'duplication tests',
        [
          WITH_DUPLICATION.duplicationScript,
          '--path',
          'src',
          '--pattern',
          '**/*.test.tsx',
          '--min-lines',
          '15',
          '--min-tokens',
          '50',
          '--base',
          'develop',
          'src/App.tsx',
        ],
      ],
    ],
  );
});

test('leaves duplication to the final level, because a single battle is too small to copy across', () => {
  const checks = checksFor(LEVELS.BATTLE, { tools: WITH_DUPLICATION, commits: ['abc'] });

  assert.equal(
    checks.some(({ name }) => name.startsWith('duplication')),
    false,
  );
});

const WITH_DEAD_CODE = {
  ...TOOLS,
  deadCodeScript: '/checks/scripts/dead-code-changed-lines.mjs',
  deadCode: { config: '.local-tools/configs/knip.config.mjs' },
};

test('looks for dead code the branch added at the final level', () => {
  const checks = checksFor(LEVELS.FINAL, { tools: WITH_DEAD_CODE, base: 'develop' });

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args]),
    [['dead code', [WITH_DEAD_CODE.deadCodeScript, '--config', '.local-tools/configs/knip.config.mjs', '--base', 'develop', 'src/App.tsx']]],
  );
});

test('leaves dead code to the final level, because an export can find its user in a later battle', () => {
  const checks = checksFor(LEVELS.BATTLE, { tools: WITH_DEAD_CODE, commits: ['abc'] });

  assert.equal(
    checks.some(({ name }) => name === 'dead code'),
    false,
  );
});

const WITH_STORY_CHECKS = {
  ...TOOLS,
  storyChecks: [{ name: 'story rules', command: (files) => ({ command: 'node', args: ['check-stories.mjs', ...files] }) }],
};

test('runs the project story checks on the changed story files at the storybook level', () => {
  const checks = checksFor(LEVELS.STORYBOOK, { tools: WITH_STORY_CHECKS, files: ['ui/Button/stories/Button.stories.tsx', 'ui/Button/Button.tsx'] });

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args]),
    [['story rules', ['check-stories.mjs', 'ui/Button/stories/Button.stories.tsx']]],
  );
});

test('skips the story checks when no story file changed', () => {
  const [storyRules] = checksFor(LEVELS.STORYBOOK, { tools: WITH_STORY_CHECKS, files: ['ui/Button/Button.tsx'] });

  assert.equal(storyRules.skipReason, 'no changed story files');
});

test('skips the lint when no source file changed', () => {
  const [lint] = checksFor(LEVELS.CHANGES, { files: ['README.md'] });

  assert.equal(lint.skipReason, 'no changed source files');
});
