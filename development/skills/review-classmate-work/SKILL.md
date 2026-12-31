---
name: review-classmate-work
description: "Review a teammate's pull request: what it is about and where to start reading, whether it works, proven bugs, security, team rules and the user's own rules apart, and improvements with a real gain. Use when the user asks to review, check or investigate someone else's pull request, also again after new commits. Not for comments on the user's own pull request or for our own unmerged work."
---

# Review a teammate's pull request

The main session does steps 1, 3 and 4. The agent `lupin` does step 2. Never post to GitHub, and never change the pull request.

## 1. Prepare

1. Read the pull request with `gh pr view`: title, description, base branch, last commit, files. Fetch its last commit and its base branch. From here on use the commit hashes, because a branch can move.
2. The intent is the description, or the ticket text if the user gave it. Do not ask for it.
3. Find the user's own open pull requests that change the same files.
4. Look for `ai_tools/library/reviews/<number>.md`:
   - no file: a first review. Start two `lupin` agents at the same time with the same task. Neither knows of the other;
   - a file: start one `lupin`, with the saved findings and the last reviewed commit. The branch was rebased: compare the two versions with `git range-diff`;
   - a change of a few lines: one `lupin` is enough.
5. Give each agent the number, both commits and the intent. Do not mention comments that are already on the pull request.

## 2. Review

1. Read the change with `git diff <base>...<head>`, and files as `git show <head>:<path>`. The checkout holds another branch.
2. The description is a claim: check it in the code.
3. Read the rules first:
   - team rules: `AGENTS.md` and the team skills it names for these files, from the base commit;
   - the user's rules: the global rules, and the files in `.claude/rules/` whose `paths:` match the changed files.
4. Go through the checklists `requirements`, `code`, `over-engineering`, `tests` and `security` in the folder of the skill `examine-work`. What was agreed is the intent.
5. Follow each changed function, type, route and table to every place that uses it.
6. Prove each finding (see Proof). Leave out what lint, the type check or the formatter reports.
7. A second review: say for each saved finding that is still open if it is fixed, and look for new mistakes only in the new commits.
8. Return the sections of step 4, all improvements, and for each finding its proof.

### Proof

Report a bug or a security problem only when all four are true:

1. Start: a real person or program can start it: a screen, a route, a job or a webhook. Name it.
2. Path: you read each step from there to the wrong line, with file and line. A guess from a name is no proof.
3. Nothing stops it: you looked for a check, a type, a database rule or a test that prevents it, and found none.
4. Result: with a concrete input you can say what goes wrong, and what happened before the change.

One point is false: drop the finding. One point cannot be decided by reading: return it as "needs a run", with the test that would decide it.

## 3. Join

1. Found by both agents: show it once. Found by one: show it when its proof is complete. They disagree: read the code and decide.
2. "Needs a run": make a worktree with `ai-worktree review-<number> --from <head>`, write the small test there, run it, then delete the test, the worktree and its branch. Still open: show it only at level 4 or 5, as "not proven", with the open question.
3. Now read the comments on the pull request. Mark each finding "new" or "already said by <name>". Name a comment that is wrong, and why.
4. A bug that an open pull request of the user already fixes gets one line with its link.
5. Save `ai_tools/library/reviews/<number>.md`: the link, the last reviewed commit, and one line per finding: id, place, level, and open, fixed or dropped. Commit it in the repository behind `ai_tools`.

## 4. Show

The first line is the verdict: ready to merge or not, the number of bugs, and whether there are security problems. Then six sections. An empty section is one short line. A finding has the id `<section>.<n>`, which stays the same in later reviews.

1. **What it is about**: the problem, the solution, the riskiest part. Start point: the file to open first and why, then 2 to 5 more in reading order.
2. **Does it work**: a table with the behaviour before and now, and the file. Then what the description says but the code does not do, and which behaviour has no test.
3. **Bugs**: what goes wrong, the place, the level, the steps to repeat it, expected and actual. A bug that is older than the pull request is marked "old", and shown only from level 4.
4. **Security**: the same form. None: say what was checked.
5. **Rules and readability**, two lists that are never mixed:
   - Team rules, must be followed: the place, the rule with its text, the level.
   - Your rules, only recommendations: the place and the rule, no level. They never change the verdict. Leave out one that conflicts with a team rule.
   - A rule that is in both: only in the team list.
6. **Improvements**: only with a named gain: what gets better, and for whom. Show the best 3 and the total number.

On request: the proof of a finding, a draft comment for the author, the other improvements. The user drops a finding: mark it in the saved file.
