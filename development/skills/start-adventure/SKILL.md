---
name: start-adventure
description: "Build an agreed plan (an adventure: one big task, split into missions and into battles, one piece of code each): coder agents write each battle, then checks, reports, audits and the final report. Use to start or continue the build of a plan, or to run one mission or one battle of it. Not for making a plan (make-adventure-plan), or for a small fix without one (start-side-quest)."
---

# Start an adventure

The main session leads: it starts the agents, compares, asks and reports. Coder agents write all code, also a one-word change. Files, ids, status and reports: `task-records.md`, in this folder.

Run the whole plan, unless the user names one mission or one battle. Then stop after it.

## 1. Start

1. Read the brief, the plan and `status.md`. No plan that the user agreed to: use `make-adventure-plan` first.
2. The status table has no missions: add every mission and battle as `todo`, `Began` of the adventure, and the flow version. Write the times, the counts and the lists Missed, Questions and Audits as `task-records.md`, Status, says. Every agent gets a title from Titles of agents there, because the numbers are counted by it.
3. Uncommitted files that belong to no battle: ask the user.
4. A battle is `in progress`: another session stopped there. Compare its commits since `Start` and the uncommitted files with its card, say what is done, and give the rest to a coder.
5. The task has no `cases.md`, and the brief changes something that a user of the app or its API can see: start `oracle` in the background with part 1 of `write-predictions` and the path of the brief. Give it nothing about the plan or the code. Save its answer as `cases.md`, and treat its questions as in section 4. Do not wait for it. A requirement changes later, or a new one comes: first the brief changes, then let it write the cases of this requirement.

## 2. Each mission

1. The plan says that an earlier mission must be live first: ask the user if it is, and wait.
2. Branch. The first mission uses the branch of the adventure. A later one gets `<branch>-m2`, `<branch>-m3` and so on, so that the numbers script finds it. It starts from the base branch when the mission before it is merged, else from the branch of that mission, which is then its base.
3. Do what `make-adventure-plan`, While the plan is being built, says for the start of a mission.
4. Set the mission `in progress`, with the current commit as `Start`.
5. Run its battles in the order of the plan (section 3).
6. Finish it (section 5).

## 3. Each battle

1. Set the battle `in progress`, with the current commit as `Start`.
2. Stories change, and this is a worktree where Storybook is not running: start it in the background. In a normal checkout it belongs to the user.
3. Start the coder of the card, one run for one battle. Give it the card, the full text of each id the card names, the Data section when tables change, and what you know that it cannot see in the code. Two coders run at the same time only when the card says so, and each is told about the other.
4. Compare the commits of the battle with each line of the card, in `git diff`. A test must use the case that the card names, not a similar one. A difference is a fix run. A claim that is not proven: prove it, or ask the user (section 4). The battle is not `done` before that. A shorter version of a message never drops it.
5. Run `CHECK-BATTLE` from the battle's `Start`. A failure is a fix run.
6. A requirement or a kept behaviour with the proof browser is finished in this battle: use `ask-magic-mirror`, and write its result into the mission report, with the subject of the last commit it saw. A wrong result is a fix run, an unknown one goes under Needs you.
7. The battle changes a table or touches a risky area (`hunt-for-curses`, `security.md`), and it is not the last one of its mission: run `CHECK-MUTATION`, then start `trickster` with the checklists `code` and `tests`. A New finding that breaks the plan or a rule is a fix run. The fix costs clearly more than it gives (`critical-check.md`, part 2): it is a question for the user (section 4), and a finding the user accepts is not fixed. The others wait for the end of the mission.
8. The battle has new UI that the user has not seen: show the links to its stories and wait, because the next battles build on this look. A change is a new battle.
9. Set the battle `done` and show the battle report. Only then start the next coder or check, because a new session goes on from `status.md`.

### Who does a fix run

First write the line of the miss, so its time starts now. The title of the run names its id. Always start a new run, because a message to a finished agent keeps the old title.

The coder of the card. Exception: a small, clear fix goes to `imp`, when all of this is true:

- you can name each file and what must change in it;
- it changes only tests, test data, comments or names, and nothing that the app does;
- it touches no table, no screen or story, and no risky area (`hunt-for-curses`, `security.md`);
- a check or a test shows that it is right.

Give `imp` the card and the findings. You send its fix back once: the coder of the card takes over.

## 4. A question or a problem

A rule or a verified fact leaves one sensible answer: take it, and name it in the report. Everything else is for the user:

- a requirement or a card is wrong, or a file outside the card must change;
- an old bug is in the way and is not a quick fix;
- a check fails because of this computer and not the code, for example a tool with the wrong version;
- after two fix runs a check still fails, or an audit still reports a New finding that breaks the plan or a rule, also in other code of the same work. A fix run that only adds tests does not count;
- the user has corrected the same battle or mission three times;
- the idea behind the work is wrong, not only its code.

In the last three cases, offer a restart (below) as one option.

Do not wait for the answer while other work is possible:

1. Set the battle `blocked`, with the question in its note, and add the question to the list Questions.
2. Put its uncommitted files aside, because the check of the next coder would take them too: `git stash push -u -m "<task> <battle id>" -- <files>`. Name the stash in the note.
3. Go on with battles that do not need its result and do not change the same files. List the question under Needs you in each report.
4. Nothing else can go on: ask the open questions.
5. The answer becomes a decision in the plan. Bring the files back, and run the battle.

