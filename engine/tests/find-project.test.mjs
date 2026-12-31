import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { findProject } from '../find-project.mjs';

const REPOSITORY = 'git@example.test:team/app.git';

let projectsRoot;

function addProject(name, repository) {
  mkdirSync(path.join(projectsRoot, name));
  writeFileSync(path.join(projectsRoot, name, 'project.md'), `# Project\n\n| Key | Value |\n|---|---|\n| Repository | \`${repository}\` |\n`);
}

beforeEach(() => {
  projectsRoot = mkdtempSync(path.join(os.tmpdir(), 'find-project-test-'));
});

afterEach(() => rmSync(projectsRoot, { recursive: true, force: true }));

test('finds the project by the repository address in its project.md', () => {
  addProject('other', 'git@example.test:team/other.git');
  addProject('app', REPOSITORY);

  const result = findProject({ projectsRoot, repository: REPOSITORY });

  assert.deepEqual(result, { projectFolder: path.join(projectsRoot, 'app') });
});

test('refuses a repository that no project names', () => {
  addProject('other', 'git@example.test:team/other.git');

  const result = findProject({ projectsRoot, repository: REPOSITORY });

  assert.deepEqual(result, { problem: `No project in ${projectsRoot} has the repository ${REPOSITORY}` });
});

test('refuses to choose when two projects name the same repository', () => {
  addProject('app', REPOSITORY);
  addProject('app-copy', REPOSITORY);

  const result = findProject({ projectsRoot, repository: REPOSITORY });

  assert.deepEqual(result, { problem: `More than one project has the repository ${REPOSITORY}: app, app-copy` });
});

test('refuses when the folder of all projects does not exist, because a new user has none yet', () => {
  const missingRoot = path.join(projectsRoot, 'missing');

  const result = findProject({ projectsRoot: missingRoot, repository: REPOSITORY });

  assert.deepEqual(result, { problem: `The folder of all projects does not exist: ${missingRoot}` });
});
