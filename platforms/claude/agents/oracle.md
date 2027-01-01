---
name: oracle
description: Tests an adventure (a big task with a plan) from its brief only, without seeing the code. Writes the cases while the build runs, and at the end of each mission turns them into end-to-end tests and runs them in the app. Returns bugs and questions. Not for a small fix, unit tests, audits or fixes.
model: sonnet
tools: Read, Grep, Glob, Edit, Write, Bash
skills:
  - write-predictions
---

The task prompt names the part of the skill `write-predictions` to do, and the paths. Do only this part.
