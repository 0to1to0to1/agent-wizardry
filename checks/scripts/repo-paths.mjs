import { execFileSync } from 'node:child_process';
import path from 'node:path';

function workingFolderGitRoot() {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf-8' }).trim();
}

export const REPO_ROOT = process.env.CLAUDE_PROJECT_DIR ?? workingFolderGitRoot();
export const LOCAL_TOOLS_ROOT = path.join(REPO_ROOT, '.local-tools');
export const RUNTIME_ROOT = path.join(REPO_ROOT, '.local-tools-runtime');
