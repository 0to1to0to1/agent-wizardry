# Task records

The files, ids and reports of a task. Skills name a part of this file and never copy it.

## Words

| Word | Meaning |
|---|---|
| adventure | one big task with a brief and a plan |
| mission | a part of an adventure that can be reviewed and released alone; often there is only one; ids `M1`, `M2` |
| battle | one piece of code by one coder, described by its card; ids `M1.1`, `M1.2` |
| spell | one commit of a battle |
| side quest | one fix or change without a plan; it has a battle card, but no adventure |

## Files

An adventure has one folder, `ai_tools/tasks/<task>/`. `<task>` is the name of its first branch with `/` replaced by `-`. The branch of a later mission ends with `-m2`, `-m3` and so on.
A side quest has the folder `ai_tools/side-quests/<name>/`, with `status.md`, `runs.jsonl` and `packages.jsonl` only: its card and its report are in the chat. `<name>` says what it does, for example `center-price-column`. Both kinds of work use the two lists of the project (Lists, below).

| File | Holds |
|---|---|
| `brief.md` | what to build and why |
| `plan.md` | how to build it, and the missions and battles in order |
| `cases.md` | what the test agent checks at the end of each mission, written from the brief only |
| `status.md` | where the work is, the ideas, what was missed, the questions, the audits, and the numbers |
| `runs.jsonl` | one line for each agent run and each part of the main session: place, model, tokens, cost, time; written only by `record-work.mjs` |
| `packages.jsonl` | one line for each run of a check package, such as a lint plugin: time, checked commits and files, problems found; only when the project uses the check scripts; written only by `record-work.mjs` |
| `reports/<mission id>.md`, `reports/final.md` | the reports, as shown to the user |

`ai_tools/analytics.html` compares all adventures and side quests. The script builds it again each time, so never edit or commit it.

## Ids

An id never changes and is never used again. Each `R`, `K`, `E` and `D` has a short title. Show an id with its title, never alone; in a question or a report, with its full text.

| Id | Meaning |
|---|---|
| `L1` | a line of the ticket |
| `R1` | a requirement; names the ticket lines it comes from |
| `K1` | behaviour that must keep working, and the test that proves it |
| `E1` | an edge case |
| `R1.1` | a case that tests R1 in the app; also `K1.1` and `E1.1` |
| `Q1` | a question |
| `D1` | a decision |
| `I1` | an idea for an improvement |
| `X1` | something the brief, the plan, a card or a coder missed |
| `M1`, `M1.2` | a mission; battle 2 of mission 1 |

## Status

```
# Status: <task>
Flow version: <commit of these settings>
Result: <n> of <n> requirements proven

| Id | Status | Start | Began | Ended | Reverts | Corrections | Size | Note |
|---|---|---|---|---|---|---|---|---|
| Brief | done | | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> | | | | |
| Plan | done | | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> | | | | |
| Adventure | in progress | | <YYYY-MM-DD HH:MM> | | | | | |
| M1 | todo, in progress, done or blocked | <commit> | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> | | | <n> files, <n> lines | <why blocked> |
| M1.1 | done | | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> | <n> | <n> | | |

## Ideas
- I1. <what>. Where: <file:symbol>. Gives: <gain>. Found in: <brief or battle>. Decision: open | first | in this task | backlog | dropped

## Missed
| Id | What | Kind | Made in | Found in | Stage | Should be caught in | Found at | Fixed at |
|---|---|---|---|---|---|---|---|---|
| X1 | <what was missed> | app or only tests | <battle, brief or plan> | <card, check, audit, user> | <stage> | <cause> | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> |

## Questions
| Id | Battle | Question | Asked by | Answered by | Asked at | Answered at |
|---|---|---|---|---|---|---|
| Q7 | M1.1 | <question> | coder or main session | user, rule or code | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> |

## Audits
| Audit | Findings | True | Fixed |
|---|---|---|---|
| M1: <checklists> | <n> | <n> | <n> |

## Numbers
<written only by record-work.mjs>
```

1. `Start` is the last commit before the mission or battle began. Only the mission and the battle in progress have one. No other commit hash is saved, because a rename, squash or rebase changes it.
2. A `Start` that is no longer in the branch: ask the user for the right commit.
3. Every idea goes into the list when it is found. Ask about it at once only if it must come first or changes a requirement. Ask about all others together, at the end of the adventure.
4. `Began` is written with the status `in progress`, and `Ended` with `done`. Take the time from the command `date "+%F %H:%M"`, because a guessed time makes the numbers wrong. A blocked or restarted battle keeps its first `Began`, so the lost time stays visible. Every other time in this file also comes from this command, at the moment it happens.
5. The adventure begins when the build starts and ends with the final report. The brief and the plan have their own rows: they begin with the work on them and end when the user agrees.
6. A miss gets its line when the work is corrected: a fix run, a corrected card, an added battle, a changed requirement, or a true finding of an audit or a test. A small correction, such as a renamed file, is not a miss. The line begins when the miss is found, with `Found at`. `Fixed at` is written when the fix is checked and accepted. The script compares these words, so use them exactly:
   - Stage: `same battle`, `end of mission`, `end of adventure`, `pull request` or `production`;
   - Should be caught in: `brief`, `plan`, `card`, `coder` or `could not be known`. One word: the earliest step that could catch it.
