import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

import { nxProjectsOf } from '../scripts/nx-projects.mjs';

const REPO = mkdtempSync(path.join(os.tmpdir(), 'nx-projects-test-'));
mkdirSync(path.join(REPO, 'apps/web/src/pages'), { recursive: true });
writeFileSync(path.join(REPO, 'apps/web/project.json'), JSON.stringify({ name: 'web' }));

after(() => rmSync(REPO, { recursive: true, force: true }));

test('finds the project of a file through the nearest project.json above it', () => {
  const projects = nxProjectsOf(['apps/web/src/pages/Home.tsx', 'apps/web/src/App.tsx'], REPO);

  assert.deepEqual(projects, ['web']);
});

test('finds no project for a file outside every project', () => {
  const projects = nxProjectsOf(['tools/script.ts'], REPO);

  assert.deepEqual(projects, []);
});
