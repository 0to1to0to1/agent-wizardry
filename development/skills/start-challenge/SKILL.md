---
name: start-challenge
description: "Build an agreed plan (a challenge: one big task, split into stages and into spells, one piece of code each): coder agents write each spell, then checks, reports, audits and the final report. Use to start or continue the build of a plan, or to run one stage or one spell of it. Not for making a plan (make-plan), or for a small fix without one (fix-with-magic)."
---

# Start a challenge

The main session leads: it starts the agents, compares, asks and reports. Coder agents write all code, also a one-word change. Files, ids, status and reports: `task-records.md`, in this folder.

Run the whole plan, unless the user names one stage or one spell. Then stop after it.

## 1. Start

1. Read the brief, the plan and `status.md`. No plan that the user agreed to: use `make-plan` first.
2. The status table is missing: write it, with every stage and spell as `todo`, and `Began` of the challenge. Write the times and the list Missed as `task-records.md`, Status, says.
3. Uncommitted files that belong to no spell: ask the user.
4. A spell is `in progress`: another session stopped there. Compare its commits since `Start` and the uncommitted files with its card, say what is done, and give the rest to a coder.
5. The task has no `cases.md`, and the brief changes something that a user of the app or its API can see: start `weasley-twins` in the background with part 1 of `test-with-secret-map` and the path of the brief. Give it nothing about the plan or the code. Save its answer as `cases.md`, and treat its questions as in section 4. Do not wait for it. A requirement changes later: let it write the cases of this requirement again.

## 2. Each stage

1. Do what `make-plan`, While the plan is being built, says for the start of a stage.
2. Set the stage `in progress`, with the current commit as `Start`.
3. Run its spells in the order of the plan (step 3).
4. Run `CHECK-STAGE` from the stage's `Start`. A failure is a fix run (section 3, Who does a fix run).
5. A requirement or a kept behaviour with the proof browser is finished in this stage: use `check-live-picture`, and write its result into the report, with the subject of the last commit it saw. A wrong result is a fix run, an unknown one goes under Needs you.
6. The stage changes a table or touches a risky area (`examine-work`, `security.md`): run `CHECK-MUTATION`, then start `moody` with the checklists `code` and `tests`. A New finding that breaks the plan or a rule is a fix run. The fix costs clearly more than it gives (`critical-check.md`, part 2): it is a question for the user (section 4), and a finding the user accepts is not fixed. The others wait for the end (section 5).
7. The stage has new UI that the user has not seen: show the links to its stories and wait, because the next stages build on this look. A change is a new spell.
8. Set the stage `done`, and run `node <this folder>/challenge-stats.mjs <task folder>/status.md`. It adds the time and the tokens to `status.md`. If it fails, say so in the report and go on. Show and save the stage report, and commit the task folder. Only then go on.

## 3. Each spell

1. Set the spell `in progress`, with the current commit as `Start`.
2. Stories change, and this is a worktree where Storybook is not running: start it in the background. In a normal checkout it belongs to the user.
3. Start the coder of the card, one run for one spell. Its title starts with the spell id, because the numbers are counted by it. Give it the card, the full text of each id the card names, the Data section when tables change, and what you know that it cannot see in the code. Two coders run at the same time only when the card says so, and each is told about the other.
4. Compare the commits of the spell with each line of the card, in `git diff`. A test must use the case that the card names, not a similar one. A difference is a fix run. A claim that is not proven: prove it, or ask the user (section 4). The spell is not `done` before that. A shorter version of a message never drops it.
5. Set the spell `done` and show the spell report. Only then start the next coder or check, because a new session goes on from `status.md`.

### Who does a fix run

The coder of the card. Exception: a small, clear fix goes to `dobby`, when all of this is true:

- you can name each file and what must change in it;
- it changes only tests, test data, comments or names, and nothing that the app does;
- it touches no table, no screen or story, and no risky area (`examine-work`, `security.md`);
- a check or a test shows that it is right.

Give `dobby` the card and the findings. You send its fix back once: the coder of the card takes over.

## 4. A question or a problem

A rule or a verified fact leaves one sensible answer: take it, and name it in the report. Everything else is for the user:

- a requirement or a card is wrong, or a file outside the card must change;
- an old bug is in the way and is not a quick fix;
- a check fails because of this computer and not the code, for example a tool with the wrong version;
- after two fix runs a check still fails, or an audit still reports a New finding that breaks the plan or a rule, also in other code of the same work. A fix run that only adds tests does not count;
- the user has corrected the same spell or stage three times;
- the idea behind the work is wrong, not only its code.

In the last three cases, offer a restart (below) as one option.

Do not wait for the answer while other work is possible:

