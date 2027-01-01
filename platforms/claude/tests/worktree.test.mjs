import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const SCRIPT = fileURLToPath(new URL('../worktree.mjs', import.meta.url));
const SKELETON = fileURLToPath(new URL('../../../skeleton/project', import.meta.url));
const REPOSITORY = 'git@example.com:team/app.git';
const SERVER = "const server = require('node:http').createServer().listen(0, '127.0.0.1', () => console.log(server.address().port))";
const WORKTREE_FILE = `## Files
| File | Role |
|---|---|
| \`.env.local\` | copied |
| \`.env.ports\` | settings |

## Ports
| Variable |
|---|
| \`APP_PORT\` |
| \`STORYBOOK_PORT\` |

## Addresses
| Variable | Port |
|---|---|
| \`BASE_URL\` | \`APP_PORT\` |

## MCP servers
| Name | Port | Path |
|---|---|---|
| \`storybook\` | \`STORYBOOK_PORT\` | \`/mcp\` |

## Install
| Command |
|---|
| \`touch installed.txt\` |
`;

let root;
let checkout;
let servers;

const git = (folder, ...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: folder, encoding: 'utf-8' });
const run = (...args) => spawnSync(process.execPath, [SCRIPT, '--projects', path.join(root, 'projects'), ...args], { cwd: checkout, encoding: 'utf-8', env: { ...process.env, HOME: root } });
const worktree = (name) => path.join(root, `checkout-${name}`);
const settingsOf = (folder) => parseEnv(readFileSync(path.join(folder, '.env.ports'), 'utf-8'));

function write(folder, file, text) {
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  writeFileSync(path.join(folder, file), text);
}

function makeCheckout(folder) {
  mkdirSync(folder);
  git(folder, 'init', '-b', 'release');
  git(folder, 'remote', 'add', 'origin', REPOSITORY);
  write(folder, '.gitignore', '.env.*\ninstalled.txt\n');
  git(folder, 'add', '.');
  git(folder, 'commit', '-m', 'first');
}

async function startServerOnFreePort(folder) {
  const server = spawn(process.execPath, ['-e', SERVER], { cwd: folder, detached: true });
  servers.push(server);
  const [port] = await once(server.stdout, 'data');

  return String(port).trim();
}

function setAppPort(folder, port) {
  const settings = readFileSync(path.join(folder, '.env.ports'), 'utf-8');
  write(folder, '.env.ports', settings.replace(/^APP_PORT=.*$/m, `APP_PORT=${port}`));
}

const answers = async (port) => {
  const socket = connect(Number(port), '127.0.0.1');
  const [event] = await Promise.race([once(socket, 'connect').then(() => ['connect']), once(socket, 'close').then(() => ['close'])]).catch(() => ['error']);
  socket.destroy();

  return event === 'connect';
};

beforeEach(() => {
  servers = [];
  root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'worktree-test-')));
  checkout = path.join(root, 'checkout');
  makeCheckout(checkout);
  write(checkout, '.env.local', 'SECRET=kept\n');
  write(checkout, '.env.ports', 'APP_PORT=8080\nSTORYBOOK_PORT=9001\nBASE_URL=https://checkout.local\n');
  cpSync(SKELETON, path.join(root, 'projects/app'), { recursive: true });
  write(root, 'projects/app/project.md', `| Repository | \`${REPOSITORY}\` |\n`);
  write(root, 'projects/app/worktree.md', WORKTREE_FILE);
});

afterEach(() => {
  for (const server of servers) server.kill('SIGKILL');
  rmSync(root, { recursive: true, force: true });
});

test('prepares a worktree on a new branch, with the env files, own ports, packages and project settings', () => {
  const { status, stdout } = run('fix-calendar');

  const folder = worktree('fix-calendar');
  const settings = settingsOf(folder);
  assert.equal(status, 0);
  assert.equal(git(folder, 'branch', '--show-current').stdout.trim(), 'fix-calendar');
  assert.equal(readFileSync(path.join(folder, '.env.local'), 'utf-8'), 'SECRET=kept\n');
  assert.equal(settings.BASE_URL, `http://localhost:${settings.APP_PORT}`);
  assert.equal(existsSync(path.join(folder, 'installed.txt')), true);
  assert.equal(existsSync(path.join(folder, 'ai_tools/project.md')), true);
  assert.equal(git(folder, 'status', '--porcelain').stdout, '');
  assert.match(stdout, /claude --mcp-config \.local-tools-runtime\/mcp\.json/);
});

