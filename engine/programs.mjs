import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const STOP_TIMEOUT_MS = 10_000;
const POLL_MS = 200;
const LISTENING = ['-nP', '-iTCP', '-sTCP:LISTEN'];

const linesOf = (command, args) => spawnSync(command, args, { encoding: 'utf-8' }).stdout.split('\n').filter(Boolean);

export function listeningPrograms() {
  const programs = [];
  let pid;
  for (const line of linesOf('lsof', [...LISTENING, '-Fpn'])) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    if (line.startsWith('n')) programs.push({ pid, port: Number(line.slice(line.lastIndexOf(':') + 1)) });
  }

  return programs;
}

function runsInside(pid, folder) {
  const [cwd] = linesOf('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']).filter((line) => line.startsWith('n'));

  return cwd !== undefined && `${cwd.slice(1)}${path.sep}`.startsWith(`${folder}${path.sep}`);
}

const processGroups = () => linesOf('ps', ['-ax', '-o', 'pid=,pgid=']).map((line) => line.trim().split(/\s+/).map(Number));

function groupMembers(pid) {
  const groups = processGroups();
  const group = groups.find(([member]) => member === pid)?.[1];

  return groups.filter(([, memberGroup]) => memberGroup === group).map(([member]) => member);
}

function stopWithGroup(pid, folder) {
  const members = groupMembers(pid);
  const isOwnGroup = !members.includes(process.pid) && members.every((member) => runsInside(member, folder));
  for (const member of isOwnGroup ? members : [pid]) {
    try {
      process.kill(member, 'SIGTERM');
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
  }
}

export async function stopProgramsOf({ folder, ports }) {
  const isOwnPort = ({ port }) => ports.includes(port);
  const found = listeningPrograms().filter(isOwnPort);
  const own = found.filter(({ pid }) => runsInside(pid, folder));
  for (const pid of new Set(own.map((program) => program.pid))) stopWithGroup(pid, folder);

  const ownPids = new Set(own.map(({ pid }) => pid));
  const stillRunning = () => listeningPrograms().filter((program) => isOwnPort(program) && ownPids.has(program.pid));
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (stillRunning().length > 0 && Date.now() < deadline) await sleep(POLL_MS);

  return { stopped: own, leftAlone: found.filter((program) => !own.includes(program)), stillRunning: stillRunning() };
}
