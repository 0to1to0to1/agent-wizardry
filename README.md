# Agent Wizardry

A Claude Code plugin that takes a task from a ticket to tested, checked code. Agents do the work. You make the decisions.

It is built around three ideas:

- **Ask first.** The flow asks you questions until nothing is assumed, and only then writes a plan.
- **Prove it.** Each claim names its source, each fix starts with a failing test, and the agent that checks the work did not write it.
- **Change only what the task needs.** Other ideas are named at the end, and you decide about them.

## The story

You are at Hogwarts. Agents are wizards and students, skills are what they do.

| Word | Meaning |
|---|---|
| year | one big task with a brief and a plan |
| term | a part of a year that gives one result |
| homework | one piece of code by one student, with its tests |
| small task | one fix or change without a plan |
| library | what a project remembers: lessons, exceptions, the backlog |

## How a task runs

```mermaid
flowchart TD
    T[Ticket, bug or idea] --> S{Needs a plan?}
    S -- no --> D["do-small-task: card, code, one audit, report"]
    S -- yes --> B["write-brief: what must be true at the end"]
    B --> P["make-plan: terms and homework cards"]
    P --> Y["start-year: students write the code"]
    Y --> C[Checks and audits after each term]
    C --> F["Final audits, tests from the brief, final report"]
    C -. next term .-> Y
```

You agree to the brief and to the plan before any code is written. During the build you get a report after each term.

## Install

You need Claude Code, `git` and Node 24.2 or newer. Optional: `gh` for the skills that read pull requests, and `playwright-cli` for the look at the running app. It is built and tested on macOS only.

In Claude Code:

```
/plugin marketplace add 0to1to0to1/agent-wizardry
/plugin install agent-wizardry@agent-wizardry
```

Start a new session in your repository, and set it up once:

```
/enter-hogwarts
```

It checks the programs, asks for the commands of your project, and shows the permissions it suggests. Your project settings and tasks stay in a folder outside the repository (`~/.agent-wizardry/projects`), and your team sees no change in git.

Check that it works: `ai-install --check` in Claude Code shows only `OK`, and the question "What does engineering.md say about force push?" gets the answer "Never force push".

Then start with something small:

```
/do-small-task The total is negative when the discount is 10 percent
```

If another plugin has a skill with the same name, write the full name, such as `/agent-wizardry:do-small-task`.

## Skills

| Skill | What it does |
|---|---|
| **Think and plan** | |
| `sort-thoughts` | Asks you about an idea, one question at a time, until it is clear |
| `write-brief` | Turns a ticket into a brief: what must be true when the task is done |
| `make-plan` | Turns the brief into terms and homework cards |
| **Build** | |
| `do-small-task` | Does one small fix or change without a plan |
| `start-year` | Builds an agreed plan |
| `do-homework` | Writes the code of one homework, tests first |
| `cross-forbidden-forest` | Makes a database change, and tests the migration on a temporary database |
| `bring-houses-together` | Rebases a branch, and checks that it still works with the new code |
| **Check** | |
| `examine-work` | Checks finished work with fresh eyes: requirements, code, tests, security and more |
| `test-by-secret-map` | Tests a year from its brief only, without knowing the code |
| `check-live-picture` | Looks at the running app in a real browser |
| **Work with pull requests** | |
| `review-classmate-work` | Reviews a teammate's pull request |
| `weigh-advice` | Checks if the comments on your pull request are right, and drafts the answers |
| `inscribe-lesson` | Finds lessons in review comments, and keeps those you pick |
| **Learn and set up** | |
| `take-lesson` | Saves a topic, prepares a note, and later discusses it with you |
| `enter-hogwarts` | Sets up a repository, or updates its setup |

## Agents

The skills start them. You do not need to call them yourself.

| Agent | Job | Model |
|---|---|---|
| `student-hero` | Leads the build of a plan: `claude --agent student-hero` | Opus |
| `dumbledore` | Writes the brief or the plan when you want it done without you | Opus |
| `student-frontend`, `student-backend`, `student-database` | Write the code | Sonnet |
| `moody` | Checks a small part of the work | Sonnet |
| `snape` | Checks a plan, and the whole branch against its requirements | Opus |
| `mcgonagall` | Checks the code, tests and security of the whole branch | Opus |
| `weasley-twins` | Test the app from the brief only | Sonnet |
| `lupin` | Reviews a teammate's pull request | Opus |
| `sirius` | Checks the comments on your pull request | Opus |
| `madam-pince` | Collects lessons from review comments | Sonnet |

## Rules and guard

**Rules** tell the agents how to work: engineering, testing, frontend, React, backend, database, how to check a claim, and the form of an answer. The plugin loads them at the start of every session and of its agents, in all your projects. Read them in [`development/rules`](development/rules).

**The guard** is a script that runs before each command and each edit. It blocks:

- a force push, and skipping the git hooks;
- a commit without a list of files, or with a message that does not follow Conventional Commits;
- a rebase or squash without a backup branch;
- edits by an agent outside its own area ([the table](guard/agents.md)).

The guard prevents mistakes. It does not protect against someone who wants to get around it.

## Good to know

- The rules are about 32,000 characters. They use part of the context in every session and in every agent.
- Answers have a fixed form: the conclusion first, then topics, and one question at a time.
- A year uses many agents. Try a small task first, to see what it costs you.
- The guard and the rules hold in all your projects. Turn everything off with `/plugin disable agent-wizardry@agent-wizardry`.

## For developers

```
npm install --prefix checks
node --test '**/tests/*.test.mjs'
claude --plugin-dir .
```

| Folder | Holds |
|---|---|
| `development/` | rules, skills, and the names of the project values |
| `platforms/claude/` | agents, hooks and install scripts for Claude Code |
| `guard/` | the checks before commands and edits |
| `engine/` | shared code of the scripts |
| `checks/` | optional lint, type and duplication checks for changed lines |
| `skeleton/` | what a new project folder starts with |

## Thanks

- [ponytail](https://github.com/DietrichGebert/ponytail) inspired the rules about small changes, and the way the plugin loads its rules.
- [mattpocock/skills](https://github.com/mattpocock/skills) inspired the interview with one question at a time.

This is a fan-made project. It is not connected with or approved by the owners of Harry Potter.

## Licence

[MIT](LICENSE)
