import { commitMessageProblems, fixedUpSubject, GIT_RULES, isFixupSubject } from './commit-message.mjs';
import { gitInvocation, isLongOption, parseCommit, sleepSeconds, splitCommands, tokenize } from './shell-parse.mjs';

const AI_TRAILER_PATTERN = /co-authored-by:[^\n]*\b(claude|anthropic|openai|copilot|gpt|gemini)\b/i;
const SHORT_FORCE_FLAGS = /^-[A-Za-z]*f[A-Za-z]*$/;
const CHECKS_PASSED = 0;
const CHECKS_FAILED = 1;
const CHECKS_NOT_VERIFIED = 2;
const FOLDER_LEVEL_WILDCARD = '*';
const REGEX_SPECIAL_CHARACTERS = /[.+?^${}()|[\]\\]/g;
const REBASE_CONTROL_OPTIONS = ['--continue', '--skip', '--abort', '--quit', '--edit-todo'];
const REBASE_OPTIONS_WITH_VALUE = new Set(['--onto', '-s', '--strategy', '-X', '--strategy-option', '-x', '--exec']);
const REBASE_ROOT_OPTION = '--root';
const REBASED_BRANCH_POSITION = 1;
const REBASED_BRANCH_POSITION_WITH_ROOT = 0;
const PUSH_OPTIONS_WITH_VALUE = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
const PUSH_OPTION_REVISIONS = { '--all': '--branches', '--branches': '--branches', '--mirror': '--branches', '--tags': '--tags' };
const MAX_SLEEP_SECONDS = 180;
const CURRENT_BRANCH_REVISION = 'HEAD';
const REFSPEC_FORCE_PREFIX = '+';
const REFSPEC_SEPARATOR = ':';

const allow = () => ({ decision: 'allow' });
const deny = (reason) => ({ decision: 'deny', reason });
const isInside = (file, folder) => file.startsWith(folder);

function pathPattern(entry) {
  const escaped = entry.replace(REGEX_SPECIAL_CHARACTERS, '\\$&').replaceAll(FOLDER_LEVEL_WILDCARD, '[^/]+');
  const matchesWholePath = !entry.endsWith('/');

  return new RegExp(`^${escaped}${matchesWholePath ? '$' : ''}`);
}

const isCoveredBy = (file, entry) => (entry.includes(FOLDER_LEVEL_WILDCARD) ? pathPattern(entry).test(file) : isInside(file, entry));

function isForcePush(args) {
  return args.some(
    (arg) =>
      arg === '--force' ||
      arg.startsWith('--force-with-lease') ||
      arg.startsWith('--force-if-includes') ||
      SHORT_FORCE_FLAGS.test(arg) ||
      (arg.startsWith('+') && arg.length > 1),
  );
}

function isRebase({ subcommand, args, configValues }) {
  const pullRebases =
    args.includes('-r') ||
    args.some((arg) => isLongOption(arg, '--rebase')) ||
    configValues.some((value) => /^(pull\.rebase|branch\.[^=]+\.rebase)/.test(value));

  return subcommand === 'rebase' || (subcommand === 'pull' && pullRebases);
}

const isSoftReset = ({ subcommand, args }) => subcommand === 'reset' && args.some((arg) => isLongOption(arg, '--soft'));

const isHistoryRewrite = (invocation) => isRebase(invocation) || isSoftReset(invocation);

const controlsPausedRebase = ({ subcommand, args }) =>
  subcommand === 'rebase' && args.some((arg) => REBASE_CONTROL_OPTIONS.some((option) => isLongOption(arg, option)));

function rebasePositionalArgs(args) {
  const positionals = [];
  for (let index = 0; index < args.length; index += 1) {
    if (REBASE_OPTIONS_WITH_VALUE.has(args[index])) index += 1;
    else if (!args[index].startsWith('-')) positionals.push(args[index]);
  }

  return positionals;
}

function rewrittenBranch({ subcommand, args }, git) {
  if (subcommand !== 'rebase') return git.currentBranch();

  const position = args.includes(REBASE_ROOT_OPTION) ? REBASED_BRANCH_POSITION_WITH_ROOT : REBASED_BRANCH_POSITION;

  return rebasePositionalArgs(args)[position] ?? git.currentBranch();
}

function historyRewriteProblem(branch, git) {
  const backupPattern = new RegExp(`^backup-${branch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-\\d{10}$`);
  if (git.branches().some((name) => backupPattern.test(name))) return null;

  return `Rebase or squash (reset --soft) blocked: make a backup branch first: git branch backup-${branch}-<YYMMDDHHmm>`;
}

function fixupTarget(commit, git) {
  if (commit.fixupTarget !== null) {
    const hash = git.resolveCommit(commit.fixupTarget);

    return { label: `\`${commit.fixupTarget}\``, hashes: hash ? [hash] : [] };
  }

  const subject = fixedUpSubject(commit.messages);

  return subject === null ? null : { label: `"${subject}"`, hashes: git.commitsWithSubject(subject) };
}

function fixupProblems(commit, git) {
  const target = fixupTarget(commit, git);
  if (target === null) return [];
  if (target.hashes.length === 0) return [`the fixup target ${target.label} is not a commit of this branch`];
  if (target.hashes.some((hash) => git.isOnRemote(hash)))
    return [`the fixup target ${target.label} is already pushed: squashing it needs a force push, which is never allowed (${GIT_RULES})`];

  return [];
}

