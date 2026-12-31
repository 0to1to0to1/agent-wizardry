# 🪄 Agent Wizardry

![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-7c3aed)
![Agents: 12](https://img.shields.io/badge/agents-12-2563eb)
![Skills: 16](https://img.shields.io/badge/skills-16-0d9488)
![Licence: MIT](https://img.shields.io/badge/licence-MIT-d97706)

**Coding with AI can feel like magic. The code it leaves behind should not be a mystery.**

Agent Wizardry is a plugin for Claude Code. It brings order to the work of AI agents: they ask before they build, change only what the task needs, and explain the result in plain words. You make the decisions.

## ✨ Why you may want it

### 📖 You understand what happened

Every report starts with the conclusion. Then it tells you what changed, why, how it was proved, and what was not checked. Big tasks have a brief, a plan and a status, so you always know where the work is, and you can stop today and go on tomorrow.

### 🎯 You get the fix, not a new architecture

The agents write enough code to solve the problem, and stop there. They first look for what your project already has. An idea for a bigger change is written down for you, and nobody builds it until you say yes.

### 🏰 The magic lasts

Fast code is only useful if you can still change it next year. So a fix starts with a failing test, another agent checks the work, and the rules look after the things that hurt later: clear names, one place for each business rule, no database query inside a loop, no endless list without a limit.

## 🔮 What it looks like

You say what is wrong:

> `/fix-with-magic` A cart with a 10 percent discount has a negative total

1. 🔍 **Claude looks for the cause** and shows you a card: what is wrong, which files may change, and which test will prove the fix. Nothing happens before your OK.
2. 🧙 **A wizard is called to cast the spell.** First they write a test, and it fails: `-2700`, but `270` was expected. Then they fix the cause in one line, and the test passes.
3. 👁️ **Strict Moody audits the work.** He did not write it, and he trusts nobody. He compares the change with the card, the code and the tests. What is wrong goes back to the wizard.
4. 📜 **You get the report:** what changed and why, what was not checked, and what was noticed on the way but not touched.

The numbers are from a real run in a small demo shop.

## 🚀 Install

You need Claude Code, `git` and Node 24.2 or newer. It is built and tested on macOS only.

1. In Claude Code, add the plugin:
   ```
   /plugin marketplace add 0to1to0to1/agent-wizardry
   /plugin install agent-wizardry@agent-wizardry
   ```
2. Start a new session in your repository, and set it up once:
   ```
   /enter-hogwarts
   ```
   It asks for the commands of your project and shows the permissions it suggests. Your settings and tasks stay in a folder outside the repository (`~/.agent-wizardry/projects`), so your team sees no change in git.
3. Try a small bug first:
   ```
   /fix-with-magic <what is wrong>
   ```

Optional programs: `gh` for the skills that read pull requests, and `playwright-cli` for the look at the running app.

If another plugin has a skill with the same name, write the full name, such as `/agent-wizardry:fix-with-magic`.

## 🧭 Where to start

| You want to | Use |
|---|---|
| fix or change something small | `/fix-with-magic` |
| think an idea through | `/sort-thoughts` |
| build something big | `/write-brief`, then `/make-plan`, then `/start-challenge` |
| review a teammate's pull request | `/give-advice` |
| understand the comments on your own pull request | `/weigh-advice` |

You can also say it in your own words. Claude then picks the skill.

## ⚙️ How a task runs

A small fix takes the short way. A big task gets a brief and a plan first. In the picture, 🟣 is a skill, 🔵 is an agent, and 🟠 is a moment when you decide.

```mermaid
flowchart TD
    T([Ticket, bug or idea]) --> Q{Small and clear?}

    Q -- yes --> S1["🔍 Find the cause, show a card<br/><b>fix-with-magic</b>"]
    S1 --> S2{{"✋ You agree to the card"}}
    S2 --> S3["🧙 Write a test and the code<br/><b>a wizard</b>"]
    S3 --> S4["👁️ Audit the change<br/><b>moody</b>"]
    S4 -- "problem found" --> S3
    S4 -- fine --> R([📜 Report])

    Q -- no --> B1["📝 Ask questions, write the brief<br/><b>write-brief, sort-thoughts</b>"]
    B1 --> B2{{"✋ You agree to the brief"}}
    B2 --> P1["🗺️ Split the work into parts and small steps<br/><b>make-plan</b>"]
    P1 --> P2["🧪 Look for holes in the plan<br/><b>snape</b>"]
    P2 --> P3{{"✋ You agree to the plan"}}
    P3 --> Y1["🏗️ Lead the build<br/><b>start-challenge</b>"]
    Y1 --> Y2["🧙 Write tests and code, step by step<br/><b>wizards</b>"]
    Y2 --> Y3["✅ Check the part, report to you<br/><b>moody</b> looks at risky parts"]
    Y3 -- "next part" --> Y2
    P3 --> W1["🎭 Write test cases from the brief only<br/><b>weasley-twins</b>"]
    Y3 -- "all parts done" --> F1["🎭 Test the running app<br/><b>weasley-twins</b>"]
    W1 --> F1
    F1 --> F2["⚖️ Audit the whole branch<br/><b>snape</b>: requirements<br/><b>mcgonagall</b>: code, tests, security"]
    F2 --> F3["👁️ Are the findings true?<br/><b>moody</b>"]
    F3 --> F4{{"✋ You decide what to fix"}}
    F4 -- "fix now" --> Y2
    F4 -- done --> R

    classDef skill fill:#7c3aed,stroke:#5b21b6,color:#ffffff
    classDef agent fill:#2563eb,stroke:#1e40af,color:#ffffff
    classDef you fill:#d97706,stroke:#92400e,color:#ffffff
    class S1,B1,P1,Y1 skill
    class S3,S4,P2,Y2,Y3,W1,F1,F2,F3 agent
    class S2,B2,P3,F4 you
```

There is a wizard for the frontend, the backend and the database. The Weasley twins join only when users can see the change.

You decide about the push and the pull request. The flow stops before both.

## 🎓 Why a school?

Good work needs roles: somebody plans, somebody writes, and somebody else checks. A school of magic has all of them, and the names are easy to remember. The wizards write the code, the others plan and check it, and skills are what they do.

You will meet these words in the plans and reports:

| Word | Meaning |
|---|---|
| challenge | one big task with a brief and a plan |
| stage | a part of a challenge that gives one result |
| spell | one piece of code by one wizard, with its tests |
| small fix | one fix or change without a plan |
| library | what a project remembers: lessons, exceptions, the backlog |

<details>
<summary><b>All 16 skills</b></summary>

| Skill | What it does |
|---|---|
| **Think and plan** | |
| `sort-thoughts` | Asks you about an idea, one question at a time, until it is clear |
| `write-brief` | Turns a ticket into a brief: what must be true when the task is done |
| `make-plan` | Turns the brief into stages and spell cards |
| **Build** | |
| `fix-with-magic` | Does one small fix or change without a plan |
| `start-challenge` | Builds an agreed plan |
| `cast-spell` | Writes the code of one spell, tests first |
| `cross-forbidden-forest` | Makes a database change, and tests the migration on a temporary database |
| `bring-houses-together` | Rebases a branch, and checks that it still works with the new code |
| **Check** | |
| `examine-work` | Checks finished work with fresh eyes: requirements, code, tests, security and more |
| `test-with-secret-map` | Tests a challenge from its brief only, without knowing the code |
| `check-live-picture` | Looks at the running app in a real browser |
| **Work with pull requests** | |
| `give-advice` | Reviews a teammate's pull request |
| `weigh-advice` | Checks if the comments on your pull request are right, and drafts the answers |
| `inscribe-lesson` | Finds lessons in review comments, and keeps those you pick |
| **Learn and set up** | |
| `take-lesson` | Saves a topic, prepares a note, and later discusses it with you |
| `enter-hogwarts` | Sets up a repository, or updates its setup |

</details>

<details>
<summary><b>All 13 agents</b></summary>

The skills start them. You do not need to call them yourself.

| Agent | Job | Model |
|---|---|---|
| `wizard-hero` | Leads the build of a plan: `claude --agent wizard-hero` | Opus |
| `dumbledore` | Writes the brief or the plan when you want it done without you | Opus |
| `wizard-frontend`, `wizard-backend`, `wizard-database` | Write the code | Sonnet |
| `dobby` | Makes small, clear fixes after a check or an audit | Haiku |
| `moody` | Checks a small part of the work | Sonnet |
| `snape` | Checks a plan, and the whole branch against its requirements | Opus |
| `mcgonagall` | Checks the code, tests and security of the whole branch | Opus |
| `weasley-twins` | Test the app from the brief only | Sonnet |
| `lupin` | Reviews a teammate's pull request | Opus |
| `sirius` | Checks the comments on your pull request | Opus |
| `madam-pince` | Collects lessons from review comments | Sonnet |

</details>

## 🛡️ Rules and guard

**The rules** tell the agents how to work: engineering, testing, frontend, React, backend, database, how to check a claim, and the form of an answer. The plugin loads them at the start of every session and of its agents, in all your projects. Read them in [`development/rules`](development/rules).

**The guard** is a script that runs before each command and each edit. It blocks:

- a force push, and skipping the git hooks;
- a commit without a list of files, or with a message that does not follow Conventional Commits;
- a rebase or squash without a backup branch;
- edits by an agent outside its own area ([the table](guard/agents.md)).

The guard prevents mistakes. It does not protect against someone who wants to get around it.

## 🤔 Is it for you?

✅ **Yes**, if you use Claude Code on a real project, want to understand each change, and like to decide yourself.

❌ **No**, if you want code without questions, or need it for a quick throwaway script.

> [!NOTE]
> **It uses more tokens.** The rules are about 32,000 characters in every session and every agent, and a big task uses many agents. A small fix shows you the cost.

> [!IMPORTANT]
> **It is active everywhere.** The rules and the guard hold in all your projects. Turn everything off with `/plugin disable agent-wizardry@agent-wizardry`.

> [!WARNING]
> **It lowers the risk of mistakes, it does not remove it.** Read the result before you merge it.

## 🧰 For developers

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

## 💛 Thanks

- [ponytail](https://github.com/DietrichGebert/ponytail) inspired the rules about small changes, and the way the plugin loads its rules.
- [mattpocock/skills](https://github.com/mattpocock/skills) inspired the interview with one question at a time.

This is a fan-made project. It is not connected with or approved by the owners of Harry Potter.

## 📄 Licence

[MIT](LICENSE)
