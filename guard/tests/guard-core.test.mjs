import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkToolCall } from '../guard-core.mjs';

const TASKS = 'ai_tools/tasks/';
const TASK = `${TASKS}x/`;
const CHECKS_PASSED = { status: 0, output: 'PASS  Biome' };

function environment(overrides = {}) {
  const { git = {}, ...rest } = overrides;

  return {
    config: {
      agents: {
        'dumbledore': { allowed: [TASKS], blocked: [] },
        'protocol-droid': { allowed: [`${TASKS}*/brief.md`], blocked: [] },
        'hologram-planner': { allowed: [`${TASKS}*/general.md`, `${TASKS}*/progress.md`], blocked: [] },
        auditor: { allowed: [], blocked: null },
        reviewer: { allowed: [], blocked: null },
        qa: { allowed: [`${TASKS}*/e2e/`], blocked: [] },
        'student-frontend': { allowed: null, blocked: [TASKS] },
      },
    },
    git: {
      currentBranch: () => 'feature-x',
      branches: () => ['feature-x', 'main'],
      hasStagedChanges: () => true,
      resolveCommit: (ref) => (ref === 'missing' ? null : `hash-of-${ref}`),
      commitsWithSubject: (subject) => (subject === 'feat: missing' ? [] : [`hash-of-${subject}`]),
      isOnRemote: () => false,
      unpushedSubjects: () => [],
      ...git,
    },
    runCommitChecks: () => CHECKS_PASSED,
    ...rest,
  };
}

const shell = (command, agent = null, env = environment()) => checkToolCall({ kind: 'shell', command, agent }, env);
const edit = (file, agent = null, env = environment()) => checkToolCall({ kind: 'edit', files: [file], agent }, env);
const decisionOf = (result) => result.decision;

test('allows a plain push', () => {
  assert.equal(decisionOf(shell('git push origin feature-x')), 'allow');
});

test('denies every form of force push, because force pushes are never allowed', () => {
  const commands = [
    'git push --force',
    'git push -f',
    'git push -uf origin x',
    'git push --force-with-lease',
    'git push origin +main',
    'git -C repo push --force',
    'cd repo && git push -f',
  ];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command))),
    commands.map(() => 'deny'),
  );
});

test('denies skipping the git hooks, because hooks are never bypassed', () => {
  const commands = ['git commit -m "fix: x" -m "The body says why." --no-verify -- a.ts', 'git commit -nm "fix: x" -m "The body says why." -- a.ts', 'git push --no-verify'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command))),
    commands.map(() => 'deny'),
  );
});

test('allows text that names a command in backticks or a substitution, because it is often only a document', () => {
  const commands = ['echo "run `git status` first"', 'echo "$(git rev-parse HEAD)"'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command))),
    commands.map(() => 'allow'),
  );
});

test('denies a commit message read from a file, because the guard cannot check its format', () => {
  const commands = ['git commit -F message.txt -- a.ts', 'git commit -Fmessage.txt -- a.ts', 'git commit --file message.txt -- a.ts', 'git commit --file=message.txt -- a.ts'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command))),
    commands.map(() => 'deny'),
  );
});

test('names no rule number in a reason, because the numbers change when the rules do', () => {
  const env = environment({ git: { isOnRemote: () => true, unpushedSubjects: () => ['fixup! feat: a'] } });
  const commands = ['git commit -m "Fixed the list." -- a.ts', 'git commit --fixup=abc123 -- a.ts', 'git push'];

  const reasons = commands.map((command) => shell(command, null, env).reason);

  assert.deepEqual(
    reasons.map((reason) => [/engineering\.md, Git\b/.test(reason), /Git \d/.test(reason)]),
    commands.map(() => [true, false]),
  );
});

test('denies a rebase without a backup branch, because the engineering rules require one first', () => {
  const result = shell('git rebase main');

  assert.deepEqual([result.decision, result.reason.includes('git branch backup-feature-x-')], ['deny', true]);
});

