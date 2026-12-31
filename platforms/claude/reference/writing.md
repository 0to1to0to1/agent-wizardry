# Writing instructions

How the flow writes its instruction files: rules, skills, agents and `CLAUDE.md`.

Sources, read 2026-12-27:
- W1: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- S4: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- C3: https://code.claude.com/docs/en/best-practices

## Practices we take

1. **Add only what Claude cannot find by reading the code** (S4, C3). Leave out file layouts and anything the codebase shows.
2. **Say why when the reason is not obvious** (W1: "Claude can generalize from the explanation"). Example: "…read aloud by a text-to-speech engine, so never use ellipses", not "NEVER use ellipses".
3. **Say what to do, not only what to avoid** (W1). Keep "never" for real bans.
4. **Normal words, no emphasis**: no IMPORTANT, MUST or ALL CAPS, because they make Claude over-apply a rule (W1, C3).
5. **One default plus one exception**, not a list of options (S4).
6. **One term per thing** throughout a file (S4).
7. **Numbered steps when the order matters**; a check, fix and repeat loop for checks (W1, S4).
8. **Examples are short and concrete**, and cover the edge cases (W1, S4).
9. **Ask for short answers explicitly**: on Opus 5 a lower effort does not reliably shorten them (W1).

## Practices we leave out

1. **Removing self-check lines** (W1 advises it for Opus 5). The base behaviour keeps "check the answer against what I asked": it checks the answer against the request, which the model's own verification does not cover. Revisit if over-checking shows up.
2. **XML tags, long-document order, prefill, thinking settings** (W1): written for API prompts, not for Markdown instruction files.
3. **Sample prompt blocks for over-engineering, guessing, reversibility and test-gaming** (W1): the development rules and the base behaviour already cover them.
