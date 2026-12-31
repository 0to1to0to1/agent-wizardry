import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CACHE_FILE = 'last-pass.json';

function hashOf(repoRoot, file) {
  const absolute = path.join(repoRoot, file);

  return existsSync(absolute) ? createHash('sha256').update(readFileSync(absolute)).digest('hex') : null;
}

export function recordPass({ files, repoRoot, runtimeRoot }) {
  mkdirSync(runtimeRoot, { recursive: true });
  const hashes = Object.fromEntries(files.map((file) => [file, hashOf(repoRoot, file)]));
  writeFileSync(path.join(runtimeRoot, CACHE_FILE), `${JSON.stringify(hashes, null, 2)}\n`);
}

export function isCoveredByLastPass({ files, repoRoot, runtimeRoot }) {
  const cacheFile = path.join(runtimeRoot, CACHE_FILE);
  if (!existsSync(cacheFile)) return false;

  const passedHashes = JSON.parse(readFileSync(cacheFile, 'utf-8'));

  return files.every((file) => file in passedHashes && passedHashes[file] === hashOf(repoRoot, file));
}
