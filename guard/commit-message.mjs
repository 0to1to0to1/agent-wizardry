const SUBJECT_PATTERN = /^(feat|fix|test|refactor|perf|build|ci|docs|style|chore|revert)(\([a-z0-9-]+\))?!?: (\S.*)$/;
const MAX_LINE_LENGTH = 72;
const MIN_BODY_LINES = 1;
const MAX_BODY_LINES = 3;
const FOOTER_LINE = /^(BREAKING CHANGE|[A-Z][A-Za-z-]*-by): /;
const TASK_ID = /\b(?:[LRKEQDI]\d+|M\d+(?:\.\d+)?)\b/;
const UPPER_CASE_START = /^[A-Z][a-z]/;
const FULL_STOP_END = /\.$/;
const FIXUP_PREFIX = 'fixup! ';

export const GIT_RULES = 'engineering.md, Git';

const firstLine = (messages) => messages.join('\n\n').split('\n')[0];

export const isFixupSubject = (subject) => subject.startsWith(FIXUP_PREFIX);

export function fixedUpSubject(messages) {
  const subject = firstLine(messages);

  return isFixupSubject(subject) && subject.length > FIXUP_PREFIX.length ? subject.slice(FIXUP_PREFIX.length) : null;
}

function subjectProblems(subject) {
  const match = subject.match(SUBJECT_PATTERN);
  if (!match) return [`the subject is not "<type>(<scope>): <subject>" with a type of feat, fix, test, refactor, perf, build, ci, docs, style, chore or revert (${GIT_RULES})`];
  const description = match[3];
  const problems = [];
  if (UPPER_CASE_START.test(description)) problems.push(`the subject starts in lower case (${GIT_RULES})`);
  if (FULL_STOP_END.test(description)) problems.push(`the subject has no full stop (${GIT_RULES})`);
  if (subject.length > MAX_LINE_LENGTH) problems.push(`the subject has at most ${MAX_LINE_LENGTH} characters (${GIT_RULES})`);

  return problems;
}

function bodyProblems(bodyLines) {
  const problems = [];
  if (bodyLines.length < MIN_BODY_LINES || bodyLines.length > MAX_BODY_LINES) problems.push(`the body has ${MIN_BODY_LINES} to ${MAX_BODY_LINES} lines, as a second -m (${GIT_RULES})`);
  if (bodyLines.some((line) => line.length > MAX_LINE_LENGTH)) problems.push(`the body is wrapped at ${MAX_LINE_LENGTH} characters (${GIT_RULES})`);

  return problems;
}

export function commitMessageProblems(messages) {
  if (messages.length === 0 || fixedUpSubject(messages) !== null) return [];
  const [subject, ...rest] = messages.join('\n\n').split('\n');
  const bodyLines = rest.filter((line) => line.trim() !== '' && !FOOTER_LINE.test(line));
  const idProblem = TASK_ID.test([subject, ...bodyLines].join('\n')) ? [`the message names no task id, such as R1 or M1.2 (${GIT_RULES})`] : [];

  return [...subjectProblems(subject), ...bodyProblems(bodyLines), ...idProblem];
}
