import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { loadGuardConfig, toProjectPath } from '../guard-config.mjs';

const AGENT_TABLE = `# Guard

## Agents

| Agent | May edit | Never edits |
|---|---|---|
| \`planner\` | \`ai_tools/tasks/\` | none |
| \`briefer\` | \`ai_tools/tasks/*/brief.md\` | none |
| \`auditor\` | none | all |
| \`coder\` | all | \`ai_tools/\` |
`;

let workFolder;
let projectRoot;
let settingsRoot;

beforeEach(() => {
  workFolder = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'guard-config-test-')));
  projectRoot = path.join(workFolder, 'project');
  settingsRoot = path.join(workFolder, 'settings');
  mkdirSync(settingsRoot, { recursive: true });
  mkdirSync(projectRoot, { recursive: true });
  symlinkSync(settingsRoot, path.join(projectRoot, 'ai_tools'));
});

afterEach(() => rmSync(workFolder, { recursive: true, force: true }));

test('reads the folders each agent may edit and never edits', () => {
  const agentTable = path.join(workFolder, 'agents.md');
  writeFileSync(agentTable, AGENT_TABLE);

  const { agents } = loadGuardConfig(agentTable);

  assert.deepEqual(agents, {
    planner: { allowed: ['ai_tools/tasks/'], blocked: [] },
    briefer: { allowed: ['ai_tools/tasks/*/brief.md'], blocked: [] },
    auditor: { allowed: [], blocked: null },
    coder: { allowed: null, blocked: ['ai_tools/'] },
  });
});

test('maps a real path behind a project link to its path through the link, because agents may use either', () => {
  const file = toProjectPath(path.join(settingsRoot, 'tasks/x/brief.md'), projectRoot);

  assert.equal(file, 'ai_tools/tasks/x/brief.md');
});

test('maps an absolute path inside the project to a project-relative path', () => {
  const file = toProjectPath(path.join(projectRoot, 'apps/web/src/App.tsx'), projectRoot);

  assert.equal(file, 'apps/web/src/App.tsx');
});
