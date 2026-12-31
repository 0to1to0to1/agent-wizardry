# Task records

The files, ids and reports of a task. Skills name a part of this file and never copy it.

## Words

| Word | Meaning |
|---|---|
| challenge | one big task with a brief and a plan, never a calendar year |
| stage | a part of a challenge that gives one result; ids `M1`, `M2` |
| spell | one piece of code by one coder, described by its card; ids `M1.1`, `M1.2` |
| small fix | one fix or change without a plan; it has a spell card, but no challenge |

## Files

A challenge has one folder, `ai_tools/tasks/<task>/`. `<task>` is the branch name with `/` replaced by `-`.
A small fix has no files: its card and its report are in the chat. Both kinds of work use the two lists of the project (Lists, below).

| File | Holds |
|---|---|
| `brief.md` | what to build and why |
| `plan.md` | how to build it, and the stages and spells in order |
| `cases.md` | what the test agent checks at the end, written from the brief only |
| `status.md` | where the work is, the ideas, what was missed, and the numbers |
| `reports/<stage id>.md`, `reports/final.md` | the reports, as shown to the user |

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
| `M1`, `M1.2` | a stage; spell 2 of stage 1 |

## Status

```
# Status: <task>
| Id | Status | Start | Began | Ended | Note |
|---|---|---|---|---|---|
| Challenge | in progress | | <YYYY-MM-DD HH:MM> | | |
| M1 | todo, in progress, done or blocked | <commit> | <YYYY-MM-DD HH:MM> | <YYYY-MM-DD HH:MM> | <why blocked> |

## Ideas
- I1. <what>. Where: <file:symbol>. Gives: <gain>. Found in: <brief or spell>. Decision: open | first | in this task | backlog | dropped

## Missed
- X1. <what was missed>. Found in: <spell, check or audit>. Should be caught in: brief | plan | card | coder | could not be known. Cost: <fix run, new spell, corrected card or restart>

## Numbers
<written only by challenge-stats.mjs>
```

1. `Start` is the last commit before the stage or spell began. Only the stage and the spell in progress have one. No other commit hash is saved, because a rename, squash or rebase changes it.
2. A `Start` that is no longer in the branch: ask the user for the right commit.
3. Every idea goes into the list when it is found. Ask about it at once only if it must come first or changes a requirement. Ask about all others together, at the end of the challenge.
4. `Began` is written with the status `in progress`, and `Ended` with `done`. Take the time from the command `date "+%F %H:%M"`, because a guessed time makes the numbers wrong. A blocked or restarted spell keeps its first `Began`, so the lost time stays visible.
5. The challenge begins when the build starts and ends with the final report. The brief and the plan are not in this time.
6. A miss gets its line when the work is corrected: a fix run, a corrected card, an added spell, a changed requirement, or a true finding of an audit or a test. A small correction, such as a renamed file, is not a miss.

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
6. The user asks for the backlog: show a table, the highest level first. The user takes an entry: first check that it is still true, because the code may have changed. Then start `fix-with-magic`, or `write-brief` for bigger work.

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

### Spell report

In the chat, after each spell.

1. Works now: one or two sentences.
2. Changes: each part with what, why and how it helps. Behaviour as "was" and "now". Then the interfaces and tests that were added, changed or removed.
3. Commits: subjects.
4. Found on the way: bugs, and ideas with their id.
5. Decided without you.
6. Needs you: questions with lettered options.
7. Next: the next spell.

### Stage report

In the chat and in `reports/`, after each stage.

1. Summary
2. Requirements: each one in full, and if it is done
3. How it works now: a small diagram
4. Commits: subjects
5. Changes: as in the spell report, for the whole stage
6. Found on the way
7. Decided by you
8. Decided without you
9. How to check by hand
10. Needs you
11. Look at first: the most important places, with file and line
12. Next stage
13. Comments added: each new code comment, and why it is needed

A small fix ends with this report, only in the chat, plus the result of its audit.

### How to check by hand

One check per visible change:
- Open: a full link to the exact page, for the checkout or worktree that holds the change. Build it from `APP-URL`. For a component, a link to its story from `APP-STORYBOOK`.
- Prepare: the user role and the data that is needed. Name a real record from the local data, for example "order 47", not "an order".
- Steps: numbered, with the names seen on the screen.
- You should see: the result. Before this change: the old result.

Test each link before you show it. If a program is not running, give the command that starts it. If a check by hand is not possible, say why, and name the test that proves the change.

### Final report

In the chat and in `reports/`, at the end of a challenge.

1. Summary. Its last lines are the numbers: spells planned and built, fix runs, time from start to end, working time, tokens, and the spell that cost the most
2. Requirements: each one with its proof (test and result)
3. Must keep working: each one with its proof
4. How it works now: a diagram
5. Differences from the plan, and why: the list Missed, grouped by where each miss should be caught
6. Audits: what was found and what was done
7. Open items: problems left, and ideas with their decision
8. How to check by hand
9. Needs you
