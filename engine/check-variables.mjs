#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { contractPath, parseAliases, parseCheckoutSources, parseContract, parseProjectValueNames, PUBLIC_ROOT, VARIABLES_FILE } from './variable-files.mjs';

const RULES_FOLDER = 'rules';
const INSTRUCTIONS_FILE = 'instructions.md';
const MARKDOWN_EXTENSION = '.md';
const PACKAGES_FOLDER = 'node_modules';
const PUBLIC_NAME = /`([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)`/g;
const RULE_NAME = /`([A-Z]{2,}(?:-[A-Z0-9]+)*)`/g;
const EXIT_OK = 0;
const EXIT_PROBLEMS = 1;
const EXIT_USAGE = 64;
const USAGE = 'usage: check-variables.mjs --project <project settings folder>';

const isInPackages = (folder) => folder.split(path.sep).includes(PACKAGES_FOLDER);

function markdownFiles(folder) {
  if (!existsSync(folder)) return [];

  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(MARKDOWN_EXTENSION) && !isInPackages(entry.parentPath))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

function unknownNames({ files, pattern, known, root, message }) {
  return files.flatMap((file) => {
    const names = new Set([...readFileSync(file, 'utf-8').matchAll(pattern)].map((match) => match[1]));

    return [...names].filter((name) => !known.has(name)).map((name) => `${path.relative(root, file)}: ${name} ${message}`);
  });
}

export function variableProblems({ publicRoot, projectRoot }) {
  const contract = parseContract(readFileSync(contractPath(publicRoot), 'utf-8'));
  const variablesText = readFileSync(path.join(projectRoot, VARIABLES_FILE), 'utf-8');
  const declaredNames = new Set(contract.map(({ name }) => name));
  const sourceNames = new Set([...parseCheckoutSources(variablesText).map(({ name }) => name), ...parseProjectValueNames(variablesText)]);
  const instructionsPath = path.join(projectRoot, INSTRUCTIONS_FILE);
  const ruleFiles = [...markdownFiles(path.join(projectRoot, RULES_FOLDER)), ...(existsSync(instructionsPath) ? [instructionsPath] : [])];

  return [
    ...unknownNames({
      files: markdownFiles(publicRoot),
      pattern: PUBLIC_NAME,
      known: declaredNames,
      root: publicRoot,
      message: 'is not in the contract',
    }),
    ...contract
      .filter(({ name, isRequired }) => isRequired && !sourceNames.has(name))
      .map(({ name }) => `${VARIABLES_FILE}: ${name} is required and has no row`),
    ...[...sourceNames].filter((name) => !declaredNames.has(name)).map((name) => `${VARIABLES_FILE}: ${name} is not in the contract`),
    ...unknownNames({
      files: ruleFiles,
      pattern: RULE_NAME,
      known: new Set([...declaredNames, ...parseAliases(variablesText)]),
      root: projectRoot,
      message: `is not an alias in ${VARIABLES_FILE}`,
    }),
  ];
}

function main() {
  const { values } = parseArgs({ options: { project: { type: 'string' } } });
  if (!values.project) {
    console.error(USAGE);
    return EXIT_USAGE;
  }

  const problems = variableProblems({ publicRoot: PUBLIC_ROOT, projectRoot: values.project });
  console.log(problems.length === 0 ? 'No problems.' : problems.join('\n'));

  return problems.length === 0 ? EXIT_OK : EXIT_PROBLEMS;
}

if (import.meta.main) process.exitCode = main();