1. Set the spell `blocked`, with the question in its note.
2. Put its uncommitted files aside, because the check of the next coder would take them too: `git stash push -u -m "<task> <spell id>" -- <files>`. Name the stash in the note.
3. Go on with spells that do not need its result and do not change the same files. List the question under Needs you in each report.
4. Nothing else can go on: ask the open questions.
5. The answer becomes a decision in the plan. Bring the files back, and run the spell.

### Restart

1. Gather everything before you undo anything:
   - the findings, failed checks and fix runs so far, and the user's corrections;
   - what is still missed: start `moody` once on this work, with the checklists `requirements` and `code`, and `security` for a risky area. Skip it when such an audit already saw the current code.
2. Make one list: what was wrong or missed, its cause, which facts still hold, and what not to try again.
3. Find where the causes are: in the code of one spell, or in an idea that several spells use. Restart only those spells.
4. Correct the plan from the list: first a wrong decision, then the cards. Each missed part gets a line under Done when or Tests. Check these cards with `make-plan`, step 4.
5. Show the user the list, the corrected cards, what is undone, what stays, and which later work was built on it. Wait for the OK.
6. Make a backup branch, and undo the commits of these spells: go back to the `Start` when nothing came after it and nothing is pushed, else revert them.
7. Set the spells to `todo`, and start a new coder for each.

A small fix restarts as a whole: its start is the commit noted before the build. The list and the new card are in the chat, and step 4 needs no plan check.

## 5. The end

Start only when every stage is `done` in `status.md`, its report is saved, and no question is open. `<start>` is the commit where the branch left its base.

Before step 1, run `git fetch`. When the base has commits that the branch does not have, run `bring-houses-together` first, so the audits see the code that will be merged. `<start>` is then the new base commit, and a `CHECK-FINAL` that passed there is not run again in step 1.

1. Run `CHECK-FINAL`, then `CHECK-MUTATION` from `<start>`, one after the other. A failure goes to a coder first.
2. Test the result in the running app.
   - Cases: there is a `cases.md`. Start the app and what the README of the end-to-end suite asks for: in a worktree in the background, in a normal checkout ask the user. Then start `weasley-twins` with part 2 of `test-with-secret-map` and the paths of the brief and `cases.md`. Compare each bug with the brief. A true one is a fix run, and the coder also adds a unit or integration test for it. After a fix, let the same agent run the cases of the changed paths again.
   - Browser checks: repeat each one whose screen or path changed after its last run, also through shared code. Compare with `git diff` from the commit named in the report. Not sure, or the commit is not found: repeat it. Use `check-live-picture` with the same points and layouts.
   - Save each new result in the report of its stage, with the subject of the last commit it saw. The final report shows the last result.
   - A wrong result is a fix run. After the fixes, do step 1 again, then this step.
   - A test or check that was skipped or is Unknown is not proven. Ask the user: make the app work, for example with its own database; check it by hand; or accept the gap. The audits may go on, but the challenge is not `done` before the answer.
3. Start the audits at the same time. Give each the start commit, the paths of the brief and the plan, the choices made without the user, and the results of the checks:
   - `snape`: `requirements`;
   - `mcgonagall`: `code`, `over-engineering` and `tests`;
   - `mcgonagall`: `security`;
   - `mcgonagall`: `refactor`.
4. Start one `moody` with all findings from level 3, except the ideas of `refactor`, for a check of findings (`examine-work`). Give it only the input that this section names. Leave out the finder's proof, level and fix, because the check must be independent. For each "false", read the named line yourself before you recommend to drop the finding.
5. Show one table with all findings, also the false ones, and the ideas of the audit and of `status.md`: what, level, the verdict of step 4, and your recommendation (fix now, backlog, exception or drop) with the reason. Save it in `status.md` before you show it. The user decides once for all of them. Save the answer in the two lists (`task-records.md`, Lists), and delete a backlog entry that is now fixed.
6. What is fixed now becomes a last stage in the plan, and is built like the others. Then do steps 1 and 2 again, and let `moody` check only the fixes.
7. There is a `cases.md`: ask `weasley-twins` to finish, also when nothing was fixed. Check with `git diff` that it changed only the end-to-end suite.
8. Set the challenge `done`, and run `challenge-stats.mjs` again. Show and save the final report.
9. The list Missed has the same cause twice, or a miss that led to a restart: propose a lesson from it, at most three, one question at a time. Tell the story of the miss in simple words, then the change you propose. A lesson the user takes goes on with step 3 of `inscribe-lesson`. Nothing like that in the list: ask nothing.
10. Commit the task folder. Then stop: the user decides about the push and the pull request.
