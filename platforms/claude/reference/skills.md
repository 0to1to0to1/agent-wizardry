# Skills

The practices for skills that the flow takes from the Claude docs, and what each changes in the flow.

Sources, read 2026-12-27:
- S1: https://code.claude.com/docs/en/skills
- S2: https://code.claude.com/docs/en/plugin-evals
- S3: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- S4: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices

## How it works

- A skill with `disable-model-invocation: true` starts only by hand. Another skill cannot start it, and an agent cannot preload it (S1).
- `claude plugin eval`, which runs saved test cases for skills, works only for a plugin (S2).

## Practices we take

1. **Description.** Third person. It says what the skill does and when to use it, with the main use case first. At most 1,024 characters (S3, S4; Claude Code truncates at 1,536, S1). The description is the only part of a skill that is always in context, so it decides when the skill loads.
2. **Size and order.** The body of `SKILL.md` stays under 500 lines (S1, S4). Extra detail goes into files linked directly from `SKILL.md`, never through a chain of links (S4). Key steps come first: after a compaction, Claude Code keeps only the first 5,000 tokens of each skill that was used (S1).
   - Changes: each reused flow skill is checked for this.
3. **Rules that must always hold go in a hook, not in a skill** (S1).
   - Changes: none now. Commands injected into a skill with `` !`command` `` do not trigger `PreToolUse` hooks (S1), so the guard does not see them; no skill has such a command (searched 2026-12-27).
4. **Scripts and injected context.** A skill names its own scripts with `${CLAUDE_SKILL_DIR}`, so the path works wherever the skill is linked, and lists them in `allowed-tools`, so they run without a prompt (S1). A skill may inject the output of a command that only reads, such as the current branch, with `` !`command` ``. A failing injected command stops the whole skill (S1).
   - Changes: skills stop telling Claude to run read-only commands it can get by injection.
5. **Skills from others.** Use skills only from trusted sources, and check every file they bundle; skills that fetch URLs need extra care (S3). Team skills in a checkout load into our sessions.
   - Changes: the project's hidden list can hide team skills we have not reviewed. The installer turns them off with `skillOverrides` in `.claude/settings.local.json` (S1).
6. **Writing the text.** See the note on writing instructions; the skill-writing advice of S4 is kept there.
