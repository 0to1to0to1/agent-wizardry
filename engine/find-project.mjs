import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const PROJECT_FILE = 'project.md';

const REPOSITORY_ROW = /^\|\s*Repository\s*\|\s*`([^`]+)`\s*\|/m;

export function findProject({ projectsRoot, repository }) {
  if (!existsSync(projectsRoot)) return { problem: `The folder of all projects does not exist: ${projectsRoot}` };

  const folders = readdirSync(projectsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(projectsRoot, entry.name));
  const matches = folders.filter((folder) => {
    const projectFile = path.join(folder, PROJECT_FILE);

    return existsSync(projectFile) && readFileSync(projectFile, 'utf-8').match(REPOSITORY_ROW)?.[1] === repository;
  });
  if (matches.length === 0) return { problem: `No project in ${projectsRoot} has the repository ${repository}` };
  if (matches.length > 1) return { problem: `More than one project has the repository ${repository}: ${matches.map((folder) => path.basename(folder)).join(', ')}` };

  return { projectFolder: matches[0] };
}
