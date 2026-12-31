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

test('the homework level auto-fixes first, then checks the fixed files', () => {
  const checks = checksFor(LEVELS.HOMEWORK);

  assert.deepEqual(namesOf(checks), ['auto-fix Biome', 'Biome', 'typecheck web', 'related tests']);
});

test('the edit level only formats and lints the edited file, so it is fast enough to run after every edit', () => {
  const checks = checksFor(LEVELS.EDIT);

  assert.deepEqual(namesOf(checks), ['auto-fix Biome', 'Biome']);
});

test('the term level runs only the typecheck and the related tests', () => {
  const checks = checksFor(LEVELS.TERM);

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

test('ignores type errors in story files, because stories are updated only in the Storybook term', () => {
  const typechecks = [...checksFor(LEVELS.TERM), ...checksFor(LEVELS.FINAL)].filter(({ name }) => name.includes('typecheck'));

  assert.deepEqual(
    typechecks.map(({ ignoreStoryErrors }) => ignoreStoryErrors),
    [true, true],
  );
});

test('runs the related tests with the test command the project gives', () => {
  const [, relatedTests] = checksFor(LEVELS.TERM);

  assert.deepEqual([relatedTests.command, relatedTests.args], ['project-jest', ['--config', 'local.config.ts', ...SOURCE_FILES]]);
});

test('skips the typecheck when no Nx project owns the files', () => {
  const [typecheck] = checksFor(LEVELS.TERM, { projectsOf: () => [] });

  assert.equal(typecheck.skipReason, 'no Nx project touched');
});

test('skips every file check when no source file changed', () => {
  const checks = checksFor(LEVELS.COMMIT, { files: ['README.md'], projectsOf: () => [] });

  assert.deepEqual(
    checks.map(({ skipReason }) => skipReason),
    ['no changed source files', 'no Nx project touched', 'no changed source files'],
  );
});

test('the commit level runs the homework checks without the auto-fix, because the commit gate never writes files', () => {
  const checks = checksFor(LEVELS.COMMIT);

  assert.deepEqual(namesOf(checks), ['Biome', 'typecheck web', 'related tests']);
});

test('marks the auto-fix as writing files, so it runs before the checks that read them', () => {
  const checks = checksFor(LEVELS.HOMEWORK);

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

test('runs only the tests that import a changed file directly before each commit, because the homework and the commit gate run once per commit', () => {
  const scopes = [LEVELS.HOMEWORK, LEVELS.COMMIT].flatMap(scopeOfRelatedTests);

  assert.deepEqual(scopes, [RELATED_TEST_SCOPES.DIRECT, RELATED_TEST_SCOPES.DIRECT]);
});

test('runs every test that reaches a changed file at the term level, because it runs once for all the commits of a term', () => {
  const scopes = scopeOfRelatedTests(LEVELS.TERM);

  assert.deepEqual(scopes, [RELATED_TEST_SCOPES.REACHING]);
});