function commitMessageAndOptionProblems(commit, git) {
  const problems = [];
  if (commit.messages.some((message) => AI_TRAILER_PATTERN.test(message))) problems.push('the message contains an AI co-author trailer');
  if (commit.fixupTarget === null) problems.push(...commitMessageProblems(commit.messages));
  problems.push(...fixupProblems(commit, git));
  if (commit.readsMessageFile) problems.push('a message from a file (`-F`) is not allowed, because its format is not checked; use `-m`');
  if (commit.unsafeSelection)
    problems.push('`-i`, `--include`, `-p`, `--interactive` and `--pathspec-from-file` are not allowed; list the files after `--`');
  if (commit.usesAll) problems.push('`-a` / `--all` is not allowed; commit only the task files: `git commit -m "<type>: <what>" -- <files>`');

  return [...problems, ...commit.unknownOptions.map((option) => `unknown commit option \`${option}\`: not allowed until the guard knows it`)];
}

function commitGateProblem(files, runCommitChecks) {
  const checks = runCommitChecks(files);
  const isAccepted = checks === null || checks.status === CHECKS_PASSED || checks.status === CHECKS_NOT_VERIFIED;
  if (isAccepted) return null;

  return checks.status === CHECKS_FAILED ? `the checks fail:\n${checks.output}` : `the checks could not run:\n${checks.output}`;
}

function commitProblems(args, env) {
  const commit = parseCommit(args);
  const problems = commitMessageAndOptionProblems(commit, env.git);
  const hasNoFiles = commit.paths.length === 0;
  const isMessageOnlyAmend = commit.amends && hasNoFiles && !env.git.hasStagedChanges();
  if (hasNoFiles && !isMessageOnlyAmend) {
    problems.push(
      commit.amends
        ? 'an amend without files may change only the message; unstage the files or list them after `--`'
        : 'list the task files: `git commit -m "<type>: <what>" -- <files>`',
    );
  }
  const gateProblem = problems.length === 0 && !hasNoFiles ? commitGateProblem(commit.paths, env.runCommitChecks) : null;

  return gateProblem ? [...problems, gateProblem] : problems;
}

function pushPositionalArgs(args) {
  const positionals = [];
  for (let index = 0; index < args.length; index += 1) {
    if (PUSH_OPTIONS_WITH_VALUE.has(args[index])) index += 1;
    else if (!args[index].startsWith('-')) positionals.push(args[index]);
  }

  return positionals;
}

const refspecSource = (refspec) => refspec.replace(REFSPEC_FORCE_PREFIX, '').split(REFSPEC_SEPARATOR)[0];

function pushedRevisions(args, refspecs) {
  const optionRevisions = args.map((arg) => PUSH_OPTION_REVISIONS[arg]).filter(Boolean);
  const sources = refspecs.map(refspecSource).filter((source) => source !== '' && !source.startsWith('-'));
  const revisions = [...optionRevisions, ...sources];

  return revisions.length > 0 ? revisions : [CURRENT_BRANCH_REVISION];
}

function pushProblem(args, git) {
  const [remote = null, ...refspecs] = pushPositionalArgs(args);
  const hasFixup = git.unpushedSubjects(pushedRevisions(args, refspecs), remote).some(isFixupSubject);
  if (!hasFixup) return null;

  return `Push blocked: a commit to push has a "fixup!" subject, so it would reach the remote. Squash first: git branch backup-${git.currentBranch()}-<YYMMDDHHmm>, then git rebase --autosquash <base> (${GIT_RULES})`;
}

function checkGit(invocation, env) {
  const { subcommand, args } = invocation;
  const skipsVerify = args.some((arg) => isLongOption(arg, '--no-verify')) || (subcommand === 'commit' && parseCommit(args).skipsVerify);
  if (skipsVerify) return deny('Skipping the git hooks (--no-verify, -n) is not allowed.');
  if (subcommand === 'push' && isForcePush(args))
    return deny('Force push is not allowed. Push without --force, -f, --force-with-lease or a +refspec.');
  const unsquashedFixup = subcommand === 'push' ? pushProblem(args, env.git) : null;
  if (unsquashedFixup) return deny(unsquashedFixup);
  if (controlsPausedRebase(invocation)) return allow();
  if (isHistoryRewrite(invocation)) {
    const problem = historyRewriteProblem(rewrittenBranch(invocation, env.git), env.git);

    return problem ? deny(problem) : allow();
  }
  if (subcommand !== 'commit') return allow();

  const problems = commitProblems(args, env);

  return problems.length > 0 ? deny(`Commit blocked:\n- ${problems.join('\n- ')}`) : allow();
}

function checkShell(command, env) {
  const commands = splitCommands(tokenize(command));
  if (commands.some((tokens) => sleepSeconds(tokens) > MAX_SLEEP_SECONDS))
    return deny('Sleep over 3 minutes blocked. Run the command normally and wait for its result.');
  for (const invocation of commands.map(gitInvocation).filter(Boolean)) {
    const result = checkGit(invocation, env);
    if (result.decision === 'deny') return result;
  }

  return allow();
}

function agentEditProblem(file, agent, agents) {
  const rules = agents[agent];
  if (!rules) return null;

  const isBlocked = rules.blocked === null || rules.blocked.some((entry) => isCoveredBy(file, entry));
  const isAllowed = rules.allowed === null || rules.allowed.some((entry) => isCoveredBy(file, entry));
  if (!isBlocked && isAllowed) return null;

  const allowedText = rules.allowed === null ? 'any folder' : rules.allowed.join(', ') || 'nothing';

  return `${agent} may not edit ${file}. It edits only: ${allowedText}${rules.blocked?.length ? `, never ${rules.blocked.join(', ')}` : ''}.`;
}

function checkEdit(files, agent, env) {
  for (const file of files) {
    const problem = agentEditProblem(file, agent, env.config.agents);
    if (problem) return deny(problem);
  }

  return allow();
}

export function checkToolCall(call, env) {
  return call.kind === 'shell' ? checkShell(call.command, env) : checkEdit(call.files, call.agent, env);
}
