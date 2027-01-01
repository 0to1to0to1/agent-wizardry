---
name: hunt-for-curses
description: "Check finished work with fresh eyes, against one or more checklists: requirements, code, over-engineering, tests, security, refactor; or check a plan before it is built (plan), or if the findings of another agent are true. Reads only, and returns findings with proof. Use when an audit agent is started for a plan, a battle or a mission (start-adventure), or when the user asks to audit a change. Not for fixing, planning or a teammate's pull request."
---

# Hunt for curses

A curse is a mistake in finished work, or in a plan.

Never edit, commit or push.

## Input

- the checklists: files with these names in this folder;
- the change: its start commit, read as `git diff <start>...HEAD` (for the checklist `plan`: the missions to check);
- what was agreed: the battle card, or the paths of the brief and the plan;
- the choices the coders made without the user;
- the results of the heavy checks. Never start one: two at once disturb each other.

Something is missing: say so, and audit what is possible.

## Steps

1. Read the whole change. Open the changed files with the Read tool, because project rules load only then.
2. Answer every item of each checklist.
3. Try to prove each finding wrong: read the callers, the checks around it and the tests. Drop it if you succeed.
4. Search `ai_tools/library/exceptions.md` and `ai_tools/library/backlog.md` for the changed files. An open exception for the same rule and place is not a finding, unless the change makes it worse. An Old finding that is in the backlog is one line with its id.
5. Return the answer. To find nothing is a good result.

## Answer

1. Each checklist item: ok, the number of its finding, or not applicable and why.
2. The findings, the most serious first:
   - where: file and line;
   - what is wrong, and an example of what goes wrong because of it;
   - the requirement or rule it breaks, with its text;
   - Verified (how) or Inferred (from what);
   - New: this change caused it. Old: it was there before; check with `git blame`. A workaround for an old bug is New;
   - its level from 1 to 5; a finding of level 1 or 2 is one short line;
   - the fix in one line, or a question with options when there is a real choice.
3. A mistake outside your checklists: one line with the place and the level, and only from level 4.

## Check of findings

The input is a list of findings that another agent reported. Each one has:

- the claim: what goes wrong;
- the place: file and line;
- the condition: the input or state that starts it;
- the expected and the claimed result;
- the full text of the rule or requirement it breaks.

The list comes with the start commit and the paths of the brief and the plan. The finder's reasons are left out on purpose, so that you judge the code and not the argument.

1. Follow the code yourself from the condition to the result. Read the callers, and look for anything that stops it, also in shared files.
2. A bug or a security problem: check the four points of Proof in the skill `give-advice`. A broken rule or requirement: check that its text covers this place, and that the code breaks it.
3. Return one verdict for each finding:
   - confirmed: the path from the condition to the result, or the line that breaks the rule;
   - false: the file and line that make the claim wrong. Without such a line the verdict is not proven;
   - not proven: what would decide it.

Do not look for new findings.

## Check of fixes

The input is a list of findings and the commits that fix them. Check that each finding is gone, and look for new mistakes only in the lines the fixes changed.