### Restart

1. Gather everything before you undo anything:
   - the findings, failed checks and fix runs so far, and the user's corrections;
   - what is still missed: start `trickster` once on this work, with the checklists `requirements` and `code`, and `security` for a risky area. Skip it when such an audit already saw the current code.
2. Make one list: what was wrong or missed, its cause, which facts still hold, and what not to try again.
3. Find where the causes are: in the code of one battle, or in an idea that several battles use. Restart only those battles.
4. Correct the plan from the list: first a wrong decision, then the cards. Each missed part gets a line under Done when or Tests. Check these cards with `make-adventure-plan`, step 4.
5. Show the user the list, the corrected cards, what is undone, what stays, and which later work was built on it. Wait for the OK.
6. Add 1 to `Reverts` of these battles. Make a backup branch, and undo their commits: go back to the `Start` when nothing came after it and nothing is pushed, else revert them.
7. Set the battles to `todo`, and start a new coder for each.

A side quest restarts as a whole: its start is the commit noted before the build. The list and the new card are in the chat, and step 4 needs no plan check.

## 5. The end of a mission

A mission is ready for production when it ends (`make-adventure-plan`, Missions). Start only when all its battles are `done` in `status.md`, and no question about it is open. `<start>` is the commit where the branch of the mission left its base.

Before step 1, run `git fetch`. When the base has commits that the branch does not have, run `meet-friends-in-tavern` first, so the audits see the code that will be merged. `<start>` is then the new base commit, and a `CHECK-FINAL` that passed there is not run again in step 1.

1. Run `CHECK-FINAL`, then `CHECK-MUTATION` from `<start>`, one after the other. A failure goes to a coder first.
2. Test the result in the running app.
   - Cases: there is a `cases.md`. Start the app and what the README of the end-to-end suite asks for: in a worktree in the background, in a normal checkout ask the user. Then start `oracle` with part 2 of `write-predictions`, the paths of the brief and `cases.md`, and the ids that the mission covers. Never give it the plan. Compare each bug with the brief. A true one is a fix run, and the coder also adds a unit or integration test for it. After a fix, let the same agent run the cases of the changed paths again.
   - Browser checks: repeat each one whose screen or path changed after its last run, also through shared code. Compare with `git diff` from the commit named in the report. Not sure, or the commit is not found: repeat it. Use `ask-magic-mirror` with the same points and layouts, and save the new result in the report.
   - A wrong result is a fix run. After the fixes, do step 1 again, then this step.
   - A test or check that was skipped or is Unknown is not proven. Ask the user: make the app work, for example with its own database; check it by hand; or accept the gap. The audits may go on, but the mission is not `done` before the answer.
3. Start the audits at the same time. Give each the start commit, the paths of the brief and the plan, the ids that the mission covers, the choices made without the user, and the results of the checks:
   - `sentinel`: `requirements`;
   - `spellbreaker`: `code`, `over-engineering` and `tests`;
   - `spellbreaker`: `security`.
4. Start one `trickster` with all findings from level 3, for a check of findings (`hunt-for-curses`). Give it only the input that this section names. Leave out the finder's proof, level and fix, because the check must be independent. For each "false", read the named line yourself before you recommend to drop the finding.
5. Show one table with all findings, also the false ones: what, level, the verdict of step 4, and your recommendation (fix now, backlog, exception or drop) with the reason. Save it in `status.md` before you show it, and the counts of each audit in the list Audits. The user decides once for all of them. Save the answer in the two lists (`task-records.md`, Lists), and delete a backlog entry that is now fixed.
6. What is fixed now becomes a last battle of the mission. First write a line in Missed for each finding that is a miss, with the battle that made it: the title of the coder names these ids (`task-records.md`, Titles of agents). It is built like the other battles. Then do steps 1 and 2 again, and let `trickster` check only the fixes.
7. There is a `cases.md`: ask `oracle` to finish, also when nothing was fixed. Check with `git diff` that it changed only the end-to-end suite.
8. Set the mission `done`, with its `Size`, and run `node <this folder>/record-work.mjs <task folder>/status.md`. It saves the runs, adds the numbers to `status.md`, and builds the page `ai_tools/analytics.html`. Correct what it lists under Not measured, when you know the value. If it fails, say so in the report and go on. Show and save the mission report, and commit the task folder.
9. The last mission: do section 6 first. Then the user reviews the mission, and decides about the push and its own pull request. Go on with the next mission without waiting, unless it needs this one live.

## 6. The end of the adventure

Start when every mission is `done`.

1. More than one mission: start `sentinel` with `requirements` for the whole brief, the reports of the missions and the start of the first one. It looks for what was lost between the missions. A gap is a question for the user.
2. Start `spellbreaker` with `refactor` for the whole work.
3. Show one table with these ideas and the ideas in `status.md`: what, level, and your recommendation (fix now, backlog or drop) with the reason. The user decides once for all of them. Fix now is one more battle in the last mission, and then section 5, steps 1, 2 and 6 again. An idea for code that is already merged goes to the backlog or into a new mission.
4. Set the adventure `done`, write its `Result`, and run `record-work.mjs` again. Show and save the final report, with the link to the page.
5. The list Missed has an entry: start `grimoire` with the path of the task folder. It groups the misses and proposes an action for each group. Go on with step 3 of `save-to-grimoire`: the user picks what to keep as experience. The list is empty: ask nothing.
6. Commit the task folder. Then stop.
