import { LATER_MISSION, sum } from './records.mjs';

const SECONDS_PER_MINUTE = 60;
const SHARED_TIME = 'in eslint';
const FIRST_MISSION = 1;

export const PACKAGE_COLUMNS = ['Package', 'Runs', 'Time', 'Found', 'Fixed', 'Left as it is', 'No result'];

const isOf = (name) => ({ packages }) => packages.includes(name);

function countByProblem(name, { branch, found }) {
  const counts = new Map();
  for (const { file, what } of found.filter((problem) => problem.package === name)) {
    const key = JSON.stringify([branch, file, what]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return counts;
}

function coversCommits(commits = [], [start, ...changes] = []) {
  const startIndex = commits.indexOf(start);

  return startIndex !== -1 && commits.length - 1 - startIndex >= changes.length;
}

function isCheckedBy({ branch, files, isWholeBranch, commits }) {
  const checkedFiles = new Set(files);

  return ([key, problem]) => {
    const [problemBranch, file] = JSON.parse(key);
    if (problemBranch !== branch) return false;

    return isWholeBranch || (checkedFiles.has(file) && coversCommits(commits, problem.commits));
  };
}

function followProblems(name, runs) {
  const open = new Map();
  let found = 0;
  let fixed = 0;
  for (const run of runs) {
    const now = countByProblem(name, run);
    const checkedAgain = new Set([...open].filter(isCheckedBy(run)).map(([key]) => key));
    for (const key of new Set([...checkedAgain, ...now.keys()])) {
      const before = open.get(key)?.count ?? 0;
      const count = now.get(key) ?? 0;
      if (count > before) {
        found += count - before;
        open.set(key, { count, commits: run.commits });
      } else if (checkedAgain.has(key)) {
        fixed += before - count;
        open.set(key, { ...open.get(key), count });
      }
    }
  }

  return { found, fixed, left: found - fixed };
}

export function packageRows(packageRuns) {
  const runs = packageRuns.toSorted((left, right) => left.at.localeCompare(right.at));
  const names = [...new Set(runs.flatMap(({ packages }) => packages))];

  return names.map((name) => {
    const ownRuns = runs.filter(isOf(name));
    const timedRuns = ownRuns.filter(({ packages }) => packages[0] === name);
    const runsWithResult = ownRuns.filter(({ found }) => found !== null);

    return {
      package: name,
      runs: ownRuns.length,
      seconds: timedRuns.length > 0 ? sum(timedRuns.map(({ seconds }) => seconds)) : null,
      ...followProblems(name, runsWithResult),
      noResult: ownRuns.length - runsWithResult.length,
    };
  });
}

function timeText(seconds) {
  if (seconds === null) return SHARED_TIME;

  return seconds < SECONDS_PER_MINUTE ? `${Math.round(seconds)} s` : `${Math.round(seconds / SECONDS_PER_MINUTE)} min`;
}

export function totalPackageRows(packageRunsOfWorks) {
  const rowsByPackage = Map.groupBy(packageRunsOfWorks.flatMap(packageRows), (row) => row.package);

  return [...rowsByPackage].map(([name, rows]) => {
    const total = (column) => sum(rows.map((row) => row[column]));
    const isShared = rows.every(({ seconds }) => seconds === null);

    return { package: name, runs: total('runs'), seconds: isShared ? null : total('seconds'), found: total('found'), fixed: total('fixed'), left: total('left'), noResult: total('noResult') };
  });
}

const missionNumber = ({ branch }) => Number(branch.match(LATER_MISSION)?.[1] ?? FIRST_MISSION);

export const packageRunsByMission = (packageRuns) =>
  [...Map.groupBy(packageRuns, missionNumber)].toSorted(([left], [right]) => left - right).map(([number, runs]) => ({ mission: `M${number}`, runs }));

export const packageCells = (rows) =>
  rows.map((row) => [row.package, row.runs, timeText(row.seconds), row.found, row.fixed, row.left, row.noResult]);
