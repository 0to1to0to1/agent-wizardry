#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, parseEnv } from 'node:util';

import { findProject } from '../../engine/find-project.mjs';
import { git } from '../../engine/managed-files.mjs';
import { choosePorts, withEnvValues } from '../../engine/ports.mjs';
import { listeningPrograms, stopProgramsOf } from '../../engine/programs.mjs';
import { namedRows, sectionLines } from '../../engine/variable-files.mjs';
import { CLAUDE_SKILLS, installProject, LOCAL_TOOLS_RUNTIME } from './install-project.mjs';

const WORKTREE_FILE = 'worktree.md';
const SETTINGS_ROLE = 'settings';
const ENV_FILE = /^\.env/;
const TASK_NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const MCP_FILE = `${LOCAL_TOOLS_RUNTIME}mcp.json`;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_USAGE = 64;
const USAGE = `usage: worktree.mjs --projects <folder of all projects> <name> [--from <branch>]
       worktree.mjs --projects <folder of all projects> --stop <name>
       worktree.mjs --projects <folder of all projects> --remove <name>

Run it at the top of a checkout. <name> is the new branch; the folder is made next to the checkout.
--from: the branch to start from. Default: the branch of the current checkout.
--stop: stops the programs that use a port of the worktree and run from its folder. No other program.
--remove: --stop, then removes the folder. The branch stays. Refused when the worktree has uncommitted work.`;

function readWorktreeSetup(projectFolder) {
  const text = readFileSync(path.join(projectFolder, WORKTREE_FILE), 'utf-8');
  const rows = (heading) => namedRows(sectionLines(text, `## ${heading}`));
  const files = rows('Files').map(([file, role]) => ({ file, role }));

  return {
    envFiles: files.map(({ file }) => file),
    settingsFile: files.find(({ role }) => role === SETTINGS_ROLE).file,
    portNames: rows('Ports').map(([name]) => name),
    addresses: rows('Addresses').map(([name, portName]) => ({ name, portName })),
    mcpServers: rows('MCP servers').map(([name, portName, urlPath]) => ({ name, portName, urlPath })),
    installCommand: rows('Install')[0][0],
  };
}

function hasRepository(folder, repository) {
  if (!existsSync(path.join(folder, '.git'))) return false;
  const { status, stdout } = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: folder, encoding: 'utf-8' });

  return status === 0 && stdout.trim() === repository;
}

function portsInSettings(folder, portNames) {
  return readdirSync(folder)
    .filter((file) => ENV_FILE.test(file))
    .flatMap((file) => {
      const values = parseEnv(readFileSync(path.join(folder, file), 'utf-8'));

      return portNames.map((name) => Number(values[name])).filter(Boolean);
    });
}

function takenPorts({ parentFolder, repository, portNames }) {
  const copies = readdirSync(parentFolder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(parentFolder, entry.name))
    .filter((folder) => hasRepository(folder, repository));

  return new Set([...copies.flatMap((folder) => portsInSettings(folder, portNames)), ...listeningPrograms().map(({ port }) => port)]);
}

const localAddress = (port) => `http://localhost:${port}`;

function writeSettings({ folder, setup, ports }) {
  const settingsPath = path.join(folder, setup.settingsFile);
  const addresses = Object.fromEntries(setup.addresses.map(({ name, portName }) => [name, localAddress(ports[portName])]));
  writeFileSync(settingsPath, withEnvValues(readFileSync(settingsPath, 'utf-8'), { ...ports, ...addresses }));
}

function writeMcpFile({ folder, setup, ports }) {
  const mcpServers = Object.fromEntries(
    setup.mcpServers.map(({ name, portName, urlPath }) => [name, { type: 'http', url: `${localAddress(ports[portName])}${urlPath}` }]),
  );
  mkdirSync(path.join(folder, LOCAL_TOOLS_RUNTIME), { recursive: true });
  writeFileSync(path.join(folder, MCP_FILE), `${JSON.stringify({ mcpServers }, null, 2)}\n`);
}

function installPackages(folder, installCommand) {
  const [command, ...args] = installCommand.split(' ');
  const { status } = spawnSync(command, args, { cwd: folder, stdio: 'inherit' });
  if (status !== 0) throw new Error(`"${installCommand}" failed in ${folder}. Remove the worktree with --remove and try again.`);
}

