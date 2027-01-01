import path from 'node:path';
import { cwd } from 'node:process';
import { parseArgs } from 'node:util';
import { ESLint } from 'eslint';

import { changedLines, isOnChangedLine, textBeforeChange } from './changed-lines.mjs';

const ERROR_SEVERITY = 2;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;
const COMPLEXITY_RULE = 'sonarjs/cognitive-complexity';
const COMPLEXITY_SCORE = /from (\d+) to/;

const USAGE = `Lints files and reports only the problems on the lines a scope changed,
and each function that the scope made more complex than the limit allows.

Usage:
  node lint-changed-lines.mjs --config <eslint config> [--commit <hash>]... [--base <branch>] <files>

Without --commit or --base, the scope is the uncommitted changes. Errors fail; warnings are shown.`;

const { values, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { config: { type: 'string' }, commit: { type: 'string', multiple: true, default: [] }, base: { type: 'string' } },
});
if (!values.config) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const repoRoot = cwd();
const changed = changedLines({ files, commits: values.commit, base: values.base, repoRoot });
const eslint = new ESLint({ overrideConfigFile: path.resolve(values.config), cwd: repoRoot, errorOnUnmatchedPattern: false });
const results = await eslint.lintFiles(files);

const scoreOf = ({ message }) => Number(message.match(COMPLEXITY_SCORE)[1]);

function sameLineIn(otherText, text, line) {
  const lines = text.split('\n');
  const lineText = lines[line - 1];
  const earlierCopies = lines.slice(0, line - 1).filter((candidate) => candidate === lineText).length;
  const copies = otherText.split('\n').flatMap((candidate, index) => (candidate === lineText ? [index + 1] : []));

  return copies[earlierCopies];
}

async function grownFunctions({ file, filePath, source, messages }) {
  const complexFunctions = messages.filter(({ ruleId, line }) => ruleId === COMPLEXITY_RULE && !isOnChangedLine(changed, file, line));
  if (!changed.has(file) || complexFunctions.length === 0) return [];
  const oldText = textBeforeChange({ file, commits: values.commit, base: values.base, repoRoot });
  if (oldText === null) return [];

  const [oldResult] = await eslint.lintText(oldText, { filePath });
  const oldComplexFunctions = oldResult.messages.filter(({ ruleId }) => ruleId === COMPLEXITY_RULE);

  return complexFunctions.filter((message) => {
    const oldLine = sameLineIn(oldText, source, message.line);
    const oldScores = oldComplexFunctions.filter(({ line }) => line === oldLine).map(scoreOf);

    return scoreOf(message) > Math.max(0, ...oldScores);
  });
}

async function problemsOf({ filePath, source, messages }) {
  const file = path.relative(repoRoot, filePath);
  const onChangedLines = messages.filter(({ line }) => isOnChangedLine(changed, file, line));
  const grown = await grownFunctions({ file, filePath, source, messages });

  return [...onChangedLines, ...grown].map((message) => ({ file, ...message }));
}

const problems = (await Promise.all(results.map(problemsOf))).flat();

for (const { file, line, column, ruleId, message, severity } of problems) {
  const level = severity === ERROR_SEVERITY ? 'error' : 'warning';
  console.log(`${file}:${line}:${column}  ${ruleId ?? 'parse'}  ${level}  ${message}`);
}

const errorCount = problems.filter(({ severity }) => severity === ERROR_SEVERITY).length;
console.log(`${errorCount} error(s) in the change, ${problems.length - errorCount} warning(s).`);
process.exit(errorCount > 0 ? EXIT_FAILED : EXIT_OK);
