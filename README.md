# 🪄 Agent Wizardry

![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-7c3aed)
![Agents: 13](https://img.shields.io/badge/agents-13-2563eb)
![Skills: 16](https://img.shields.io/badge/skills-16-0d9488)
![Licence: MIT](https://img.shields.io/badge/licence-MIT-d97706)

**Coding with AI can feel like magic. The code it leaves behind should not be a mystery.**

Agent Wizardry is a plugin for Claude Code. It brings order to the work of AI agents: they ask before they build, change only what the task needs, and explain the result in plain words. You make the decisions.

## ✨ Why you may want it

### Small changes, whole problem solved

*Save your gold: every extra line is one more line to review, test and maintain.*

The agents use what your project already has and add only what's missing. Got a bigger idea along the way? They write it down and leave the choice to you.

### It learns from its mistakes

*A good wizard doesn't make the same mistake twice.*

When something goes wrong in a big task, or a reviewer spots a problem, it can become a lesson. You choose which lessons to keep and turn them into a rule, a check or a test. And if a mistake does sneak back in, its lesson is opened again.

### Numbers, not guesses

*We like numbers, as long as they aren't "magic", even on a magic adventure.*

What did this task cost? How long did it take? What went wrong, and how long did the fix take? It's all on one page, so you can see what works and what doesn't.

## 🔮 What it looks like

You say what is wrong:

> `/start-side-quest` A cart with a 10 percent discount has a negative total

1. 🔍 **Claude looks for the cause** and shows you a card: what is wrong, which files may change, and which test will prove the fix. Nothing happens before your OK.
2. 🧙 **A wizard is called to the battle.** First they write a test, and it fails: `-2700`, but `270` was expected. Then they fix the cause in one line, and the test passes.
3. 👁️ **The sneaky trickster audits the work.** They did not write it, and they trust nobody. They compare the change with the card, the code and the tests. What is wrong goes back to the wizard.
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
   /enter-wizard-world
   ```
   It asks for the commands of your project and shows the permissions it suggests. Your settings and tasks stay in a folder outside the repository (`~/.agent-wizardry/projects`), so your team sees no change in git.
3. Try a small bug first:
   ```
   /start-side-quest <what is wrong>
   ```

Optional programs: `gh` for the skills that read pull requests, and `playwright-cli` for the look at the running app.

If another plugin has a skill with the same name, write the full name, such as `/agent-wizardry:start-side-quest`.

## 🧭 Where to start

| You want to | Use |
|---|---|
| fix or change something small | `/start-side-quest` |
| think an idea through | `/clear-the-fog` |
| build something big | `/write-brief`, then `/make-adventure-plan`, then `/start-adventure` |
| review a teammate's pull request | `/give-advice` |
| understand the comments on your own pull request | `/weigh-advice` |

You can also say it in your own words. Claude then picks the skill.

## ⚙️ How a task runs

A small fix, a side quest, takes the short way. A big task, an adventure, gets a brief and a plan first. In the picture, 🟣 is a skill, 🔵 is an agent, and 🟠 is a moment when you decide.

```mermaid
flowchart TD
    T([Ticket, bug or idea]) --> Q{Small and clear?}

    Q -- yes --> S1["🔍 Find the cause, show a card<br/><b>start-side-quest</b>"]
    S1 --> S2{{"✋ You agree to the card"}}
    S2 --> S3["🧙 Write a test and the code<br/><b>a wizard</b>"]
    S3 --> S4["👁️ Audit the change<br/><b>trickster</b>"]
    S4 -- "problem found" --> S3
    S4 -- fine --> R([📜 Report])

    Q -- no --> B1["📝 Ask questions, write the brief<br/><b>write-brief, clear-the-fog</b>"]
    B1 --> B2{{"✋ You agree to the brief"}}
    B2 --> P1["🗺️ Split the work into missions and battles<br/><b>make-adventure-plan</b>"]
    P1 --> P2["🧪 Look for holes in the plan<br/><b>sentinel</b>"]
    P2 --> P3{{"✋ You agree to the plan"}}
    P3 --> Y1["🏗️ Lead the build<br/><b>start-adventure</b>"]
    Y1 --> Y2["🧙 Fight a battle: tests and code<br/><b>wizards</b>"]
    Y2 --> Y3["✅ Check the battle, report to you<br/><b>trickster</b> looks at risky ones"]
    Y3 -- "next battle" --> Y2
    P3 --> W1["🎭 Write test cases from the brief only<br/><b>oracle</b>"]
    Y3 -- "end of the mission" --> F1["🎭 Run all tests, test the app<br/><b>oracle</b>"]
    W1 --> F1
    F1 --> F2["⚖️ Audit the mission<br/><b>sentinel</b>: requirements<br/><b>spellbreaker</b>: code, tests, security"]
    F2 --> F3["👁️ Are the findings true?<br/><b>trickster</b>"]
    F3 --> F4{{"✋ You decide what to fix"}}
    F4 -- "fix now" --> Y2
    F4 -- "next mission" --> Y2
    F4 -- "all missions done" --> R

    classDef skill fill:#7c3aed,stroke:#5b21b6,color:#ffffff
    classDef agent fill:#2563eb,stroke:#1e40af,color:#ffffff
    classDef you fill:#d97706,stroke:#92400e,color:#ffffff
    class S1,B1,P1,Y1 skill
    class S3,S4,P2,Y2,Y3,W1,F1,F2,F3 agent
    class S2,B2,P3,F4 you
```

There is a wizard for the frontend, a wizard for the backend, and a dwarf for the database. The oracle joins only when users can see the change.

Most adventures have one mission. A second one is made only for a reason, for example when a part must be live before the next one can be built. Each mission is ready for production when it ends, and has its own pull request.

You decide about every push and pull request. The flow never makes one.

## 🎓 Why wizards?

Good work needs roles: somebody plans, somebody writes, and somebody else checks. A fantasy adventure has all of them, and the names are easy to remember. The archmage plans, the wizards and the dwarf write the code, the others check it, and skills are what they do.

You will meet these words in the plans and reports:

| Word | Meaning |
|---|---|
| adventure | one big task with a brief and a plan |
| mission | a part of an adventure that you can review and release alone; often there is only one |
| battle | one piece of code by one wizard or the dwarf, with its tests |
| spell | one commit of a battle |
| side quest | one small fix or change without a plan |
| lesson | something to learn from: a review comment, or a mistake in an adventure |
| experience | a lesson you decided to keep, with what was done about it |
| library | what a project remembers: experience, exceptions, the backlog |

<details>
<summary><b>All 16 skills</b></summary>

| Skill | What it does |
|---|---|
| **Think and plan** | |
| `clear-the-fog` | Asks you about an idea, one question at a time, until it is clear |
| `write-brief` | Turns a ticket into a brief: what must be true when the task is done |
| `make-adventure-plan` | Turns the brief into missions and battle cards |
| **Build** | |
| `start-side-quest` | Does one side quest: a small fix or change without a plan |
| `start-adventure` | Builds an agreed plan |
| `fight-battle` | Writes the code of one battle, tests first |
| `build-dwarf-vault` | Makes a database change, and tests the migration on a temporary database |
| `meet-friends-in-tavern` | Rebases a branch, and checks that it still works with the new code |
| **Check** | |
| `hunt-for-curses` | Checks finished work with fresh eyes: requirements, code, tests, security and more |
| `write-predictions` | Writes predictions from the brief only, without knowing the code, then tests them in the running app |
| `ask-magic-mirror` | Looks at the running app in a real browser |
| **Work with pull requests** | |
| `give-advice` | Reviews a teammate's pull request |
| `weigh-advice` | Checks if the comments on your pull request are right, and drafts the answers |
| `save-to-grimoire` | Finds lessons in review comments and in the mistakes of an adventure, and keeps those you pick as experience |
| **Learn and set up** | |
| `study-magic` | Saves a topic, prepares a note, and later discusses it with you |
| `enter-wizard-world` | Sets up a repository, or updates its setup |

</details>

<details>
<summary><b>All 13 agents</b></summary>

The skills start them. You do not need to call them yourself.

| Agent | Job | When | Model |
|---|---|---|---|
| `wizard-hero` | Leads the build of a plan: `claude --agent wizard-hero` | the whole adventure | Opus |
| `archmage` | Writes the brief or the plan when you want it done without you | before the build | Opus |
| `wizard-frontend`, `wizard-backend`, `dwarf-database` | Write the code | each battle | Sonnet |
| `imp` | Makes small, clear fixes | after a check or an audit | Haiku |
| `trickster` | Checks a small part of the work, and if the findings of the others are true | after a side quest or a risky battle, and at the end of each mission | Sonnet |
| `sentinel` | Checks the plan, and each mission against the brief | before the build, and at the end of each mission | Opus |
| `spellbreaker` | Checks the code, tests and security of each mission | at the end of each mission | Opus |
| `oracle` | Writes predictions from the brief only, and tests the app with them | during the build, and at the end of each mission | Sonnet |
| `sage` | Reviews a teammate's pull request | when you ask | Opus |
| `familiar` | Checks the comments on your own pull request | when you ask | Opus |
| `grimoire` | Collects lessons from review comments or from the mistakes of an adventure, and proposes what to do | when you ask, and at the end of an adventure | Sonnet |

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
> **It uses more tokens.** The rules are about 32,000 characters in every session and every agent, and a big task uses many agents. A small fix shows you the cost. After that, the page `ai_tools/analytics.html` shows for each adventure and side quest what it cost, how long it took, and how much time its mistakes took.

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

## 📄 Licence

[MIT](LICENSE)
