# Hooks and sandboxing

The practices for hooks and sandboxing that the flow takes from the Claude docs, and what each changes in the flow.

Sources, read 2026-12-27:
- H1: https://code.claude.com/docs/en/hooks
- H2: https://code.claude.com/docs/en/hooks-guide
- H3: https://code.claude.com/docs/en/sandboxing (with its setup, reference and troubleshooting pages)

## How a hook blocks

- A hook blocks only with exit code 2 or a `deny` answer. A crash (any other exit code) or a timeout lets the action go on, unless the hook entry sets `onFailure: "block"` (H1).
- Hooks from settings also run for the tool calls of subagents; `agent_type` in the input names the agent (H1).
- Commands that a skill injects with `` !`command` `` do not trigger `PreToolUse`; only `PreSkillShellCommand` sees them (H1).

## Practices we take

1. **The guard fails closed.** Its hook entry sets `onFailure: "block"`, so a crashed or timed-out guard blocks the command instead of letting it through.
   - Changes: one setting in the Claude adapter.

## Practices we leave out

1. **Sandboxing** (H3): it "isn't a security boundary", and git over SSH, `gh`, docker and some git writes fail inside it. Permission rules and the guard cover what the flow needs.
2. **Stop hooks that check the work, prompt and agent hooks, notifications, context added back after a compaction** (H1, H2): no problem seen that they would solve.
3. **A guard hook on `PreSkillShellCommand`** (H1): no skill injects a command, so it would watch nothing. Add it if a skill injects a command that writes.
