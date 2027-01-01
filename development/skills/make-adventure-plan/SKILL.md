---
name: make-adventure-plan
description: "Turn an agreed brief into a plan: read the code, settle how to build it with the user, and split the work into missions (parts of the task) and battle cards (one piece of code each). Also changes a plan while it is being built. Use after write-brief, or when a running plan needs new cards or a correction. Not for a task without a brief, small fixes (start-side-quest) or code."
---

# Make an adventure plan

The result is `plan.md` in the task folder (`task-records.md`, in this folder). It says how to build what the brief asks for, and in which order. No code is changed.

The main session does the work. When the user asks to run it in an agent, start `archmage` for steps 1 to 3 with the path of the brief. Then ask the user about each decision marked "not confirmed", and go on with step 4.

## 1. Read

1. Read the brief. No brief, or an open question in it: use `write-brief` first. A plan is already there: say so, and ask if you continue it. Add the row Plan to `status.md`, with its `Began` (`task-records.md`, Status).
2. Read the code that the brief names, everything that uses it, and one similar feature. Open the files with the Read tool, because project rules load only then.

## 2. Choose the way

1. Write the plan down to Decisions, as far as you know it.
2. More than one sensible way: ask with the skill `clear-the-fog`. Each answer becomes a decision. A choice you made without the user is a decision too, marked "without the user".
3. An answer changes a requirement: correct the brief, and let the user agree to it again.

## 3. Split the work

1. Split the task into missions by the rules of Missions, below. List each with its goal and what it covers. Together they cover every requirement, edge case and kept behaviour of the brief. A requirement that needs two missions belongs to the one that finishes it.
2. Order: what others need comes first, such as contracts, table changes and a refactor that makes the work easier. New UI is built early with its stories, because the user decides on the look before the rest depends on it.
3. Write the cards of the first two missions. Later ones wait, because a card written far ahead gets old. A mission that depends on something only the build can show stays without cards, and says why.
4. An end-to-end test is not in a card: `oracle` writes it at the end of the mission.
5. A battle is one complete step for one coder, with 1 to 3 commits. Do not make it too small: each battle is a handover. More than about two results under Done when: split it.
6. A screen under Must keep working without a test gets one small test in a card: it opens for this case.

### Missions

A mission is a part of the adventure that can be reviewed and released alone. It has its own branch and pull request, and the full tests and the audits run at its end.

One mission is the default. Make another one only for one of these reasons, and name it in the plan:
- a part must be live before the next one can be built or released, such as a database change in steps;
- the user wants to release a part earlier;
- the change is too big for one review, and it has a natural border.

"It can be split" is not a reason. Each mission more costs one more round of full tests and audits.

Each mission is ready for production when it ends:
- everything that worked still works, and users see nothing half finished;
- what makes the feature visible, such as a link or a button, comes last;
- tables and APIs first get the new part, and lose the old one only when no running code uses it (`database.md`, Deploys without downtime);
- a switch that hides an unfinished part is used only when no order works, and the user agreed.

## 4. Check

1. Start `sentinel` with the checklist `plan`, the paths of the brief and the plan, and the missions that have new cards.
2. Correct the plan. A finding of level 4 or 5: check again with a new agent.
3. Round 3 still finds one: show it to the user, who decides between another round and a different way.

## 5. Agree

1. No decision is left "not confirmed".
2. Show how it will work, the decisions, what is new and why, the table changes, the missions with their battle titles, and the path of the plan.
3. The user agrees: write `Ended` of the plan, and commit the task folder in the repository behind `ai_tools`. Say that the build starts in a new session. Then stop.

## While the plan is being built

The main session makes these changes, and commits the task folder after each.

- **Next cards.** Missions without cards are left, and the last one with cards starts: start `archmage` in the background to write the cards of the next mission, with the paths of the brief and the plan. Then do step 4 for them, show them to the user, and go on without waiting. Wait only for a real choice, a changed requirement, a table change or a change in the list of missions.
- **Before a mission starts**, compare its cards with the code. Correct a small difference, such as a renamed file, without asking.
- **A battle that has not started**: correct its card. A battle that has started or is done keeps its card: add a new battle, or a new mission when the mission is done. Exception: a restart (`start-adventure`, Restart) corrects the card.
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
## Missions
### M1. <title>
Goal: <one sentence>
Why its own mission: <one of the three reasons; leave it out when there is only one mission>
Needs live first: <mission, or leave it out>
Covers:
- R1 <title>
Cards: <ready, or later and why>
```

The ids of decisions go on from the brief.

## The card

Steps say what to do in words, never in code. The coder gets the card with the full text of each named id, and the Data section when tables change.

```
#### M1.1. <what will work>
Coder: <wizard-frontend, wizard-backend or dwarf-database>
At the same time as: <battle in another project that needs nothing from this one>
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
