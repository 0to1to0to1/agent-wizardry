#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, parseEnv } from 'node:util';

import { contractPath, FROM_CHECKOUT, parseCheckoutSources, parseContract, PUBLIC_ROOT, VARIABLES_FILE } from './variable-files.mjs';

const EXIT_OK = 0;
const EXIT_NO_VALUE = 1;
const EXIT_USAGE = 64;
const USAGE = 'usage: resolve-variable.mjs --project <project settings folder> --checkout <checkout folder> <NAME>';

export function resolveVariable({ name, contractText, variablesText, checkoutRoot }) {
  const declared = parseContract(contractText).find((entry) => entry.name === name);
  if (declared?.valueFrom !== FROM_CHECKOUT) return { problem: `${name} is not a checkout value in the contract` };

  const source = parseCheckoutSources(variablesText).find((entry) => entry.name === name);
  if (!source) return { problem: `${name} has no row in ${VARIABLES_FILE}` };

  const envPath = path.join(checkoutRoot, source.envFile);
  if (!existsSync(envPath)) return { problem: `${name}: ${source.envFile} does not exist in ${checkoutRoot}` };

  const value = parseEnv(readFileSync(envPath, 'utf-8'))[source.variable];
  if (!value) return { problem: `${name}: ${source.variable} is not set in ${source.envFile}` };

  return { value };
}

function main() {
  const { values, positionals } = parseArgs({
    options: { project: { type: 'string' }, checkout: { type: 'string' } },
    allowPositionals: true,
  });
  const [name] = positionals;
  const isComplete = values.project && values.checkout && name;
  if (!isComplete) {
    console.error(USAGE);
    return EXIT_USAGE;
  }

  const { value, problem } = resolveVariable({
    name,
    contractText: readFileSync(contractPath(PUBLIC_ROOT), 'utf-8'),
    variablesText: readFileSync(path.join(values.project, VARIABLES_FILE), 'utf-8'),
    checkoutRoot: values.checkout,
  });
  if (problem) {
    console.error(`${problem}. Stop and ask the user.`);
    return EXIT_NO_VALUE;
  }
  console.log(value);

  return EXIT_OK;
}

if (import.meta.main) process.exitCode = main();
