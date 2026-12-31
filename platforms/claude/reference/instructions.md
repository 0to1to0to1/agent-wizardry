# Instruction loading

How Claude Code loads instruction files, the practices the flow takes, and what each changes in the flow.

Sources, read 2026-12-27:
- M1: https://code.claude.com/docs/en/memory
- M2: https://code.claude.com/docs/en/claude-directory
- M3: https://code.claude.com/docs/en/large-codebases
- M4: https://code.claude.com/docs/en/output-styles

## How it loads

- At start: `~/.claude/CLAUDE.md`, every file in `~/.claude/rules/` (searched in subfolders too), the project's `CLAUDE.md` and its parents, and the project rules without a `paths:` header. Files are joined, not overridden; user rules come before project rules (M1).
- A rule with a `paths:` header loads when Claude reads or edits a matching file. Not when a shell command changes the file (M1).
- `AGENTS.md` is read only when no `CLAUDE.md` exists in the project (M1).
- A rule in the project's `.claude/rules/` that is a link to a file outside the working folder loads only after the user approves external imports, and then only if it has no `paths:` header (M1). Links inside `~/.claude/rules/` load without approval.
- Check what loaded: `/context all`, list "Memory files" (M1).

## Practices we take

1. **A team `AGENTS.md` is hidden in the user settings**, so it is a choice and the same in every checkout: the built-in AGENTS.md plugin is set to read only `CLAUDE.md` (`"instructionFiles": "claude-md"`).
   - Changes: none. The project's hidden list names only skills.
2. **Each instruction file stays under 200 lines** (M1). Ours already do.

## Practices we leave out

1. **Output styles** (M4): they do not reach subagents; the base behaviour in `CLAUDE.md` reaches both.
2. **`claudeMdExcludes`** (M1, M3): no team `CLAUDE.md` or team rule needs hiding now. It is the tool if one does.
3. **`@` imports, HTML comments for maintainer notes, read deny rules for generated code, sparse worktrees** (M1, M3): no problem seen that they would solve.
