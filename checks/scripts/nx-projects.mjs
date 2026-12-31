import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const PROJECT_FILE = 'project.json';
const ROOT_FOLDER = '.';

function nxProjectOf(file, repoRoot) {
  for (let folder = path.dirname(file); folder !== ROOT_FOLDER; folder = path.dirname(folder)) {
    const projectFile = path.join(repoRoot, folder, PROJECT_FILE);
    if (existsSync(projectFile)) {
      return JSON.parse(readFileSync(projectFile, 'utf-8')).name;
    }
  }

  return null;
}

export function nxProjectsOf(files, repoRoot) {
  return [...new Set(files.map((file) => nxProjectOf(file, repoRoot)).filter(Boolean))];
}
