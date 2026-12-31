const COMMAND_SEPARATORS = new Set(['&&', '||', ';', '|', '&']);
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path']);
const COMMIT_OPTIONS_WITH_VALUE = new Set([
  '-m',
  '--message',
  '-c',
  '-C',
  '--reuse-message',
  '--reedit-message',
  '--author',
  '--date',
  '--fixup',
  '--squash',
  '-t',
  '--template',
  '--cleanup',
  '--trailer',
]);
const COMMIT_SHORT_FLAGS_WITH_VALUE = new Set(['m', 'F', 'c', 'C', 't']);
const FIXUP_OPTION = '--fixup';
const MESSAGE_FILE_SHORT_FLAG = 'F';
const COMMIT_FLAG_OPTIONS = ['--no-edit', '--allow-empty'];
const MIN_LONG_OPTION_PREFIX = 5;
const SHORT_FLAG_GROUP = /^-[a-zA-Z]+$/;

const SLEEP_COMMAND = /^\(*(?:\S*\/)?sleep$/;
const SLEEP_DURATION = /^(\d+(?:\.\d+)?|\.\d+)([smhd]?)\)*$/;
const SECONDS_PER_UNIT = { '': 1, s: 1, m: 60, h: 3600, d: 86400 };

const HARMLESS_REDIRECT = /\d?>(?:&\d|\s*\/dev\/null)(?=[\s|;&)]|$)/;
const HARMLESS_REDIRECT_HERE = new RegExp(HARMLESS_REDIRECT, 'y');

function harmlessRedirectLength(command, index) {
  HARMLESS_REDIRECT_HERE.lastIndex = index;

  return HARMLESS_REDIRECT_HERE.exec(command)?.[0].length ?? 0;
}

export function isLongOption(arg, fullName) {
  const name = arg.split('=')[0];

  return name.startsWith('--') && name.length >= MIN_LONG_OPTION_PREFIX && fullName.startsWith(name);
}

export function tokenize(command) {
  const tokens = [];
  let current = '';
  let quote = null;
  let hasToken = false;
  const flush = () => {
    if (hasToken) tokens.push(current);
    current = '';
    hasToken = false;
  };
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (quote) {
      const isEscape = char === '\\' && quote === '"' && index + 1 < command.length;
      if (char === quote) quote = null;
      else if (isEscape) current += command[(index += 1)];
      else current += char;
      continue;
    }
    const redirectLength = hasToken ? 0 : harmlessRedirectLength(command, index);
    if (redirectLength > 0) {
      index += redirectLength - 1;
    } else if (char === '"' || char === "'") {
      quote = char;
      hasToken = true;
    } else if (char === '\n') {
      flush();
      tokens.push(';');
    } else if (/\s/.test(char)) {
      flush();
    } else if ('&|;'.includes(char)) {
      flush();
      const isDouble = command[index + 1] === char && char !== ';';
      tokens.push(isDouble ? char + char : char);
      index += isDouble ? 1 : 0;
    } else {
      current += char;
      hasToken = true;
    }
  }
  flush();

  return tokens;
}

export function splitCommands(tokens) {
  const commands = [[]];
  for (const token of tokens) {
    if (COMMAND_SEPARATORS.has(token)) commands.push([]);
    else commands.at(-1).push(token);
  }

  return commands.filter((command) => command.length > 0);
}

export function gitInvocation(tokens) {
  const gitIndex = tokens.findIndex((token) => token === 'git' || token.endsWith('/git'));
  if (gitIndex === -1) return null;

  const configValues = [];
  let index = gitIndex + 1;
  while (index < tokens.length && tokens[index].startsWith('-')) {
    if (tokens[index] === '-c') configValues.push(tokens[index + 1] ?? '');
    index += GIT_OPTIONS_WITH_VALUE.has(tokens[index]) ? 2 : 1;
  }

  return { subcommand: tokens[index], args: tokens.slice(index + 1), configValues };
}

export function sleepSeconds(tokens) {
  const sleepIndex = tokens.findIndex((token) => SLEEP_COMMAND.test(token));
  if (sleepIndex === -1) return 0;

  const durations = tokens.slice(sleepIndex + 1).map((token) => token.match(SLEEP_DURATION)).filter(Boolean);

  return durations.reduce((total, [, amount, unit]) => total + Number(amount) * SECONDS_PER_UNIT[unit], 0);
}

function readShortFlagGroup(arg, nextArg, commit) {
  for (const [position, flag] of [...arg.slice(1)].entries()) {
    commit.usesAll ||= flag === 'a';
    commit.skipsVerify ||= flag === 'n';
    commit.unsafeSelection ||= flag === 'i' || flag === 'p';
    if (COMMIT_SHORT_FLAGS_WITH_VALUE.has(flag)) {
      const inlineValue = arg.slice(position + 2);
      commit.readsMessageFile ||= flag === MESSAGE_FILE_SHORT_FLAG;
      if (flag === 'm') commit.messages.push(inlineValue || nextArg || '');

      return inlineValue ? 0 : 1;
    }
  }

  return 0;
}

function readLongOption(arg, commit) {
  const unsafeSelection = ['--include', '--pathspec-from-file', '--interactive', '--patch'].some((option) => isLongOption(arg, option));
  if (unsafeSelection) commit.unsafeSelection = true;
  else if (isLongOption(arg, '--all')) commit.usesAll = true;
  else if (isLongOption(arg, '--no-verify')) commit.skipsVerify = true;
  else if (isLongOption(arg, '--amend')) commit.amends = true;
  else if (arg.startsWith('--message=')) commit.messages.push(arg.slice('--message='.length));
  else if (arg.startsWith(`${FIXUP_OPTION}=`)) commit.fixupTarget = arg.slice(FIXUP_OPTION.length + 1);
  else if (!COMMIT_FLAG_OPTIONS.some((option) => isLongOption(arg, option))) return false;

  return true;
}

export function parseCommit(args) {
  const commit = { messages: [], paths: [], usesAll: false, skipsVerify: false, unsafeSelection: false, amends: false, readsMessageFile: false, fixupTarget: null, unknownOptions: [] };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') {
      commit.paths.push(...args.slice(index + 1));
      break;
    }
    if (COMMIT_OPTIONS_WITH_VALUE.has(arg)) {
      if (arg === '-m' || arg === '--message') commit.messages.push(args[index + 1] ?? '');
      if (arg === FIXUP_OPTION) commit.fixupTarget = args[index + 1] ?? '';
      index += 1;
    } else if (SHORT_FLAG_GROUP.test(arg)) {
      index += readShortFlagGroup(arg, args[index + 1], commit);
    } else if (arg.startsWith('--')) {
      if (!readLongOption(arg, commit)) commit.unknownOptions.push(arg);
    } else if (arg.startsWith('-')) {
      commit.unknownOptions.push(arg);
    } else {
      commit.paths.push(arg);
    }
  }

  return commit;
}