7. `Reverts` goes up by 1 when the commits of a battle are undone for a restart. `Corrections` goes up by 1 when the user sends the work of a battle back.
8. A question gets its line when a coder or the main session cannot go on alone during the build. `Answered by` is `user` only when the user answered, because the script counts this time as waiting for the user.
9. `Size` of a mission is `git diff --shortstat <start>..HEAD` at its end, the added and deleted lines together. It only helps to compare work of a similar size. It is never a goal.
10. `Flow version` is written when the build starts: `git log -1 --format=%h` in the folder of this skill, or `unknown`. `Result` is written with the final report.
11. A side quest has one row `Side quest` instead of Brief, Plan, Adventure and the missions. It begins with the investigation and ends with the report. Its cards are the battles `M1.1`, `M1.2`, and its `Size` is in its own row. `Result` counts the lines under Done when. What its audit finds has the stage `end of adventure`.
12. An audit has one row, named like the title of its agent without the word "Audit", because the page finds its cost by these checklists. True and Fixed count findings, not misses.

### Titles of agents

The script finds the place of a run by the title of the agent:

| Run | Title |
|---|---|
| the coder of a card | `M1.1: <what will work>` |
| a fix run | `M1.1 fix X3: <what>`; two misses: `M1.1 fix X3, X4: <what>` |
| a battle that only fixes misses, such as the audit findings of a mission | `M1.4 fix X3, X4: <what>` |
| an audit of a battle, of a mission, or of the whole work | `Audit M1.1: <checklists>`, `Audit M1: <checklists>`, `Audit end: <checklists>` |
| the test agent | `Cases: write`, `Cases M1: run` |
| a check of the plan, or the next cards | `Plan: <what>` |

## Lists

Two files in `ai_tools/library/` hold what outlives a task. Create a file with its first entry.

| File | Holds |
|---|---|
| `exceptions.md` | a place that breaks a rule, and the user agreed |
| `backlog.md` | a bug or an improvement for later |

1. At the end of a task the user decides about everything found and not fixed: fix now, backlog, exception or drop. The main session writes the entry only after this decision, and commits it in the repository behind `ai_tools`.
2. A new task searches both lists for the files it will touch, and shows each hit to the user: include it in the task or not.
3. An id is never used again, also after its entry is deleted.
4. An exception is one row. The rule is quoted, a long one by its first sentence. "Fix when" is a moment ("when the file is split"), "never", or "not decided". Status: `open` (the code breaks the rule), `handled` (the code follows it again) or `dropped` (the user took the OK back).
5. A backlog entry whose fix is done is deleted with the report of the task that fixed it. Git keeps the text.
6. The user asks for the backlog: show a table, the highest level first. The user takes an entry: first check that it is still true, because the code may have changed. Then start `start-side-quest`, or `write-brief` for bigger work.

```
| Id | Rule | Where | Why approved | Task | Fix when | Status |
|---|---|---|---|---|---|---|
| E-#<n> | <file, section, number: "text"> | <file:symbol> | <why> | <task> | <moment> | open |
```

```
# Backlog

Next id: B-<n>

## B-<n>. <what is wrong, or what could be better>
- Type: bug | improvement
- Where: <file:symbol>
- Now: <what happens, and how to see it; Verified or Inferred>
- Better: <what should happen, or the gain>
- Level: <1-5, as in an audit>
- Found: <task>, <date>
```

## Reports

1. Use these sections, in this order. Leave out an empty one, except Needs you, which then says "nothing".
2. Take the changes from `git diff`, not from an agent's words, because an agent can report a change it did not make.
3. Use simple words first; file names and code names after them.
4. Each choice under Decided without you names the rule or fact behind it, and how to undo it.

### Battle report

In the chat, after each battle.

1. Works now: one or two sentences.
2. Changes: each part with what, why and how it helps. Behaviour as "was" and "now". Then the interfaces and tests that were added, changed or removed.
3. Commits: subjects.
4. Found on the way: bugs, and ideas with their id.
5. Decided without you.
6. Needs you: questions with lettered options.
7. Next: the next battle.

### Mission report

In the chat and in `reports/`, after each mission.

1. Summary
2. Requirements: each one in full, and if it is done
3. How it works now: a small diagram
4. Commits: subjects
5. Changes: as in the battle report, for the whole mission
6. Found on the way
7. Decided by you
8. Decided without you
9. How to check by hand
10. Needs you
11. Look at first: the most important places, with file and line
12. Next mission
13. Comments added: each new code comment, and why it is needed
14. Check packages: the table of this mission from Numbers in `status.md`; a side quest has only one

A side quest ends with this report, only in the chat, plus the result of its audit and its cost.

### How to check by hand

One check per visible change:
- Open: a full link to the exact page, for the checkout or worktree that holds the change. Build it from `APP-URL`. For a component, a link to its story from `APP-STORYBOOK`.
- Prepare: the user role and the data that is needed. Name a real record from the local data, for example "order 47", not "an order".
- Steps: numbered, with the names seen on the screen.
- You should see: the result. Before this change: the old result.

Test each link before you show it. If a program is not running, give the command that starts it. If a check by hand is not possible, say why, and name the test that proves the change.

### Final report

In the chat and in `reports/`, at the end of an adventure.

1. Summary. Its last lines are the numbers from `status.md`: battles planned and built, fix runs, time from start to end, time to fix all misses, tokens, cost, and the battle that cost the most
2. Requirements: each one with its proof (test and result)
3. Must keep working: each one with its proof
4. How it works now: a diagram
5. Differences from the plan, and why: the list Missed, grouped by where each miss should be caught
6. Audits: what was found and what was done
7. Open items: problems left, and ideas with their decision
8. How to check by hand
9. Needs you
10. Check packages: the table of all missions from Numbers in `status.md`; with one mission, its table
