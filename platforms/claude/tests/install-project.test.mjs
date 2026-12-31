import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { installProject } from '../install-project.mjs';

const SKELETON = fileURLToPath(new URL('../../../skeleton/project', import.meta.url));
const INSTALLER = fileURLToPath(new URL('../install-project.mjs', import.meta.url));
const RULE = '.claude/rules/features/orders.md';
const LOCAL_SETTINGS = '.claude/settings.local.json';

let root;
let checkoutRoot;
let projectFolder;
let personalSkillsRoot;

const inCheckout = (file) => path.join(checkoutRoot, file);
const read = (file) => readFileSync(inCheckout(file), 'utf-8');
const hashOf = (text) => createHash('sha256').update(text).digest('hex');
const gitInCheckout = (...args) => spawnSync('git', args, { cwd: checkoutRoot, encoding: 'utf-8' });

function write(folder, file, text) {
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  writeFileSync(path.join(folder, file), text);
}

function addTeamFile(file, text) {
  write(checkoutRoot, file, text);
  gitInCheckout('add', '-f', file);
}

const hideSkills = (...skills) => write(projectFolder, 'hidden.md', `| Skill | Reason |\n|---|---|\n${skills.map((skill) => `| \`${skill}\` | not used |\n`).join('')}`);
const run = ({ isCheck = false } = {}) => installProject({ checkoutRoot, projectFolder, personalSkillsRoot, isCheck });
const statusOf = (results, name) => results.find((result) => result.name === name)?.status;

beforeEach(() => {
  root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'install-project-test-')));
  checkoutRoot = path.join(root, 'checkout');
  projectFolder = path.join(root, 'projects/app');
  personalSkillsRoot = path.join(root, 'personal-skills');
  mkdirSync(checkoutRoot);
  gitInCheckout('init');
  cpSync(SKELETON, projectFolder, { recursive: true });
  write(projectFolder, 'rules/features/orders.md', 'first version\n');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test('links the project folder and the instructions, copies the rules, and hides all of it from git', () => {
  run();

  assert.equal(realpathSync(inCheckout('ai_tools')), projectFolder);
  assert.equal(readlinkSync(inCheckout('CLAUDE.md')), 'ai_tools/instructions.md');
  assert.equal(read(RULE), 'first version\n');
  assert.equal(existsSync(inCheckout('.claude/rules/variables.md')), true);
  assert.equal(gitInCheckout('status', '--porcelain').stdout, '');
});

for (const [name, hasLocalTools] of [['links local-tools when the project has it', true], ['makes no local-tools link when the project has none', false]]) {
  test(name, () => {
    if (hasLocalTools) write(projectFolder, 'local-tools/check.mjs', '');

    run();

    assert.equal(existsSync(inCheckout('.local-tools')), hasLocalTools);
  });
}

test('changes nothing with --check and reports what is missing', () => {
  hideSkills('team-skill');

  const results = run({ isCheck: true });

  assert.deepEqual(new Set(results.map(({ status }) => status)), new Set(['MISSING']));
  assert.equal(gitInCheckout('status', '--porcelain', '--ignored').stdout, '');
});

test('a second run finds everything in place', () => {
  hideSkills('team-skill');
  run();

  const results = run();

  assert.deepEqual(new Set(results.map(({ status }) => status)), new Set(['OK']));
});

test('shows a copy as STALE when the source is newer, then updates it', () => {
  run();
  write(projectFolder, 'rules/features/orders.md', 'second version\n');

  const checked = run({ isCheck: true });
  const installed = run();

  assert.equal(statusOf(checked, RULE), 'STALE');
  assert.equal(statusOf(installed, RULE), 'UPDATED');
  assert.equal(read(RULE), 'second version\n');
});

test('never overwrites a copy that was edited in the checkout, also on a later run', () => {
  run();
  write(checkoutRoot, RULE, 'my edit\n');
  write(projectFolder, 'rules/features/orders.md', 'second version\n');
  run();

  const results = run();

  assert.equal(statusOf(results, RULE), 'CHANGED');
  assert.equal(read(RULE), 'my edit\n');
});

test('removes the copy of a dropped rule', () => {
  run();
  rmSync(path.join(projectFolder, 'rules'), { recursive: true });

  const results = run();

  assert.equal(statusOf(results, RULE), 'REMOVED');
  assert.equal(existsSync(inCheckout(RULE)), false);
});

test('keeps the copy of a dropped rule when it was edited in the checkout', () => {
  run();
  write(checkoutRoot, RULE, 'my edit\n');
  rmSync(path.join(projectFolder, 'rules'), { recursive: true });

  const results = run();

  assert.equal(statusOf(results, RULE), 'CHANGED');
  assert.equal(read(RULE), 'my edit\n');
});

test('leaves a team file alone when it has the path of a rule copy', () => {
  addTeamFile(RULE, 'team rule\n');

  const results = run();

  assert.equal(statusOf(results, RULE), 'CONFLICT');
  assert.equal(read(RULE), 'team rule\n');
});

test('does not remove a copy that the team has added to git since', () => {
  run();
  gitInCheckout('add', '-f', RULE);
  rmSync(path.join(projectFolder, 'rules'), { recursive: true });

  run();

  assert.equal(read(RULE), 'first version\n');
});

test('writes no rule copies through a team link', () => {
  mkdirSync(inCheckout('.claude'));
  mkdirSync(inCheckout('team-rules'));
  symlinkSync('../team-rules', inCheckout('.claude/rules'));

  const results = run();

  assert.equal(statusOf(results, RULE), 'CONFLICT');
  assert.equal(existsSync(inCheckout('team-rules/features/orders.md')), false);
});

test('relinks what its record names, removes the links and unedited copies it no longer needs, and keeps links that changed since', () => {
  symlinkSync('../old-settings', inCheckout('ai_tools'));
  mkdirSync(inCheckout('.claude'));
  symlinkSync('../flow/fly', inCheckout('.claude/fly'));
  symlinkSync('somewhere-else', inCheckout('mine'));
  write(checkoutRoot, '.claude/rules/old.md', 'old rule\n');
  const links = { ai_tools: '../old-settings', '.claude/fly': '../flow/fly', mine: '../old-target' };
  write(checkoutRoot, '.ai-tools-manifest.json', JSON.stringify({ links, files: { '.claude/rules/old.md': hashOf('old rule\n') } }));

  const results = run();

  assert.equal(statusOf(results, 'ai_tools'), 'UPDATED');
  assert.equal(statusOf(results, '.claude/fly'), 'REMOVED');
  assert.equal(statusOf(results, '.claude/rules/old.md'), 'REMOVED');
  assert.equal(readlinkSync(inCheckout('mine')), 'somewhere-else');
});

test('rewrites only its own block in the exclude file', () => {
  const exclude = '.git/info/exclude';
  write(checkoutRoot, exclude, '/before\n');
  run();
  write(checkoutRoot, exclude, `${read(exclude)}/after\n`);
  rmSync(path.join(projectFolder, 'rules'), { recursive: true });

  run();

  const lines = read(exclude).split('\n');
  assert.equal(lines.at(0), '/before');
  assert.equal(lines.at(-2), '/after');
  assert.equal(lines.filter((line) => line === '/CLAUDE.md').length, 1);
  assert.equal(lines.includes(`/${RULE}`), false);
});

test('turns off a hidden team skill and keeps the other local settings', () => {
  write(checkoutRoot, LOCAL_SETTINGS, JSON.stringify({ permissions: { allow: ['Edit'] }, skillOverrides: { mine: 'off' } }));
  hideSkills('team-skill');

  run();

  assert.deepEqual(JSON.parse(read(LOCAL_SETTINGS)), { permissions: { allow: ['Edit'] }, skillOverrides: { mine: 'off', 'team-skill': 'off' } });
});

test('shows a team skill again when its row is gone, and keeps a skill the user turned off', () => {
  write(checkoutRoot, LOCAL_SETTINGS, JSON.stringify({ skillOverrides: { mine: 'off' } }));
  hideSkills('team-skill');
  run();
  hideSkills();

  run();

  assert.deepEqual(JSON.parse(read(LOCAL_SETTINGS)), { skillOverrides: { mine: 'off' } });
});

test('reports a personal skill that has the name of a team skill, but not one that only our links share', () => {
  addTeamFile('.github/skills/deploy/SKILL.md', 'team skill');
  write(checkoutRoot, '.github/skills/ours/SKILL.md', 'not in git');
  mkdirSync(inCheckout('.claude'));
  symlinkSync('../.github/skills', inCheckout('.claude/skills'));
  for (const skill of ['deploy', 'ours', 'review']) mkdirSync(path.join(personalSkillsRoot, skill), { recursive: true });

  const clashes = run().filter(({ status }) => status === 'CLASH');

  assert.deepEqual(clashes, [{ status: 'CLASH', name: 'skill deploy' }]);
});

test('the command finds the project by the git remote, and its exit code tells if something is left to do', () => {
  const repository = 'git@example.test:team/app.git';
  gitInCheckout('remote', 'add', 'origin', repository);
  write(projectFolder, 'project.md', `| Repository | \`${repository}\` |\n`);
  const command = (...args) => spawnSync('node', [INSTALLER, '--projects', path.join(root, 'projects'), ...args], { cwd: checkoutRoot, env: { ...process.env, HOME: root } }).status;

  const exitCodes = [command('--check'), command(), command('--check')];

  assert.deepEqual(exitCodes, [1, 0, 0]);
});
