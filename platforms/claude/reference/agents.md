# Agents

The practices for subagents and parallel work that the flow takes from the Claude docs, and what each changes in the flow.

Sources, read 2026-12-27:
- S1: https://code.claude.com/docs/en/sub-agents
- S2: https://code.claude.com/docs/en/agents
- S3: https://code.claude.com/docs/en/agent-teams
- S4: https://code.claude.com/docs/en/workflows

## What a subagent gets

- At start: its own file as the system prompt, the task prompt, `~/.claude/CLAUDE.md` and every rule file, a git status snapshot, and the skills listed in `skills:` (S1).
- Not: the conversation that started it, or skills loaded there (S1).
- It can never ask the user: the ask-the-user tool is always removed from subagents (S1).
- Only its final answer returns to the caller; its tool output stays in its own context (S1).

## Practices we take

1. **One job per agent, a short tool list, a model per agent, skills preloaded with `skills:`** (S1). The old agents already do this.

## Practices we leave out

1. **Agent teams** (S3): experimental and off by default; two teammates that edit one file overwrite each other; more tokens than one session. The flow runs its steps one after another on the same files.
2. **Workflows** (S4): a script that runs dozens of agents, for large sweeps such as a migration of many files. No such task now.
3. **`isolation: worktree`** (S1): the agent's copy of the repository starts from the default branch, not from the task branch. Not used now. If parallel coders are ever needed, the plan creates the copies from the task branch.
4. **Agent memory, `effort` per agent, resuming an agent with SendMessage** (S1): no problem seen that they would solve.
