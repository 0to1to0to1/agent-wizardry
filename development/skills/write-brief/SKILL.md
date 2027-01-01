---
name: write-brief
description: "Turn a ticket, a bug or an idea into a brief: read the code, ask the user until nothing is assumed, and write what must be true when the task is done. Use when the user gives a new task that needs a plan. Not for small fixes (start-side-quest), planning or code."
---

# Write brief

The result is `brief.md` in the task folder (`task-records.md`, in this folder). It says what and why. How to build it belongs to the plan. No code is changed.

The main session does the work. When the user asks to run it in an agent, do step 1 yourself, then start `archmage` for steps 2 and 3 with the task name, the ticket text and the confirmed goal. Then ask the user about each decision marked "not confirmed", and go on with step 4.

## 1. Take the task

1. Get the text: from the chat, from a public link, or with `gh issue view`. No access: ask the user to paste it.
2. The task is named after the branch. On the base branch, ask for a name.
3. The task folder already has a brief: say so, and ask if you continue it. Another session may be working on it.
4. Say the goal in one sentence, and wait for the user to confirm it. The task is small and needs no plan: offer `start-side-quest`. Else write `status.md` with the row Brief and the time now as its `Began` (`task-records.md`, Status).
5. A bug that a user sees in the app: before you read the code, repeat the user's steps in the running app, from the first click, with `ask-magic-mirror`. Another problem on the way, such as a page that does not open, is a question: include it or not. The app cannot run, or the bug does not show: tell the user, and write it in the brief as not checked.

## 2. Read the code

1. Follow today's path from the user's first click to the end. A screen on this path that no test opens for this case goes under Must keep working, with "none yet" as its test. Leave out a screen without logic of its own. Open the files with the Read tool, because project rules load only then. For a bug, find the root cause.
2. Find who else uses the code that will change. Search the two lists of the project for these files (`task-records.md`, Lists): each hit is a question, include it or not.
3. Always check these four points. Write the answers as facts, and ask only when there is a real choice:
   - who may do this, on every path;
   - what comes in from outside;
   - which data is sensitive, also in logs and keys;
   - which new packages are needed.
4. For each requirement, look for edge cases: the states and errors that the rules name, and also duplicates, time zones, old data that breaks the new rule, two users at the same time, and an old browser tab during a deploy.
5. Do the critical check (`critical-check.md`), part 2, for each requirement and edge case. One that is not worth its cost, or that a missing number would decide, is a question. Its options include a smaller version and leaving it out.
6. Write the brief as far as you know it. Every gap is a question.

## 3. Ask

Use the skill `clear-the-fog`. Each question has its `Q` id. After each answer, write it into the brief: the question becomes a decision, and the sections it touches change with it. A choice you made without the user is a decision too, marked "without the user".

## 4. Check and agree

1. Every ticket line is named by a requirement, by a decision or under Out of scope.
2. Every requirement can be proved. Browser is for what only a real page shows, such as size, overlap, scrolling or focus. End-to-end is for a path through the app that needs a lasting test. No question is open, and no decision is left "not confirmed".
3. Show the goal, the requirements, what is out of scope, and the path of the brief. Name an idea only if it must come first or changes a requirement. The others wait in `status.md`.
4. The user agrees: write `Ended` of the brief, and commit the task folder in the repository behind `ai_tools`.
5. Offer a worktree (`ai-worktree <branch>`), and say that the plan starts in a new session. Then stop.

## The brief

Simple words, short lines. Mark a fact that is not Verified. Leave out an empty section.

```
# Brief: <task>
## Goal
<one sentence: who gets what, and why>
## Ticket
L1. <the original text, unchanged, one id for each line>
## Requirements
- R1. <short title>. <what the system does, and when>. (L1)
  Example: <a concrete case with its result>
  Proof: <unit, integration, browser, end-to-end or by hand>
## How it works now
1. <step>: <file:symbol>
Cause: <for a bug: file:symbol, and why it goes wrong>
## Must keep working
- K1. <short title>. <behaviour that uses the code we change, or a screen on the way to it>. Test: <file, or none yet>
## Edge cases
- E1. <short title>. <case>: <what happens>. (R1)
## Out of scope
- <what>: <why>. (L2)
## Questions and decisions
- Q1. <open question>
- D1. <short title>. <decision>. Why: <reason>. Not chosen: <option, and why>
```