test('allows a rebase once a backup branch of the current branch exists', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'backup-feature-x-2610131200'] } });

  assert.equal(decisionOf(shell('git rebase main', null, env)), 'allow');
});

test('treats a pull with rebase like a rebase', () => {
  assert.equal(decisionOf(shell('git pull --rebase origin main')), 'deny');
});

test('allows the control commands of a paused rebase without a backup, because the rebase passed the check when it started and HEAD is detached', () => {
  const env = environment({ git: { currentBranch: () => '' } });
  const commands = ['git rebase --continue', 'git rebase --skip', 'git rebase --abort', 'git rebase --quit', 'git rebase --edit-todo', 'git -c core.editor=true rebase --continue'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command, null, env))),
    commands.map(() => 'allow'),
  );
});

test('denies a rebase of a named branch without its backup, because the named branch is the one rewritten, not the current one', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'backup-feature-x-2610131200', 'feature-y'] } });

  const result = shell('git rebase --onto main old-base feature-y', null, env);

  assert.deepEqual([result.decision, result.reason.includes('git branch backup-feature-y-')], ['deny', true]);
});

test('allows a rebase of a named branch once its backup exists, skipping the values of options such as --onto and -X', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'feature-y', 'backup-feature-y-2610131200'] } });
  const commands = ['git rebase --onto main old-base feature-y', 'git rebase -X theirs main feature-y', 'git rebase --strategy=ort main feature-y', 'git rebase --root feature-y'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command, null, env))),
    commands.map(() => 'allow'),
  );
});

test('checks the current branch for a pull with rebase, because its arguments name the remote branch, not the rewritten one', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'backup-feature-x-2610131200'] } });

  assert.equal(decisionOf(shell('git pull --rebase origin main', null, env)), 'allow');
});

test('denies a soft reset without a backup branch, because squashing commits rewrites history like a rebase', () => {
  const result = shell('git reset --soft HEAD~3');

  assert.deepEqual([result.decision, result.reason.includes('git branch backup-feature-x-')], ['deny', true]);
});

test('allows a soft reset once a backup branch of the current branch exists', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'backup-feature-x-2610131200'] } });

  assert.equal(decisionOf(shell('git reset --soft HEAD~3', null, env)), 'allow');
});

test('allows a reset without --soft as before, because it only unstages files', () => {
  assert.equal(decisionOf(shell('git reset -- a.ts')), 'allow');
});

test('allows a commit that names its files and passes the checks', () => {
  assert.equal(decisionOf(shell('git commit -m "fix: x" -m "The body says why." -- a.ts')), 'allow');
});

test('denies a commit of all changes, because only the files of the task are committed', () => {
  assert.equal(decisionOf(shell('git commit -am "fix: x" -m "The body says why."')), 'deny');
});

test('denies a commit that does not name its files', () => {
  assert.equal(decisionOf(shell('git commit -m "fix: x" -m "The body says why."')), 'deny');
});

test('denies a commit with an AI co-author trailer', () => {
  assert.equal(decisionOf(shell('git commit -m "fix: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>" -- a.ts')), 'deny');
});

test('denies interactive file selection, because the files must be listed after --', () => {
  assert.equal(decisionOf(shell('git commit -p -m "fix: x" -m "The body says why." -- a.ts')), 'deny');
});

test('denies a commit option the guard does not know', () => {
  assert.equal(decisionOf(shell('git commit --gpg-sign -m "fix: x" -m "The body says why." -- a.ts')), 'deny');
});

test('allows an amend that changes only the message', () => {
  const env = environment({ git: { hasStagedChanges: () => false } });

  assert.equal(decisionOf(shell('git commit --amend -m "fix: better" -m "The body says why."', null, env)), 'allow');
});

test('denies an amend without files while changes are staged, because it would commit unnamed files', () => {
  assert.equal(decisionOf(shell('git commit --amend --no-edit')), 'deny');
});

