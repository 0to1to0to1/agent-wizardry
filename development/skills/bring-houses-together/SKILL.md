---
name: bring-houses-together
description: "Bring a branch up to date with its base branch: rebase it, resolve the git conflicts, and check that the change still works with the new code of the base, also when there was no conflict. Works in any repository. Use when the user asks to rebase a branch, when a branch conflicts with its base, or when a merge or rebase stopped on conflicts. Not for cleaning up history."
argument-hint: "[base branch]"
---

# Bring a branch up to date with its base

Runs in the main session. Never pushes.

## 1. Plan

1. Run `git fetch`. The base is the argument, else the base of the pull request, else ask.
2. Rebase, also when the branch is already pushed. Merge only when the user asks for it.
3. Find the conflicts with a trial that changes nothing: `git merge-tree --write-tree origin/<base> HEAD`. A rebase applies the commits one by one, so it can stop at more places.
4. Show the plan and wait for the OK: each file with a conflict, what each side changed, the fix. No conflict: say so, and what step 3 will check.
5. Ask first when:
   - the remote branch has commits of someone else, or commits that are missing here: a force push could delete them;
   - there are uncommitted changes.

A merge or rebase already stopped on conflicts: do not start a new one. Show the plan for its conflicts, then go on with step 2.

## 2. Resolve

1. Make the backup branch (`engineering.md`, Git), then start.
2. Before each fix, read why each side made its change: its commit and the code around it.
3. Fix each conflict by hand. Never take one side for a whole file, except a lockfile or a generated file: generate it again.
4. Write a note for each conflict: what each side changed, the fix, the reason, the test that covers it.
5. Stop and ask when a fix would remove or weaken something that came from the base.
6. Go on with `git -c core.editor=true rebase --continue`.

## 3. Check

Always do this step, also when there was no conflict: git joins lines, it does not know if the code still works.

1. Compare each note with git's own record: `git range-diff origin/<base> <backup> HEAD`, or `git diff` for an open merge. A changed commit without a note, or a note that differs, is a mistake: correct it.
2. Search for conflict markers that were left.
3. Read what the base changed since the branch left it: `git diff $(git merge-base <backup> origin/<base>) origin/<base>`. Large: start from the files of the branch and the code they use. Look for:
   - something the branch uses that the base renamed, moved, removed or made behave differently: a function, type, table, setting, test data or package;
   - new code in the base that uses what the branch changed, and still expects the old way;
   - a new rule or pattern in the base that the branch must follow too, such as a permission check on every route;
   - the same thing built on both sides. For each function, component, type, endpoint and test that the branch adds, search what the base added since the branch left it, by what it does and not only by its name. If the base has one that does the same, propose to reuse it and to delete the branch's own. Name what differs.
4. Install the packages again when the lockfile changed. Run `CHECK-FINAL` against the base, and `DB-MIGRATION-PROOF` when the branch has a migration. A project without these commands: run its own lint, type check, tests and build. Also run the tests of the code found in point 3. A check that could not run is named, with the reason.
5. Check the behaviour, because passing tests do not prove it:
   - list what the branch does for a user, from its commits and the pull request. Example: "the order page shows the total";
   - follow each behaviour through the new code, from its start to its result, and compare it with the backup branch;
   - run each behaviour that could have changed: a conflict was fixed in its code, or the base changed code or data it uses. A test is enough only when it checks the real result with the real code. Otherwise call the function or the API with a concrete input, or use the skill `check-live-picture` for a screen. Leave no test data or script behind.
6. A failure: find out if it comes from the rebase or was there before. Do not fix it silently: a fix is a new commit, after the user's OK.

## 4. Report

1. The first line: is it done, does the change still work, how many conflicts, what failed or did not run.
2. The conflicts in one table: file and line, what each side changed, the fix and why, the test.
3. The behaviours in one table: the behaviour, before, now, and how it was checked: run (the input and the result), test (its name) or read. One that had to run but could not is "Unknown", never "works".
4. What the base changed that touches this branch: the place, the effect, and what is needed. Nothing: say what was checked.
5. Branches that are built on this one and need the same rebase.
6. The undo: `git reset --hard <backup>`.
7. For a pushed branch, the command the user runs:
   `git push --force-with-lease=<branch>:<remote commit from step 1> origin <branch>`
   It refuses to push when someone changed the remote branch in the meantime. When something failed, say so next to the command.

An open merge: wait for the user's OK, then `git -c core.editor=true merge --continue`.
