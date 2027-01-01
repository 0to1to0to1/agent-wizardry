---
name: enter-wizard-world
description: "Set up the AI flow in a repository for the first time, or update a checkout to the latest settings: show what is out of date, run ai-install, and check the result. Use when a repository has no setup yet, after project rules, variables or hidden skills were changed, added or deleted, when a checkout has an old rule, or when the user asks if a checkout is up to date. Not for changing the settings themselves."
argument-hint: "[path of the checkout]"
---

# Set up or update a checkout

Runs in the main session. The checkout is the argument, else the current one. Run each command at its top folder (`git rev-parse --show-toplevel`).

1. **Not installed yet.** There is no link `ai_tools`: say that this is a first install, and wait for the OK after step 2. When `ai-install --check` finds no project with this repository, or no folder of all projects, do `first-day.md` in this folder first.
2. **Look.** Run `ai-install --check`. It changes nothing. Show only the lines that are not `OK`; when all are `OK`, say that the setup is up to date, and stop.
3. **Ask only when something is lost.** `EXTRA` lines will be removed: name them and wait for the OK. `MISSING` and `STALE` need no question.
4. **Run** `ai-install`, then `ai-install --check` again.
5. **Report** what was created, updated and removed, and what is still not `OK`:
   - `CHANGED`: this copy was edited in the checkout. Show the difference to its source in `ai_tools/`, and ask: move the edit to the source, or drop it;
   - `CONFLICT`: something else is in the way. Name it and leave it alone, it can be a team file;
   - `CLASH`: a personal skill hides a team skill with the same name. Name both.

   A new rule needs a restart of the open sessions in this checkout.