test('denies a commit whose checks fail and shows the check report', () => {
  const env = environment({ runCommitChecks: () => ({ status: 1, output: 'FAIL  typecheck web' }) });

  const result = shell('git commit -m "fix: x" -m "The body says why." -- a.ts', null, env);

  assert.deepEqual([result.decision, result.reason.includes('FAIL  typecheck web')], ['deny', true]);
});

test('allows a commit whose checks verified nothing, because no checked file is in it', () => {
  const env = environment({ runCommitChecks: () => ({ status: 2, output: 'SKIP  Biome' }) });

  assert.equal(decisionOf(shell('git commit -m "docs: x" -m "The body says why." -- README.md', null, env)), 'allow');
});

test('allows a commit in a project without a check runner', () => {
  const env = environment({ runCommitChecks: () => null });

  assert.equal(decisionOf(shell('git commit -m "fix: x" -m "The body says why." -- a.ts', null, env)), 'allow');
});

test('denies a planner edit outside its folders', () => {
  assert.equal(decisionOf(edit('apps/web/src/App.tsx', 'dumbledore')), 'deny');
});

test('allows a planner edit in the task folder', () => {
  assert.equal(decisionOf(edit(`${TASK}general.md`, 'dumbledore')), 'allow');
});

test('allows an agent to edit a file its pattern names in any task folder', () => {
  assert.equal(decisionOf(edit(`${TASK}brief.md`, 'protocol-droid')), 'allow');
});

test('denies an agent an edit of another file in the same task folder, because a file pattern allows only that file', () => {
  assert.equal(decisionOf(edit(`${TASK}general.md`, 'protocol-droid')), 'deny');
});

test('denies a planner an edit of the brief, because the brief belongs to the brief writer', () => {
  assert.equal(decisionOf(edit(`${TASK}brief.md`, 'hologram-planner')), 'deny');
});

test('denies a pattern match one folder deeper, because a star stands for one folder level', () => {
  assert.equal(decisionOf(edit(`${TASK}nested/brief.md`, 'protocol-droid')), 'deny');
});

test('denies an executor edit in the briefs and plans, because the orchestrator records progress', () => {
  assert.equal(decisionOf(edit(`${TASK}progress.md`, 'student-frontend')), 'deny');
});

test('denies every edit of the read-only auditor', () => {
  assert.equal(decisionOf(edit('apps/web/src/App.tsx', 'auditor')), 'deny');
});

test('allows the main session to edit any file', () => {
  assert.equal(decisionOf(edit(`${TASK}progress.md`)), 'allow');
});

test('denies a commit whose message breaks the commit format, and names the rule', () => {
  const result = shell('git commit -m "Fixed the list." -- a.ts');

  assert.match(result.reason, /engineering\.md, Git\b/);
});

const pushedCommit = { isOnRemote: () => true };

test('allows a fixup commit without a body, named by --fixup=<commit>', () => {
  assert.equal(decisionOf(shell('git commit --fixup=abc123 -- a.ts')), 'allow');
});

test('allows a fixup commit named by --fixup <commit>', () => {
  assert.equal(decisionOf(shell('git commit --fixup abc123 -- a.ts')), 'allow');
});

test('allows a commit whose subject is fixup! and the subject of an existing commit, without a body', () => {
  assert.equal(decisionOf(shell('git commit -m "fixup! feat: a" -- a.ts')), 'allow');
});

test('denies a fixup of a commit that does not exist', () => {
  assert.equal(decisionOf(shell('git commit --fixup=missing -- a.ts')), 'deny');
});

test('denies a fixup! subject that matches no existing commit', () => {
  assert.equal(decisionOf(shell('git commit -m "fixup! feat: missing" -- a.ts')), 'deny');
});

test('denies a fixup of a pushed commit, because squashing it would need a force push', () => {
  const result = shell('git commit --fixup=abc123 -- a.ts', null, environment({ git: pushedCommit }));

  assert.deepEqual([result.decision, /engineering\.md, Git\b/.test(result.reason)], ['deny', true]);
});

