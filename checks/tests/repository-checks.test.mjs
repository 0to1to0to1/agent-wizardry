import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LEVELS } from '../scripts/levels.mjs';
import { RELATED_TEST_SCOPES, repositoryChecks } from '../scripts/repository-checks.mjs';

const SOURCE_FILES = ['apps/web/src/App.tsx'];
const PROJECT_TEST_COMMAND = { command: 'project-jest', args: ['--config', 'local.config.ts'] };

function checksFor(level, overrides = {}) {
  return repositoryChecks({
    level,
    files: SOURCE_FILES,
    base: 'main',
    projectsOf: () => ['web'],
    testCommand: (files) => ({ ...PROJECT_TEST_COMMAND, args: [...PROJECT_TEST_COMMAND.args, ...files] }),
    ...overrides,
  });
}

const namesOf = (checks) => checks.map(({ name }) => name);

test('the changes level auto-fixes first, then checks the fixed files', () => {
  const checks = checksFor(LEVELS.CHANGES);

  assert.deepEqual(namesOf(checks), ['auto-fix Biome', 'Biome', 'typecheck web', 'related tests']);
});

test('the edit level only formats and lints the edited file, so it is fast enough to run after every edit', () => {
  const checks = checksFor(LEVELS.EDIT);

  assert.deepEqual(namesOf(checks), ['auto-fix Biome', 'Biome']);
});

test('the battle level runs only the typecheck and the related tests', () => {
  const checks = checksFor(LEVELS.BATTLE);

  assert.deepEqual(namesOf(checks), ['typecheck web', 'related tests']);
});

test('the final level runs every Nx target against the base as a separate check', () => {
  const checks = checksFor(LEVELS.FINAL);

  assert.deepEqual(
    checks.map(({ name, args }) => [name, args.at(-1)]),
    ['lint', 'typecheck', 'test', 'integ', 'build'].map((target) => [`Nx affected: ${target}`, '--base=main']),
  );
});

test('the storybook level typechecks the projects of the changed stories, failing only on errors in those stories', () => {
  const storyFiles = ['libs/ui/Button/Button.stories.tsx'];

  const checks = checksFor(LEVELS.STORYBOOK, { files: storyFiles, projectsOf: () => ['ui'] });

  assert.deepEqual(
    checks.map(({ name, failOnlyOnErrorsIn, ignoreStoryErrors }) => ({ name, failOnlyOnErrorsIn, ignoreStoryErrors })),
    [{ name: 'typecheck ui', failOnlyOnErrorsIn: storyFiles, ignoreStoryErrors: undefined }],
  );
});

test('ignores type errors in story files, because stories are updated only in the Storybook stage', () => {
  const typechecks = [...checksFor(LEVELS.BATTLE), ...checksFor(LEVELS.FINAL)].filter(({ name }) => name.includes('typecheck'));

  assert.deepEqual(
    typechecks.map(({ ignoreStoryErrors }) => ignoreStoryErrors),
    [true, true],
  );
});

test('runs the related tests with the test command the project gives', () => {
  const [, relatedTests] = checksFor(LEVELS.BATTLE);

  assert.deepEqual([relatedTests.command, relatedTests.args], ['project-jest', ['--config', 'local.config.ts', ...SOURCE_FILES]]);
});

test('skips the typecheck when no Nx project owns the files', () => {
  const [typecheck] = checksFor(LEVELS.BATTLE, { projectsOf: () => [] });

  assert.equal(typecheck.skipReason, 'no Nx project touched');
});

test('skips every file check when no source file changed', () => {
  const checks = checksFor(LEVELS.COMMIT, { files: ['README.md'], projectsOf: () => [] });

  assert.deepEqual(
    checks.map(({ skipReason }) => skipReason),
    ['no changed source files', 'no Nx project touched', 'no changed source files'],
  );
});

test('the commit level runs the checks of the changes level without the auto-fix, because the commit gate never writes files', () => {
  const checks = checksFor(LEVELS.COMMIT);

  assert.deepEqual(namesOf(checks), ['Biome', 'typecheck web', 'related tests']);
});

test('marks the auto-fix as writing files, so it runs before the checks that read them', () => {
  const checks = checksFor(LEVELS.CHANGES);

  assert.deepEqual(
    checks.map(({ name, writesFiles = false }) => [name, writesFiles]),
    [
      ['auto-fix Biome', true],
      ['Biome', false],
      ['typecheck web', false],
      ['related tests', false],
    ],
  );
});

const scopeOfRelatedTests = (level) => {
  const scopes = [];
  checksFor(level, {
    testCommand: (files, { scope }) => {
      scopes.push(scope);

      return { command: 'project-jest', args: files };
    },
  });

  return scopes;
};

test('runs only the tests that import a changed file directly before each commit, because the battle and the commit gate run once per commit', () => {
  const scopes = [LEVELS.CHANGES, LEVELS.COMMIT].flatMap(scopeOfRelatedTests);

  assert.deepEqual(scopes, [RELATED_TEST_SCOPES.DIRECT, RELATED_TEST_SCOPES.DIRECT]);
});

test('runs every test that reaches a changed file at the battle level, because it runs once for all the commits of a battle', () => {
  const scopes = scopeOfRelatedTests(LEVELS.BATTLE);

  assert.deepEqual(scopes, [RELATED_TEST_SCOPES.REACHING]);
});
