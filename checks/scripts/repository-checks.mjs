import { LEVELS } from './levels.mjs';

const BIOME = 'node_modules/.bin/biome';
const NX = 'node_modules/.bin/nx';
const JEST = 'node_modules/.bin/jest';
const SOURCE_FILE_PATTERN = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

export const isSourceFile = (file) => SOURCE_FILE_PATTERN.test(file);
const FIXER_PASSING_EXIT_CODES = [0, 1];
const TYPECHECK_TARGET = 'typecheck';
const FINAL_TARGETS = ['lint', TYPECHECK_TARGET, 'test', 'integ', 'build'];
const NO_SOURCE_FILES = 'no changed source files';

export const RELATED_TEST_SCOPES = { DIRECT: 'direct', REACHING: 'reaching' };

const repositoryJest = (files) => ({ command: JEST, args: ['--passWithNoTests', '--findRelatedTests', ...files] });

const skip = (name, skipReason) => ({ name, skipReason });

function biomeFix(sources) {
  return sources.length
    ? {
        name: 'auto-fix Biome',
        command: BIOME,
        args: ['check', '--write', '--no-errors-on-unmatched', ...sources],
        passingExitCodes: FIXER_PASSING_EXIT_CODES,
        writesFiles: true,
      }
    : skip('auto-fix Biome', NO_SOURCE_FILES);
}

function biome(sources) {
  return sources.length ? { name: 'Biome', command: BIOME, args: ['check', '--no-errors-on-unmatched', ...sources] } : skip('Biome', NO_SOURCE_FILES);
}

function typecheck(projects) {
  return projects.length
    ? {
        name: `typecheck ${projects.join(', ')}`,
        command: NX,
        args: ['run-many', '-t', TYPECHECK_TARGET, '-p', ...projects],
        ignoreStoryErrors: true,
      }
    : skip('typecheck', 'no Nx project touched');
}

function storyTypecheck(stories, projects) {
  return projects.length
    ? {
        name: `typecheck ${projects.join(', ')}`,
        command: NX,
        args: ['run-many', '-t', TYPECHECK_TARGET, '-p', ...projects],
        failOnlyOnErrorsIn: stories,
      }
    : skip('typecheck', 'no Nx project touched');
}

function relatedTests(sources, testCommand, scope) {
  return sources.length ? { name: 'related tests', ...testCommand(sources, { scope }) } : skip('related tests', NO_SOURCE_FILES);
}

function nxAffected(base) {
  return FINAL_TARGETS.map((target) => ({
    name: `Nx affected: ${target}`,
    command: NX,
    args: ['affected', '-t', target, `--base=${base}`],
    ignoreStoryErrors: target === TYPECHECK_TARGET,
  }));
}

const CHECKS_BY_LEVEL = {
  [LEVELS.CHANGES]: ({ sources, projects, testCommand }) => [
    biomeFix(sources),
    biome(sources),
    typecheck(projects),
    relatedTests(sources, testCommand, RELATED_TEST_SCOPES.DIRECT),
  ],
  [LEVELS.BATTLE]: ({ sources, projects, testCommand }) => [typecheck(projects), relatedTests(sources, testCommand, RELATED_TEST_SCOPES.REACHING)],
  [LEVELS.STORYBOOK]: ({ sources, projects }) => [storyTypecheck(sources, projects)],
  [LEVELS.FINAL]: ({ base }) => nxAffected(base),
  [LEVELS.COMMIT]: ({ sources, projects, testCommand }) => [
    biome(sources),
    typecheck(projects),
    relatedTests(sources, testCommand, RELATED_TEST_SCOPES.DIRECT),
  ],
  [LEVELS.EDIT]: ({ sources }) => [biomeFix(sources), biome(sources)],
};

export function repositoryChecks({ level, files, base, projectsOf, testCommand = repositoryJest }) {
  const sources = files.filter(isSourceFile);

  return CHECKS_BY_LEVEL[level]({ sources, projects: projectsOf(sources), base, testCommand });
}
