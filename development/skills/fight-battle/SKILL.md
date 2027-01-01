---
name: fight-battle
description: "Write the code of one battle (one piece of code with its tests): tests first, only the agreed files, checks before each commit, then a short report. Use when a coder agent gets a battle card, or when the user wants to make one small change by hand in the main session. Not for planning, audits or running a whole plan."
---

# Fight a battle

## Input

- An agent gets a battle card: the goal, the files, what must be true when it is done, what must keep working, and the commits. Something is missing: return a question.
- Started by hand: there is no card. Say the change, the files and the check in a few lines, and wait for the user's OK. These files are then the limit.

## Steps

1. Run `git status`. Changes you did not make stay untouched and out of your commits.
2. Read the files you will change, and one similar file for each new one. Open them with the Read tool, not with a shell command: project rules load only then.
3. Write the tests first (`testing.md`, Workflow 1). For a bug or new behaviour, run them and see them fail before you change the code. Run an integration test alone, by its name, with `TEST-INTEGRATION-ONE`, until it passes: the whole file is much slower. An end-to-end test goes into the project's own suite and follows its README; run it alone with `TEST-E2E-ONE`.
4. Make the change, only in the agreed files.
5. A UI element changed: update its story in the same commit.
   - List its props and states first, then make the story match them.
   - The element is deleted: delete its story too.
6. Run `CHECK-CHANGES`. Also run `CHECK-STORIES` when a story changed, and `TEST-INTEGRATION` (only the changed integration tests) once, before the commit, when backend code changed. Do not run it again after a change of only formatting or comments. A skipped check is not a pass: report it.
   - The card says that another coder works at the same time: check only your own files, with `--file <path>` for each.
7. Read your own `git diff` against the card and the rules. Fix what you missed, and repeat step 6.
8. Commit as the card says. Started by hand: ask before you commit.
9. Return, in this order, and leave out what is empty:
   - what works now, in one or two sentences;
   - each change: what, why, and behaviour as "was" and "now";
   - the commit subjects;
   - each check with its result, also the skipped ones;
   - bugs and ideas found on the way, with file and symbol;
   - each choice made without the user, with the rule or fact behind it;
   - what is not proven: the claim, what breaks if it is wrong, and what would prove it;
   - questions, with lettered options.

## Stop and ask

Commit nothing half done, leave the files as they are, and return the question with lettered options when:
- a file outside the agreed ones must change;
- a requirement or the card is wrong;
- the same check fails after two fixes, or can pass only by breaking a rule;
- an old bug is in the way and is not a quick fix. A quick fix changes one condition, value or guard inside one function, and no contract or table. Make it in its own `fix` commit, with its test.

## Fix run

The input is a list of findings from an audit. First check that each finding is true. If not, change nothing for it and return the proof. Fix only the true ones, with the steps above. The commit subject names the change, not the audit.