function prepare({ checkoutRoot, folder, name, from, projectFolder, setup, repository }) {
  const missing = setup.envFiles.filter((file) => !existsSync(path.join(checkoutRoot, file)));
  if (missing.length > 0) throw new Error(`${checkoutRoot} has no ${missing.join(', ')}. Nothing was created.`);

  const ports = choosePorts({ names: setup.portNames, taken: takenPorts({ parentFolder: path.dirname(folder), repository, portNames: setup.portNames }) });
  git(checkoutRoot, ['worktree', 'add', '-b', name, folder, from]);
  for (const file of setup.envFiles) copyFileSync(path.join(checkoutRoot, file), path.join(folder, file));
  writeSettings({ folder, setup, ports });
  installPackages(folder, setup.installCommand);
  installProject({ checkoutRoot: folder, projectFolder, personalSkillsRoot: path.join(os.homedir(), CLAUDE_SKILLS), isCheck: false });
  writeMcpFile({ folder, setup, ports });
  console.log(Object.entries(ports).map(([portName, port]) => `${portName}=${port}`).join('\n'));
}

function printStartLine(folder) {
  console.log(`\nStart the session in a new terminal tab:\ncd ${folder} && claude --mcp-config ${MCP_FILE}`);
}

function create(context) {
  if (!existsSync(context.folder)) prepare(context);
  if (!existsSync(path.join(context.folder, MCP_FILE))) throw new Error(`${context.folder} is not complete. Remove it with --remove and create it again.`);
  printStartLine(context.folder);

  return EXIT_OK;
}

async function stop({ folder, setup }) {
  const settings = parseEnv(readFileSync(path.join(folder, setup.settingsFile), 'utf-8'));
  const ports = setup.portNames.map((name) => Number(settings[name]));
  const { stopped, leftAlone, stillRunning } = await stopProgramsOf({ folder, ports });
  for (const { pid, port } of leftAlone) console.log(`left alone: program ${pid} on port ${port} runs from another folder`);
  if (stillRunning.length > 0) {
    console.error(`still running: ${stillRunning.map(({ pid, port }) => `program ${pid} on port ${port}`).join(', ')}`);
    return EXIT_FAILED;
  }
  console.log(stopped.length > 0 ? `stopped: ${stopped.map(({ port }) => `port ${port}`).join(', ')}` : 'nothing to stop');

  return EXIT_OK;
}

async function remove(context) {
  const { checkoutRoot, folder } = context;
  if (git(folder, ['status', '--porcelain']) !== '') {
    console.error(`${folder} has uncommitted work. Commit it or delete it first. Nothing was stopped or removed.`);
    return EXIT_FAILED;
  }
  if ((await stop(context)) !== EXIT_OK) return EXIT_FAILED;
  git(checkoutRoot, ['worktree', 'remove', folder]);
  console.log(`removed: ${folder}. The branch stays.`);

  return EXIT_OK;
}

function mainCheckout(checkoutRoot) {
  const [first] = git(checkoutRoot, ['worktree', 'list', '--porcelain']).split('\n');

  return first.replace('worktree ', '');
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { projects: { type: 'string' }, from: { type: 'string', default: 'HEAD' }, stop: { type: 'boolean' }, remove: { type: 'boolean' }, help: { type: 'boolean' } },
    allowPositionals: true,
  });
  const [name] = positionals;
  const isValid = values.projects && positionals.length === 1 && TASK_NAME.test(name);
  if (values.help || !isValid) {
    console.log(USAGE);
    return values.help ? EXIT_OK : EXIT_USAGE;
  }

  const checkoutRoot = realpathSync(process.cwd());
  const repository = git(checkoutRoot, ['remote', 'get-url', 'origin']);
  const { projectFolder, problem } = findProject({ projectsRoot: values.projects, repository });
  if (problem) throw new Error(problem);

  const folder = `${mainCheckout(checkoutRoot)}-${name.replaceAll('/', '-')}`;
  const context = { checkoutRoot, folder, name, from: values.from, projectFolder, repository, setup: readWorktreeSetup(projectFolder) };
  if (!values.stop && !values.remove) return create(context);
  if (!existsSync(folder)) throw new Error(`${folder} does not exist.`);

  return values.remove ? remove(context) : stop(context);
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = EXIT_FAILED;
}
