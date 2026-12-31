#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { findProject } from '../../engine/find-project.mjs';
import { applyFiles, fileItem, git, linkItem, planFiles, readRecord, RECORD_FILE, STATUS, trackedFiles, writeExcludeBlock, writeRecord } from '../../engine/managed-files.mjs';
import { namedRows, VARIABLES_FILE } from '../../engine/variable-files.mjs';

const PROJECT_LINK = 'ai_tools';
const LOCAL_TOOLS_LINK = '.local-tools';
export const LOCAL_TOOLS_RUNTIME = '.local-tools-runtime/';
const LOCAL_TOOLS_FOLDER = 'local-tools';
const INSTRUCTIONS_FILE = 'instructions.md';
const HIDDEN_FILE = 'hidden.md';
const RULES_FOLDER = 'rules';
const CLAUDE_INSTRUCTIONS = 'CLAUDE.md';
const CLAUDE_RULES = '.claude/rules';
export const CLAUDE_SKILLS = '.claude/skills';
const CLAUDE_LOCAL_SETTINGS = '.claude/settings.local.json';
const SKILL_OFF = 'off';
const CLASH = 'CLASH';
const INSTALLED_STATUS = { [STATUS.MISSING]: 'CREATED', [STATUS.STALE]: 'UPDATED', [STATUS.EXTRA]: 'REMOVED' };
const EXIT_OK = 0;
const EXIT_NEEDS_ATTENTION = 1;
const EXIT_USAGE = 64;
const USAGE = `usage: install-project.mjs --projects <folder of all projects> [--check]

Run it at the top of a checkout. It finds the project by the address of the git remote "origin".
--check shows what would change and changes nothing.

MISSING, STALE, EXTRA: created, updated, removed by a run without --check.
CHANGED: a copy was edited in the checkout. It is left alone: move the edit to the project folder, or delete the copy.
CONFLICT: something the installer did not create is in the way. It is left alone.
CLASH: a personal skill has the name of a team skill, and hides it.`;

