# First day: a repository without a project folder

A project folder holds what the flow knows about one repository: its commands, rules, tasks and library. It lies outside the repository, so the team files stay unchanged.

Ask one question at a time. Change nothing outside the project folder before the OK of step 5.

1. **Programs.** Check each one with `command -v`, and Node with `node --version`. Name what is missing and what does not work without it:

   | Program | Needed for |
   |---|---|
   | `git`, `node` 24.2 or newer | everything; stop when one is missing or too old |
   | `gh`, logged in (`gh auth status`) | the skills that read pull requests |
   | `playwright-cli` | the look at the running app |
   | `lsof` | stopping the programs of a worktree |

2. **Project folder.** All projects are in `$AGENT_WIZARDRY_PROJECTS`, else in `~/.agent-wizardry/projects`. Propose a short name for this one. After the OK copy `${CLAUDE_PLUGIN_ROOT}/skeleton/project/` to `<all projects>/<name>/`, and make it a git repository without a remote.
3. **Values.** Read the repository first (package file, build files, readme, the names in example env files), then propose and let the user confirm:
   - `project.md`: the exact output of `git remote get-url origin`. There is no `origin`: stop and say so, because `ai-install` finds the project by this address.
   - `variables.md`: the names and their meaning are in `${CLAUDE_PLUGIN_ROOT}/development/variables.contract.md`. Run each command once before you write it down. A name that is not required and has no command gets no row. For `APP-URL` write the env file and the name of its variable; never open or show the env file. The project has no app to open: leave the row out, and tell the user that the check in step 6 names it.
   - `instructions.md`: only what Claude cannot see in the code.
4. **Team files.** `git ls-files CLAUDE.md .claude`: the team has its own `CLAUDE.md`: it stays, and `ai-install` shows a `CONFLICT` for it. Then our `instructions.md` is not loaded, so put what matters into a file in `rules/` of the project folder.
5. **Permissions.** Show these lines for `~/.claude/settings.json`, and say what each does. Add only the ones the user wants, and keep everything that is already in the file:
   - `permissions.additionalDirectories`: the folder of all projects, so that Claude may write tasks there;
   - `permissions.deny`: `Read(./.env)`, `Read(./.env.*)`, `Read(./**/*.key)`, `Read(./**/*.pem)`, `Read(~/.ssh/**)`, so that Claude does not open secrets with its read tool. A shell command can still read them.
6. **Check.** `node ${CLAUDE_PLUGIN_ROOT}/engine/check-variables.mjs --project <project folder>`, and correct what it names. Then go on with step 2 of `SKILL.md`. At the end, commit the project folder.
