import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FLOW_AGENT_TABLE = fileURLToPath(new URL('./agents.md', import.meta.url));
const PROJECT_LINK = 'ai_tools';
const AGENTS_HEADING = '## Agents';
const TABLE_ROW = /^\|\s*`([^`]+)`\s*\|(.*)\|\s*$/;
const CODE_SPAN = /`([^`]+)`/g;
const ALL = 'all';
const NONE = 'none';

function sectionRows(text, heading) {
  const lines = text.split('\n');
  const start = lines.indexOf(heading);
  if (start === -1) return [];

  const rows = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    const match = line.match(TABLE_ROW);
    if (match) rows.push([match[1], ...match[2].split('|').map((cell) => cell.trim())]);
  }

  return rows;
}

function folderList(cell) {
  if (cell === ALL) return null;
  if (cell === NONE) return [];

  return [...cell.matchAll(CODE_SPAN)].map((match) => match[1]);
}

export function loadGuardConfig(agentTable = FLOW_AGENT_TABLE) {
  const guardRows = sectionRows(readFileSync(agentTable, 'utf-8'), AGENTS_HEADING);
  const agents = Object.fromEntries(
    guardRows.map(([agent, mayEdit, neverEdits]) => [agent, { allowed: folderList(mayEdit), blocked: folderList(neverEdits) }]),
  );

  return { agents };
}

function realpathOrNull(file) {
  try {
    return realpathSync(file);
  } catch {
    return null;
  }
}

export function toProjectPath(file, projectRoot) {
  if (!path.isAbsolute(file)) return path.normalize(file);

  const projectFolder = realpathOrNull(path.join(projectRoot, PROJECT_LINK));
  if (projectFolder && file.startsWith(`${projectFolder}/`)) return `${PROJECT_LINK}/${file.slice(projectFolder.length + 1)}`;

  for (const root of [projectRoot, realpathOrNull(projectRoot)].filter(Boolean)) {
    if (file.startsWith(`${root}/`)) return file.slice(root.length + 1);
  }

  return file;
}
