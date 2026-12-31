---
name: make-plan
description: "Turn an agreed brief into a plan: read the code, settle how to build it with the user, and split the work into terms (parts of the task) and homework cards (one piece of code each). Also changes a plan while it is being built. Use after write-brief, or when a running plan needs new cards or a correction. Not for a task without a brief, small fixes (do-small-task) or code."
---

# Make plan

The result is `plan.md` in the task folder (`task-records.md`, in this folder). It says how to build what the brief asks for, and in which order. No code is changed.

The main session does the work. When the user asks to run it in an agent, start `dumbledore` for steps 1 to 3 with the path of the brief. Then ask the user about each decision marked "not confirmed", and go on with step 4.

## 1. Read

1. Read the brief. No brief, or an open question in it: use `write-brief` first. A plan is already there: say so, and ask if you continue it.
2. Read the code that the brief names, everything that uses it, and one similar feature. Open the files with the Read tool, because project rules load only then.

## 2. Choose the way

1. Write the plan down to Decisions, as far as you know it.
2. More than one sensible way: ask with the skill `sort-thoughts`. Each answer becomes a decision. A choice you made without the user is a decision too, marked "without the user".
3. An answer changes a requirement: correct the brief, and let the user agree to it again.

## 3. Split the work

1. List all terms, each with its goal and what it covers. Together they cover every requirement, edge case and kept behaviour of the brief.
2. Order: what others need comes first, such as contracts, table changes and a refactor that makes the work easier. New UI is built early with its stories, because the user decides on the look before the rest depends on it.
3. Write the cards. Up to 4 terms: all of them. More than 4: the first 3, because a card written far ahead gets old. A term that depends on something only the build can show stays without cards, and says why.
4. An end-to-end test is not in a card: `weasley-twins` writes it at the end of the build.
5. A homework is one complete step for one coder, with 1 to 3 commits. Do not make it too small: each homework is a handover. More than about two results under Done when: split it.
6. A screen under Must keep working without a test gets one small test in a card: it opens for this case.

## 4. Check

1. Start `snape` with the checklist `plan`, the paths of the brief and the plan, and the terms that have new cards.
2. Correct the plan. A finding of level 4 or 5: check again with a new agent.
3. Round 3 still finds one: show it to the user, who decides between another round and a different way.

## 5. Agree

1. No decision is left "not confirmed".
2. Show how it will work, the decisions, what is new and why, the table changes, the terms with their homework titles, and the path of the plan.
3. The user agrees: commit the task folder in the repository behind `ai_tools`. Say that the build starts in a new session. Then stop.

## While the plan is being built

The main session makes these changes, and commits the task folder after each.

- **Next cards.** Terms without cards are left, and the term before the last one with cards starts: start `dumbledore` in the background to write the cards of the next 3, with the paths of the brief and the plan. Then do step 4 for them, show them to the user, and go on without waiting. Wait only for a real choice, a changed requirement, a table change or a change in the list of terms.
- **Before a term starts**, compare its cards with the code. Correct a small difference, such as a renamed file, without asking.
- **A homework that has not started**: correct its card. A homework that has started or is done keeps its card: add a new homework, or a new term when the term is done. Exception: a restart (`start-year`, Restart) corrects the card.
- **A wrong requirement**: the brief changes first, and the user agrees. The old id stays, marked "Dropped", with the reason.

## The plan

Simple words, short lines. Several items are a list, never a paragraph. Mark a fact that is not Verified. Leave out an empty section or line. Name a rule only in a decision that breaks or strains it.

```
# Plan: <task>
Branch: <branch>, from <base branch>
## How it will work
1. <step>: <file:symbol>
<a small diagram>
## Reused and new
| Part | Where | Reused, changed or new | Why it is needed (only for new) |
|---|---|---|---|
## Contracts
| Contract | Added, changed or removed | Signature | Used by |
|---|---|---|---|
## Data
- <table and column: type, may be empty or not>
- <relation: ON DELETE and ON UPDATE, with the reason>
- <unique rules, checks and indexes>
- <runs before or after the new app version starts>
## Decisions
- D4. <short title>. <decision>. Why: <reason>. Not chosen: <option, and why>
## Terms
### M1. <title>
Goal: <one sentence>
Covers:
- R1 <title>
Cards: <ready, or later and why>
```

The ids of decisions go on from the brief.

## The card

Steps say what to do in words, never in code. The coder gets the card with the full text of each named id, and the Data section when tables change.

```
#### M1.1. <what will work>
Coder: <student-frontend, student-backend or student-database>
At the same time as: <homework in another project that needs nothing from this one>
Why: <the problem behind it>
For:
- R1 <title>
- D4 <title>
Steps:
1. <step>
Follow: <a similar place in the code>
Used by:
- <caller of the changed code>
Files:
- <file that may change>
Done when:
- <a result that can be seen or tested>
Tests:
- <kind>: <what it proves>
Must keep working:
- K1 <title>
Commits:
- <subject>
```
