---
name: start-side-quest
description: "Do one side quest (a small fix or change without a plan): a short investigation, a battle card in the chat, the user's OK, coder agents, one audit and a report. Use when the user asks to fix, change, add or remove something in the code. Not for questions, reviews, or work that needs a design or a plan."
---

# Start a side quest

The main session investigates, asks and reports. Coder agents write all code, also a one-word change. The card and the report are in the chat. The only files are `status.md` and the numbers in `ai_tools/side-quests/<name>/` (`task-records.md`, Files and Status).

## 1. Investigate

Take the time with `date "+%F %H:%M"`: the side quest begins now. Write it down in step 3.

A bug that a user sees in the app: before you read the code, repeat the user's steps in the running app, from the first click, with `ask-magic-mirror`. Another problem on the way, such as a page that does not open, is a question: include it or not. The app cannot run, or the bug does not show: tell the user, and write "not checked in the app" on the Problem line of the card.

Read only. Find the facts of the card (step 2) in the code, and open the files with the Read tool, because project rules load only then. For a bug, find the root cause: follow the wrong value from where it shows to where it is made. Search the two lists of the project for the files you will change (`task-records.md`, Lists).

Stop and offer an adventure (a brief and a plan, `write-brief`), and say which case it is, when one of these holds. The user may still choose a side quest:
- there are two or more sensible designs;
- users see a new requirement;
- a table or column changes;
- the change touches a risky area (`hunt-for-curses`, `security.md`, Risky areas);
- the user asks for it.

## 2. Show the card and wait for the OK

```
Card: <what will work>
Coder: <wizard-frontend, wizard-backend or dwarf-database>
Branch: <branch>
Problem: <what happens now, what should happen>
Cause: <file:symbol, and why it goes wrong>
Change: <what changes, in words>
Files: <the files that may change>
Used by: <every caller of the changed code, and what changes for it>
Same mistake elsewhere: <places, or where you searched>
Known here: <entries of the backlog and the exceptions for these files, and if they are included>
Security: <the risky area it touches, the outside input it reads, or the text it puts into a page, document or query; or why none>
Must keep working: <behaviour, with the test that proves it>
Tests and stories: <each one to add or update, and what it proves>
Done when: <what must be true>
Commits: <subjects>
```

1. Every line has an answer. "None" says how you checked. Problem and Cause are for a bug only.
2. Mark each fact Verified or Inferred. An Inferred cause is first proved by a failing test: say so on the card.
3. Two cards only when the work is in two projects. They run at the same time when neither needs the result of the other, and each card says that another coder works.
4. Branch: the current one. On the base branch, ask for a name first. Offer a worktree only when another task is already running in this folder, or the fix does not belong to this branch.
5. The OK covers the files and the commits of the card, and nothing else.

## 3. Build

1. Note the current commit: it is the start of the change. Write `status.md` with the flow version, the row `Side quest` with its `Began`, and one battle for each card. Keep its times, counts and lists as `task-records.md`, Status, says, and give each agent a title from Titles of agents there.
2. The card has an end-to-end test and the app is not running: in a worktree start it in the background, in a normal checkout ask the user.
3. Start the coder of the card. Give it the whole card, and what you know that it cannot see in the code.
4. It returns a question: add it to the list Questions, ask the user, then continue with the answer. Never answer for the user when the card must change.
5. Compare `git diff <start>...HEAD` with the card. A change outside the card goes back to the coder.

## 4. Audit

1. Run `CHECK-MUTATION` once, when all coders are done, because it rewrites source files while it runs.
2. Done when names something that only a real page shows: use `ask-magic-mirror`. A wrong result goes back to the coder as a fix run.
3. Start `trickster` once, with the checklists `requirements`, `code`, `over-engineering` and `tests`, and also `security` when the Security line of the card is not "none" or the diff shows that it should not be. Give it the card, the start commit, the choices the coder made without the user, the results of steps 1 and 2, and the paths of the project rule files for the changed areas, which it reads first. It checks each line of the card.
4. A New finding that breaks the card or a rule goes back as a fix run, to the coder or to `imp` (`start-adventure`, Who does a fix run). The fix costs clearly more than it gives (`critical-check.md`, part 2): ask the user first. A finding the user accepts is not fixed and does not count in step 5. All other findings go into the report.
5. After fixes, run `CHECK-MUTATION` again, repeat the browser check when the fix touches what it saw, and let `trickster` check only the fixes. After two fix runs there is still a New finding that breaks the card or a rule: stop and ask the user, and offer a restart (`start-adventure`, Restart). A fix run that only adds tests does not count.

## 5. Report

Show the mission report of `task-records.md` (in this folder), with the result of the audit. Under Needs you, ask once about everything found and not fixed: backlog, exception or drop, with your recommendation. Save the answer in the lists, and delete a backlog entry that is now fixed.

Before the report, set the side quest `done`, with its `Size` and `Result`, and run `node <this folder>/record-work.mjs <side quest folder>/status.md`. Name the cost, the fix runs and the time to fix in the report. If it fails, say so and go on. Commit the side quest folder in the repository behind `ai_tools`, and stop.

## Stop and ask

Ask with lettered options, at any step, when a requirement or the card is wrong, a file outside the card must change, an old bug is in the way and is not a quick fix, a check fails twice, or the user has corrected this work three times.

A check failed twice, the user corrected this work three times, or the idea of the card is wrong: one option is a restart (`start-adventure`, Restart).
