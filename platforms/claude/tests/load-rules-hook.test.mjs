import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS_FOLDER = fileURLToPath(new URL('../hooks/', import.meta.url));
const RULES_FOLDER = fileURLToPath(new URL('../../../development/rules/', import.meta.url));
const CLAUDE_CODE_LIMIT = 10_000;
const HOOK_EVENTS = ['SessionStart', 'SubagentStart'];

const { hooks } = JSON.parse(readFileSync(path.join(HOOKS_FOLDER, 'hooks.json'), 'utf-8'));

function configuredParts(event) {
  return hooks[event].flatMap((group) => group.hooks).map(({ command }) => command.match(/load-rules\.mjs" (\d+)$/)[1]);
}

function loadPart(part, event = 'SessionStart') {
  const { stdout } = spawnSync('node', [path.join(HOOKS_FOLDER, 'load-rules.mjs'), part], { input: JSON.stringify({ hook_event_name: event }), encoding: 'utf-8' });

  return stdout ? JSON.parse(stdout).hookSpecificOutput : null;
}

const ruleLines = () =>
  readdirSync(RULES_FOLDER).flatMap((file) => readFileSync(path.join(RULES_FOLDER, file), 'utf-8').split('\n').filter((line) => line.trim()));

for (const event of HOOK_EVENTS) {
  test(`${event} loads every line of every rule file through the configured parts`, () => {
    const loaded = new Set(configuredParts(event).flatMap((part) => loadPart(part, event).additionalContext.split('\n')));

    assert.deepEqual(ruleLines().filter((line) => !loaded.has(line)), []);
  });
}

test('keeps each part under the limit of Claude Code, because a longer text is replaced by a preview', () => {
  const lengths = configuredParts('SessionStart').map((part) => loadPart(part).additionalContext.length);

  assert.deepEqual(lengths.filter((length) => length > CLAUDE_CODE_LIMIT), []);
});

test('names the rule file above each of its sections, because rules are cited by file and section', () => {
  const texts = configuredParts('SessionStart').map((part) => loadPart(part).additionalContext);

  const text = texts.find((candidate) => candidate.includes('\n## Git\n'));

  assert.match(text.slice(0, text.indexOf('\n## Git\n')), /Rule file: engineering\.md/);
});

test('answers with the event that asked, because Claude Code ignores the text of another event', () => {
  assert.equal(loadPart('1', 'SubagentStart').hookEventName, 'SubagentStart');
});

test('prints nothing for a part that does not exist', () => {
  assert.equal(loadPart('99'), null);
});
