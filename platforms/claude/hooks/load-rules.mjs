import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RULES_FOLDER = fileURLToPath(new URL('../../../development/rules/', import.meta.url));
const PART_LIMIT = 9_500;
const SECTION_START = /\n(?=## )/;
const STDIN = 0;

const headerOf = (file) => `Rule file: ${file}\n\n`;

function ruleSections() {
  return readdirSync(RULES_FOLDER)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .flatMap((file) =>
      readFileSync(path.join(RULES_FOLDER, file), 'utf-8')
        .split(SECTION_START)
        .map((text) => ({ file, text })),
    );
}

function packIntoParts(sections) {
  const parts = [];
  let lastFile = null;
  for (const { file, text } of sections) {
    const current = parts.at(-1);
    const addition = file === lastFile ? `\n${text}` : `\n\n${headerOf(file)}${text}`;
    const fits = current !== undefined && current.length + addition.length <= PART_LIMIT;
    if (fits) parts[parts.length - 1] = current + addition;
    else parts.push(headerOf(file) + text);
    lastFile = file;
  }

  return parts;
}

const partNumber = Number(process.argv[2]);
const { hook_event_name: hookEventName } = JSON.parse(readFileSync(STDIN, 'utf-8'));
const additionalContext = packIntoParts(ruleSections())[partNumber - 1];
if (additionalContext) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