function ruleItems(projectFolder) {
  const rulesFolder = path.join(projectFolder, RULES_FOLDER);
  const ruleFiles = existsSync(rulesFolder)
    ? readdirSync(rulesFolder, { withFileTypes: true, recursive: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .sort()
    : [];

  return [
    fileItem(`${CLAUDE_RULES}/${VARIABLES_FILE}`, readFileSync(path.join(projectFolder, VARIABLES_FILE))),
    ...ruleFiles.map((file) => fileItem(path.join(CLAUDE_RULES, path.relative(rulesFolder, file)), readFileSync(file))),
  ];
}

function wantedItems({ checkoutRoot, projectFolder }) {
  const hasLocalTools = existsSync(path.join(projectFolder, LOCAL_TOOLS_FOLDER));

  return [
    linkItem(PROJECT_LINK, path.relative(checkoutRoot, realpathSync(projectFolder))),
    linkItem(CLAUDE_INSTRUCTIONS, `${PROJECT_LINK}/${INSTRUCTIONS_FILE}`),
    ...(hasLocalTools ? [linkItem(LOCAL_TOOLS_LINK, `${PROJECT_LINK}/${LOCAL_TOOLS_FOLDER}`)] : []),
    ...ruleItems(projectFolder),
  ];
}

function readLocalSettings(checkoutRoot) {
  const settingsPath = path.join(checkoutRoot, CLAUDE_LOCAL_SETTINGS);

  return existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf-8')) : {};
}

function planHiddenSkills({ projectFolder, settings, record }) {
  const overrides = settings.skillOverrides ?? {};
  const hidden = namedRows(readFileSync(path.join(projectFolder, HIDDEN_FILE), 'utf-8').split('\n')).map(([skill]) => skill);
  const shownAgain = record.hiddenSkills.filter((skill) => !hidden.includes(skill) && overrides[skill] === SKILL_OFF);

  return [
    ...hidden.map((skill) => ({ skill, status: overrides[skill] === SKILL_OFF ? STATUS.OK : STATUS.MISSING })),
    ...shownAgain.map((skill) => ({ skill, status: STATUS.EXTRA })),
  ];
}

function applyHiddenSkills({ checkoutRoot, settings, plan }) {
  const isUpToDate = plan.every(({ status }) => status === STATUS.OK);
  if (isUpToDate) return;

  const shownAgain = new Set(plan.filter(({ status }) => status === STATUS.EXTRA).map(({ skill }) => skill));
  const kept = Object.entries(settings.skillOverrides ?? {}).filter(([skill]) => !shownAgain.has(skill));
  const added = plan.filter(({ status }) => status === STATUS.MISSING).map(({ skill }) => [skill, SKILL_OFF]);
  const settingsPath = path.join(checkoutRoot, CLAUDE_LOCAL_SETTINGS);
  mkdirSync(path.dirname(settingsPath), { recursive: true });
  writeFileSync(settingsPath, `${JSON.stringify({ ...settings, skillOverrides: Object.fromEntries([...kept, ...added]) }, null, 2)}\n`);
}

function clashingSkills({ checkoutRoot, personalSkillsRoot }) {
  const teamSkillsRoot = path.join(checkoutRoot, CLAUDE_SKILLS);
  const canClash = existsSync(teamSkillsRoot) && existsSync(personalSkillsRoot);
  if (!canClash) return [];

  const teamFolder = path.relative(checkoutRoot, realpathSync(teamSkillsRoot));
  const teamSkills = new Set(trackedFiles(checkoutRoot, [teamFolder]).map((file) => path.relative(teamFolder, file).split(path.sep)[0]));

  return readdirSync(personalSkillsRoot).filter((skill) => teamSkills.has(skill));
}

export function installProject({ checkoutRoot, projectFolder, personalSkillsRoot, isCheck }) {
  const record = readRecord(checkoutRoot);
  const settings = readLocalSettings(checkoutRoot);
  const files = planFiles({ checkoutRoot, items: wantedItems({ checkoutRoot, projectFolder }), record });
  const skills = planHiddenSkills({ projectFolder, settings, record });
  const clashes = clashingSkills({ checkoutRoot, personalSkillsRoot });

  if (!isCheck) {
    const installed = applyFiles({ checkoutRoot, plan: files, record });
    applyHiddenSkills({ checkoutRoot, settings, plan: skills });
    const hiddenSkills = skills.filter(({ status }) => status !== STATUS.EXTRA).map(({ skill }) => skill);
    writeRecord(checkoutRoot, { ...installed, hiddenSkills });
    writeExcludeBlock(checkoutRoot, [...Object.keys(installed.links), ...Object.keys(installed.files), RECORD_FILE, LOCAL_TOOLS_RUNTIME]);
  }

  const shown = (status) => (isCheck ? status : (INSTALLED_STATUS[status] ?? status));

  return [
    ...files.map(({ file, status }) => ({ status: shown(status), name: file })),
    ...skills.map(({ skill, status }) => ({ status: shown(status), name: `hidden skill ${skill}` })),
    ...clashes.map((skill) => ({ status: CLASH, name: `skill ${skill}` })),
  ];
}

function main() {
  const { values } = parseArgs({ options: { projects: { type: 'string' }, check: { type: 'boolean', default: false }, help: { type: 'boolean', default: false } } });
  if (values.help || !values.projects) {
    console.log(USAGE);
    return values.help ? EXIT_OK : EXIT_USAGE;
  }

  const checkoutRoot = realpathSync(process.cwd());
  if (!existsSync(path.join(checkoutRoot, '.git'))) {
    console.error(`${checkoutRoot} is not the top of a git checkout.`);
    return EXIT_USAGE;
  }

  const { projectFolder, problem } = findProject({ projectsRoot: values.projects, repository: git(checkoutRoot, ['remote', 'get-url', 'origin']) });
  if (problem) {
    console.error(problem);
    return EXIT_USAGE;
  }

  const personalSkillsRoot = path.join(os.homedir(), CLAUDE_SKILLS);
  const results = installProject({ checkoutRoot, projectFolder, personalSkillsRoot, isCheck: values.check });
  console.log(results.map(({ status, name }) => `${status.padEnd(9)} ${name}`).join('\n'));

  const isSettled = ({ status }) => status === STATUS.OK || Object.values(INSTALLED_STATUS).includes(status);

  return results.every(isSettled) ? EXIT_OK : EXIT_NEEDS_ATTENTION;
}

if (import.meta.main) process.exitCode = main();
