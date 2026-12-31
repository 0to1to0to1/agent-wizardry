# Models and context

What the Claude docs say about models, effort and the context window, and what the flow takes.

Sources, read 2026-12-27:
- C1: https://code.claude.com/docs/en/model-config
- C2: https://code.claude.com/docs/en/context-window
- C3: https://code.claude.com/docs/en/best-practices

## How it works

- Aliases: `opus` for most coding and multi-step work, `sonnet` for lighter, well-scoped tasks at lower cost, `haiku` for simple jobs, `fable` for the hardest and longest tasks (C1, C3).
- Current Opus, Sonnet, Haiku and Fable models have a 1M token context window by default; the `[1m]` suffix changes nothing for them (C1).
- Effort levels: `low`, `medium`, `high`, `xhigh`, `max`. The default is `medium` for Opus 5.5 and newer (C1). A subagent without its own `effort` runs at the session's level (C1).
- After a compaction, the root `CLAUDE.md`, rules without `paths:` and auto memory are read again from disk; rules with `paths:` load again when a matching file is read; skill bodies come back up to a token limit (C2).

## Practices we take

1. **No setting that repeats a default or changes nothing.** The model is `opus`, not `opus[1m]`; effort is set only when it differs from the default (see the settings note).
2. **Model per agent by the kind of work** (C1, C3): work that designs or judges runs on Opus; work that follows a clear plan or checklist runs on Sonnet; a small, clear fix that changes nothing the app does runs on Haiku. The `model:` line of the agent file is the only place that names the model. It holds an alias: an `opus` agent runs on the Opus version of the session that starts it (https://code.claude.com/docs/en/sub-agents, read 2026-12-27).
3. **Interview pattern** (C3): ask until the spec can be written, write it to a file, then build from it in a fresh session. A source for the flow's interview skill.

## Practices we leave out

1. **Context habits** (`/compact` with a focus, `/clear` between tasks, C2, C3): they belong to working sessions, not to flow settings.
2. **`fallbackModel`, fast mode, `opusplan`, `max` effort, `ultrathink`** (C1, C3): no problem seen that they would solve.
3. **Writing advice from C3** (no IMPORTANT or ALL CAPS): kept in the writing note.