test('denies a fixup! subject that matches a pushed commit', () => {
  assert.equal(decisionOf(shell('git commit -m "fixup! feat: a" -- a.ts', null, environment({ git: pushedCommit }))), 'deny');
});

test('denies a fixup without files, because the commit rules stay', () => {
  assert.equal(decisionOf(shell('git commit --fixup=abc123')), 'deny');
});

test('denies a fixup with an AI co-author trailer, because the commit rules stay', () => {
  assert.equal(decisionOf(shell('git commit --fixup=abc123 -m "Co-Authored-By: Claude <noreply@anthropic.com>" -- a.ts')), 'deny');
});

test('denies a push while a commit to push has a fixup! subject', () => {
  const env = environment({ git: { unpushedSubjects: () => ['feat: b', 'fixup! feat: a'] } });
  const result = shell('git push origin feature-x', null, env);

  assert.deepEqual([result.decision, result.reason.includes('git rebase --autosquash')], ['deny', true]);
});

test('allows a push when no commit to push has a fixup! subject', () => {
  const env = environment({ git: { unpushedSubjects: () => ['feat: b'] } });

  assert.equal(decisionOf(shell('git push', null, env)), 'allow');
});

test('looks for fixup! commits in the sources of the pushed refspecs, or in the current branch when none is named', () => {
  const asked = [];
  const env = environment({
    git: {
      unpushedSubjects: (revisions, remote) => {
        asked.push([revisions, remote]);

        return [];
      },
    },
  });
  const commands = ['git push', 'git push origin feature-y:main', 'git push -u origin feature-x feature-y', 'git push --all origin', 'git push -o ci.skip origin HEAD~1:main'];

  commands.forEach((command) => shell(command, null, env));

  assert.deepEqual(asked, [
    [['HEAD'], null],
    [['feature-y'], 'origin'],
    [['feature-x', 'feature-y'], 'origin'],
    [['--branches'], 'origin'],
    [['HEAD~1'], 'origin'],
  ]);
});

test('denies a push of a fixup! commit also in a command chain', () => {
  const env = environment({ git: { unpushedSubjects: () => ['fixup! feat: a'] } });

  assert.equal(decisionOf(shell('git status && git push', null, env)), 'deny');
});

test('allows an autosquash rebase once a backup branch of the current branch exists', () => {
  const env = environment({ git: { branches: () => ['feature-x', 'backup-feature-x-2610131200'] } });

  assert.equal(decisionOf(shell('git rebase --autosquash main', null, env)), 'allow');
});

test('denies an autosquash rebase without a backup branch', () => {
  assert.equal(decisionOf(shell('git rebase --autosquash main')), 'deny');
});

test('denies a force push whose flag follows a redirect, because the redirect does not end the command', () => {
  const result = shell('git push origin feature-x 2>&1 --force');

  assert.equal(result.decision, 'deny');
});

test('denies a sleep of more than 3 minutes, also inside a longer command', () => {
  const commands = [
    'sleep 181',
    'sleep 5m',
    'sleep 0.1h',
    'sleep 2m 90s',
    '/bin/sleep 300',
    'npm test > out.log & sleep 420 && tail out.log',
    'until grep -q done out.log; do sleep 200; done',
    '(sleep 300; cat out.log) &',
    '(sleep 300)',
  ];

  assert.deepEqual(
    commands.map((command) => shell(command)),
    commands.map(() => ({ decision: 'deny', reason: 'Sleep over 3 minutes blocked. Run the command normally and wait for its result.' })),
  );
});

test('allows a sleep of up to 3 minutes, because short waits are useful', () => {
  const commands = ['sleep 180', 'sleep 3m', 'sleep 0.5', 'sleep 30 && curl localhost'];

  assert.deepEqual(
    commands.map((command) => decisionOf(shell(command))),
    commands.map(() => 'allow'),
  );
});

test('allows quoted text that names a long sleep, because it is not a command', () => {
  assert.equal(decisionOf(shell('git log --grep "sleep 500"')), 'allow');
});
