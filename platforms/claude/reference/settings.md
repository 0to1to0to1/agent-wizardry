# Settings and permissions

How Claude Code settings and permission rules work, the practices the flow takes, and what each changes in the flow.

Sources, read 2026-12-27:
- P1: https://code.claude.com/docs/en/settings
- P2: https://code.claude.com/docs/en/settings-reference
- P3: https://code.claude.com/docs/en/permissions
- P4: https://code.claude.com/docs/en/permission-modes
- P5: https://code.claude.com/docs/en/debug-your-config

## How it works

- Precedence, highest first: managed, command line, project local, shared project, user. Lists such as permission rules are combined across files, not replaced (P1).
- Settings files are reloaded when they change; most edits apply without a restart (P1).
- Permission rules: deny first, then ask, then allow; the first match decides (P3). A hook's `allow` never overrides a deny or an ask rule (P3).
- A shell rule is a text match. `Bash(git push *)` does not stop `git -C . push origin main` (P3). Deny and ask rules also match commands inside `$(...)`, subshells and loops (P3).
- Auto mode drops broad allow rules such as `Bash(*)` while it is on (P4). It is the default mode in the terminal since 2.1.283 (P4).
- Check the result: `/status` (which files loaded), `/permissions` (rules in effect), `claude doctor` (invalid entries) (P5).

## Practices we take

1. **No AI attribution.** `"attribution": false`, so Claude Code adds no co-author trailer to commits, no generated-by line to pull requests and no session link; needs 2.1.281 (P2). It agrees with the development rules (Git: no AI co-author trailer).
2. **Settings hold only keys that take effect.**
   - Effort is set only in `modelSettings`: the top-level `effortLevel` is ignored for current models (P2).
   - No `Bash(*)` allow rule: auto mode drops it, and in the normal mode it would let every shell command run unasked.
   - A key is added only after the installed version supports it.

## Practices we leave out

1. **Sandbox auto-allow, `dontAsk` mode, `blockReadsOutsideWorkingDirectories`, `cleanupPeriodDays`** (P2, P4): no problem seen that they would solve.