test('points the MCP server of the worktree at its own port', () => {
  run('fix-calendar');

  const { mcpServers } = JSON.parse(readFileSync(path.join(worktree('fix-calendar'), '.local-tools-runtime/mcp.json'), 'utf-8'));
  assert.equal(mcpServers.storybook.url, `http://localhost:${settingsOf(worktree('fix-calendar')).STORYBOOK_PORT}/mcp`);
});

test('leaves the settings of the first checkout as they were', () => {
  run('fix-calendar');

  assert.deepEqual({ ...settingsOf(checkout) }, { APP_PORT: '8080', STORYBOOK_PORT: '9001', BASE_URL: 'https://checkout.local' });
});

test('never gives a port that another copy of the repository has in its settings, also when nothing runs there', () => {
  makeCheckout(path.join(root, 'checkout2'));
  write(path.join(root, 'checkout2'), '.env.ports', 'APP_PORT=21000\nSTORYBOOK_PORT=21001\n');

  run('first');
  run('second');

  const given = ['first', 'second'].flatMap((name) => [settingsOf(worktree(name)).APP_PORT, settingsOf(worktree(name)).STORYBOOK_PORT]);
  assert.equal(new Set([...given, '21000', '21001']).size, 6);
});

test('stops the program of the worktree, and leaves a program of another checkout on its own port alone', async () => {
  run('fix-calendar');
  const ownPort = await startServerOnFreePort(worktree('fix-calendar'));
  setAppPort(worktree('fix-calendar'), ownPort);
  const otherPort = await startServerOnFreePort(checkout);

  const { status } = run('--stop', 'fix-calendar');

  assert.equal(status, 0);
  assert.equal(await answers(ownPort), false);
  assert.equal(await answers(otherPort), true);
});

test('leaves a program alone that uses a port of the worktree but runs from another folder', async () => {
  run('fix-calendar');
  const port = await startServerOnFreePort(checkout);
  setAppPort(worktree('fix-calendar'), port);

  const { stdout } = run('--stop', 'fix-calendar');

  assert.equal(await answers(port), true);
  assert.match(stdout, /left alone/);
});

test('removes the folder and keeps the branch, so no commit is lost', () => {
  run('fix-calendar');

  const { status } = run('--remove', 'fix-calendar');

  assert.equal(status, 0);
  assert.equal(existsSync(worktree('fix-calendar')), false);
  assert.match(git(checkout, 'branch', '--list', 'fix-calendar').stdout, /fix-calendar/);
});

test('refuses to remove a worktree with uncommitted work, and stops nothing', async () => {
  run('fix-calendar');
  write(worktree('fix-calendar'), 'new.txt', 'work');
  const ownPort = await startServerOnFreePort(worktree('fix-calendar'));
  setAppPort(worktree('fix-calendar'), ownPort);

  const { status, stderr } = run('--remove', 'fix-calendar');

  assert.notEqual(status, 0);
  assert.match(stderr, /uncommitted/);
  assert.equal(existsSync(path.join(worktree('fix-calendar'), 'new.txt')), true);
  assert.equal(await answers(ownPort), true);
});

test('prints the start line again for a worktree that exists, and changes nothing in it', () => {
  run('fix-calendar');
  const before = readFileSync(path.join(worktree('fix-calendar'), '.env.ports'), 'utf-8');

  const { status, stdout } = run('fix-calendar');

  assert.equal(status, 0);
  assert.match(stdout, /claude --mcp-config/);
  assert.equal(readFileSync(path.join(worktree('fix-calendar'), '.env.ports'), 'utf-8'), before);
});

test('starts from the branch named with --from', () => {
  git(checkout, 'branch', 'other');
  write(checkout, 'later.txt', 'x');
  git(checkout, 'add', '.');
  git(checkout, 'commit', '-m', 'later');

  run('fix-calendar', '--from', 'other');

  assert.equal(existsSync(path.join(worktree('fix-calendar'), 'later.txt')), false);
});
