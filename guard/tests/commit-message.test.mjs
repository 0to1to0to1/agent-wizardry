import assert from 'node:assert/strict';
import { test } from 'node:test';

import { commitMessageProblems, fixedUpSubject, isFixupSubject } from '../commit-message.mjs';

const BODY = 'The list shows a blank area when it is empty.';

test('accepts a subject with a type and a body of one line', () => {
  assert.deepEqual(commitMessageProblems(['fix(orders): show a message for an empty list', BODY]), []);
});

test('accepts a breaking change footer, because it is not a body line', () => {
  assert.deepEqual(commitMessageProblems(['feat!: drop the old export', `${BODY}\n\nBREAKING CHANGE: the export is gone`]), []);
});

test('accepts the type style, because the conventional commit types include it', () => {
  assert.deepEqual(commitMessageProblems(['style: format the list', BODY]), []);
});

test('accepts a revert whose body only says why', () => {
  assert.deepEqual(commitMessageProblems(['revert: drop the empty message', BODY]), []);
});

test('refuses a type outside the list, such as wip', () => {
  assert.match(commitMessageProblems(['wip: format the list', BODY])[0], /^the subject is not/);
});

test('refuses a subject that starts in upper case', () => {
  assert.deepEqual(commitMessageProblems(['fix: Show a message', BODY]), ['the subject starts in lower case (engineering.md, Git)']);
});

test('refuses a subject with a full stop', () => {
  assert.deepEqual(commitMessageProblems(['fix: show a message.', BODY]), ['the subject has no full stop (engineering.md, Git)']);
});

test('refuses a subject longer than 72 characters', () => {
  assert.deepEqual(commitMessageProblems([`fix: ${'a'.repeat(70)}`, BODY]), ['the subject has at most 72 characters (engineering.md, Git)']);
});

test('refuses a commit without a body', () => {
  assert.deepEqual(commitMessageProblems(['fix: show a message']), ['the body has 1 to 3 lines, as a second -m (engineering.md, Git)']);
});

test('refuses a body of four lines', () => {
  assert.deepEqual(commitMessageProblems(['fix: show a message', 'one\ntwo\nthree\nfour']), ['the body has 1 to 3 lines, as a second -m (engineering.md, Git)']);
});

test('refuses a body line longer than 72 characters', () => {
  assert.deepEqual(commitMessageProblems(['fix: show a message', 'a'.repeat(73)]), ['the body is wrapped at 72 characters (engineering.md, Git)']);
});

for (const id of ['L1', 'R2', 'K3', 'E4', 'Q5', 'D6', 'I7', 'M8', 'M8.1']) {
  test(`refuses the task id ${id}, because the message names the change, not the plan`, () => {
    assert.deepEqual(commitMessageProblems([`fix: show a message for ${id}`, BODY]), ['the message names no task id, such as R1 or M1.2 (engineering.md, Git)']);
  });
}

test('checks nothing when the commit has no message option, as in an amend without -m', () => {
  assert.deepEqual(commitMessageProblems([]), []);
});

test('accepts a fixup subject without a body, because autosquash removes the commit before review', () => {
  assert.deepEqual(commitMessageProblems(['fixup! fix(orders): show a message for an empty list']), []);
});

test('refuses a fixup subject that names no commit', () => {
  assert.match(commitMessageProblems(['fixup! '])[0], /^the subject is not/);
});

test('names the subject a fixup commit belongs to', () => {
  assert.equal(fixedUpSubject(['fixup! feat: a']), 'feat: a');
});

test('names no fixed-up subject for a normal message', () => {
  assert.equal(fixedUpSubject(['feat: a', BODY]), null);
});

test('tells a fixup subject from a normal one', () => {
  assert.deepEqual([isFixupSubject('fixup! feat: a'), isFixupSubject('feat: a')], [true, false]);
});
