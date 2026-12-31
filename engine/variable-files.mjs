import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUBLIC_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const VARIABLES_FILE = 'variables.md';
export const FROM_CHECKOUT = 'checkout';

const CONTRACT_FILE = 'development/variables.contract.md';
const CHECKOUT_HEADING = '## Checkout values';
const PROJECT_HEADING = '## Project values';
const ALIASES_HEADING = '## Path aliases';
const SECTION_PREFIX = '## ';
const NAMED_ROW = /^\|\s*`[^`]+`\s*\|/;
const CODE_SPAN = /^`([^`]*)`$/;
const REQUIRED = 'yes';

export const contractPath = (publicRoot) => path.join(publicRoot, CONTRACT_FILE);

export function namedRows(lines) {
  return lines
    .filter((line) => NAMED_ROW.test(line))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim().replace(CODE_SPAN, '$1')));
}

export function sectionLines(text, heading) {
  const lines = text.split('\n');
  const start = lines.indexOf(heading);
  if (start === -1) return [];

  const following = lines.slice(start + 1);
  const end = following.findIndex((line) => line.startsWith(SECTION_PREFIX));

  return end === -1 ? following : following.slice(0, end);
}

export function parseContract(text) {
  return namedRows(text.split('\n')).map(([name, , required, valueFrom]) => ({ name, isRequired: required === REQUIRED, valueFrom }));
}

export function parseCheckoutSources(text) {
  return namedRows(sectionLines(text, CHECKOUT_HEADING)).map(([name, envFile, variable]) => ({ name, envFile, variable }));
}

export function parseProjectValueNames(text) {
  return namedRows(sectionLines(text, PROJECT_HEADING)).map(([name]) => name);
}

export function parseAliases(text) {
  return namedRows(sectionLines(text, ALIASES_HEADING)).map(([alias]) => alias);
}
