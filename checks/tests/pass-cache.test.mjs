import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { isCoveredByLastPass, recordPass } from '../scripts/pass-cache.mjs';

let repoRoot;
let runtimeRoot;

function writeFile(file, content) {
  writeFileSync(path.join(repoRoot, file), content);
}

beforeEach(() => {
  repoRoot = mkdtempSync(path.join(os.tmpdir(), 'pass-cache-test-'));
  runtimeRoot = path.join(repoRoot, '.local-tools-runtime');
  writeFile('a.ts', 'export const a = 1;\n');
  writeFile('b.ts', 'export const b = 1;\n');
});

afterEach(() => rmSync(repoRoot, { recursive: true, force: true }));

test('covers files that are unchanged since the last passing homework run, so the commit gate does not repeat it', () => {
  recordPass({ files: ['a.ts', 'b.ts'], repoRoot, runtimeRoot });

  assert.equal(isCoveredByLastPass({ files: ['a.ts'], repoRoot, runtimeRoot }), true);
});

test('does not cover a file changed after the last pass', () => {
  recordPass({ files: ['a.ts'], repoRoot, runtimeRoot });
  writeFile('a.ts', 'export const a = 2;\n');

  assert.equal(isCoveredByLastPass({ files: ['a.ts'], repoRoot, runtimeRoot }), false);
});

test('does not cover a file the last pass did not check', () => {
  recordPass({ files: ['a.ts'], repoRoot, runtimeRoot });

  assert.equal(isCoveredByLastPass({ files: ['a.ts', 'b.ts'], repoRoot, runtimeRoot }), false);
});

test('covers nothing before any pass was recorded', () => {
  assert.equal(isCoveredByLastPass({ files: ['a.ts'], repoRoot, runtimeRoot }), false);
});

test('a new pass replaces the previous one', () => {
  recordPass({ files: ['a.ts'], repoRoot, runtimeRoot });
  recordPass({ files: ['b.ts'], repoRoot, runtimeRoot });

  assert.equal(isCoveredByLastPass({ files: ['a.ts'], repoRoot, runtimeRoot }), false);
});
