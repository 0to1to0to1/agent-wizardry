import path from 'node:path';

import { LEVELS } from './levels.mjs';
import { isSourceFile } from './repository-checks.mjs';
import { isInsideFolders } from './scope-globs.mjs';
import { isStoryFile } from './story-files.mjs';

const LINT_LEVELS = new Set([LEVELS.CHANGES, LEVELS.COMMIT, LEVELS.EDIT]);
const TYPECHECK_LEVELS = new Set([LEVELS.CHANGES, LEVELS.COMMIT, LEVELS.BATTLE]);
export const LINT_NAME = 'lint (your rules)';
export const BOUNDARIES_NAME = 'boundaries';
const BOUNDARIES_CACHE = 'boundaries';
export const DUPLICATION_NAME = 'duplication';
export const DEAD_CODE_NAME = 'dead code';
const NOT_INSTALLED = 'strict check tools not installed: run npm install in ai/public/checks';

const commitArgsOf = (commits) => commits.flatMap((commit) => ['--commit', commit]);

function lintCheck({ sources, commits, tools }) {
  if (!tools.installed) return { name: LINT_NAME, skipReason: NOT_INSTALLED };
  if (sources.length === 0) return { name: LINT_NAME, skipReason: 'no changed source files' };

  return { name: LINT_NAME, command: 'node', args: [tools.lintScript, '--config', tools.lintConfig, ...commitArgsOf(commits), ...sources] };
}

function typecheckChecks({ sources, commits, tools }) {
  const layers = tools.typecheckProjects ?? [];

  return layers
    .map((layer) => ({ layer, layerFiles: sources.filter((file) => isInsideFolders(file, layer.scope)) }))
    .filter(({ layerFiles }) => layerFiles.length > 0)
    .map(({ layer, layerFiles }) => ({
      name: `strict typecheck ${layer.name}`,
      command: 'node',
      args: [tools.typecheckScript, '--tsconfig', layer.tsconfig, ...commitArgsOf(commits), ...layerFiles],
    }));
}

function boundariesCheck({ sources, commits, tools }) {
  if (!tools.boundaries || sources.length === 0) return [];
  if (!tools.installed) return [{ name: BOUNDARIES_NAME, skipReason: NOT_INSTALLED }];

  const { config, tsconfig, roots } = tools.boundaries;
  const rootArgs = roots.flatMap((root) => ['--root', root]);
  const cacheArgs = ['--cache', path.join(tools.cacheRoot, BOUNDARIES_CACHE)];

  return [
    {
      name: BOUNDARIES_NAME,
      command: 'node',
      args: [tools.boundariesScript, '--config', config, '--tsconfig', tsconfig, ...rootArgs, ...cacheArgs, ...commitArgsOf(commits), ...sources],
    },
  ];
}

function duplicationRun({ run, sources, base, tools }) {
  const { name, paths, ignore = [], pattern, minLines, minTokens } = run;
  const args = [
    tools.duplicationScript,
    ...paths.flatMap((folder) => ['--path', folder]),
    ...ignore.flatMap((glob) => ['--ignore', glob]),
    ...(pattern ? ['--pattern', pattern] : []),
    '--min-lines',
    String(minLines),
    '--min-tokens',
    String(minTokens),
    '--base',
    base,
    ...sources,
  ];

  return { name: `${DUPLICATION_NAME} ${name}`, command: 'node', args };
}

function duplicationChecks({ sources, base, tools }) {
  const runs = tools.duplication ?? [];
  if (runs.length === 0 || sources.length === 0) return [];
  if (!tools.installed) return [{ name: DUPLICATION_NAME, skipReason: NOT_INSTALLED }];

  return runs.map((run) => duplicationRun({ run, sources, base, tools }));
}

function deadCodeCheck({ sources, base, tools }) {
  if (!tools.deadCode || sources.length === 0) return [];
  if (!tools.installed) return [{ name: DEAD_CODE_NAME, skipReason: NOT_INSTALLED }];

  return [{ name: DEAD_CODE_NAME, command: 'node', args: [tools.deadCodeScript, '--config', tools.deadCode.config, '--base', base, ...sources] }];
}

function storyChecks({ files, tools }) {
  const storyFiles = files.filter(isStoryFile);

  return (tools.storyChecks ?? []).map(({ name, command }) =>
    storyFiles.length > 0 ? { name, ...command(storyFiles) } : { name, skipReason: 'no changed story files' },
  );
}

export function strictChecks({ level, files, commits, base, tools }) {
  if (level === LEVELS.STORYBOOK) return storyChecks({ files, tools });

  const sources = files.filter(isSourceFile);
  const lint = LINT_LEVELS.has(level) ? [lintCheck({ sources, commits, tools })] : [];
  const typechecks = TYPECHECK_LEVELS.has(level) ? typecheckChecks({ sources, commits, tools }) : [];
  const boundaries = TYPECHECK_LEVELS.has(level) ? boundariesCheck({ sources, commits, tools }) : [];
  const duplication = level === LEVELS.FINAL ? duplicationChecks({ sources, base, tools }) : [];
  const deadCode = level === LEVELS.FINAL ? deadCodeCheck({ sources, base, tools }) : [];

  return [...lint, ...typechecks, ...boundaries, ...duplication, ...deadCode];
}
