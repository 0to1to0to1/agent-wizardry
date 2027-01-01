---
name: save-to-grimoire
description: "Collect lessons from the review comments of pull requests, the user's or a teammate's, or from the misses of an adventure (a big task built with start-adventure), and keep those the user picks as experience. The user picks each lesson, its form, how to cover it (rule, script, hook, skill, test) and its place. Use when the user asks what can be learned from a pull request or an adventure, when an adventure ends, or when the user wants to keep a lesson or asks for the open experience. Not for judging open comments (weigh-advice) or reviewing code (give-advice)."
---

# Learn from finished work

Three words, each with one meaning:
- lesson: everything that was found, a suggestion in a pull request or a miss of an adventure. It is only shown, not saved in a new file;
- experience: a lesson the user decided to keep, saved in `ai_tools/library/experience.md`;
- action: a change in a rule, script, hook, skill, agent or test, made because of an experience.

The agent `grimoire` does steps 1 and 2: one agent for each pull request, at the same time, or one for an adventure. The main session does the rest, because it can ask the user. Never post to GitHub.

The input is one or more pull requests, a search such as "my last 5 merged", or the task folder of an adventure. A lesson that the user or `weigh-advice` already names starts at step 3.

## 1. Collect

From a pull request:

1. Read all comments, also from bots and in resolved threads.
2. For each one, find what was really done: the commits after it that touch this code, and the answers in the thread.
   - done: the change follows the suggestion;
   - done in another way: the change solves the problem differently. The lesson is the change, not the suggestion;
   - promised: not done, but the thread says it comes later. Check if a later pull request did it;
   - not done, with the reason from the thread, or "no reason given".

From an adventure:

1. Read the list Missed in its `status.md`. Every miss is a lesson.
2. Search the lists Missed of the other work, `ai_tools/tasks/**/status.md` and `ai_tools/side-quests/*/status.md`, for the same causes. Tasks that built the same thing again count as one.

## 2. Group and classify

Put comments about the same problem, or misses with the same cause, into one group, and give the group one class:

| Class | When |
|---|---|
| Important | A mistake that can happen again and does harm: a bug, a security hole, lost data, or work done twice |
| Rule exists, but was missed | A team rule, a rule of the user or an entry of `ai_tools/library/experience.md` already says it. Name the rule, or the id of the experience |
| Useful | It makes the code clearer or simpler, and can happen again |
| Taste | Another way that is not better, or a point the team did not agree on |
| One time | Only true for this place |

Return for each group:
- the class and why, and how often it came up;
- from a pull request: the links, what was suggested, what was done, and who asked (people, bots or both);
- from an adventure: the task and the ids of the misses, what went wrong in simple words, where it should have been caught, and what it cost. Leave out a group without a miss of this adventure;
- the action you propose, from the table in step 4. Search first what covers it already. Prefer a clearer old rule to a new one. An experience that is "covered by" something did not stop the mistake: propose a stronger way than that one. Taste and One time get "nothing".

## 3. The user picks the lessons

1. Join the groups of all agents. Before you recommend a lesson, check its claim, for a pull request in the newest base branch, and search the rules that cover it. For an adventure, show one table: number, lesson, what went wrong, class, how often, ids, the proposed action, what you recommend. For pull requests, show two lists, in this order:
   - Taken: lessons from suggestions the user followed, also in another way. One table: number, lesson, what was changed, who asked, class, how often, links, the proposed action, what you recommend.
   - Promised, at the end: what is still not done, with its links and its ticket, or "no ticket".

   In both tables, Important ones come first; Taste and One time are one line with their number, and are shown on request.
2. A lesson says what went wrong and what to do next time. The user picks which lessons to keep. The proposed action is only a first idea: the user decides about it in step 4.
3. For each lesson the user keeps, show two forms and recommend one:
   - concrete: names the exact code of this project. Example: "A raw write query outside a transaction needs `useMaster: true`.";
   - abstract: holds in any project. Example: "A write always goes to the main database, never to a read copy."
4. A true mistake from the user's own pull request, or a bug in production, in work that has a `status.md`: add it to its list Missed with the stage `pull request` or `production` (`task-records.md`, Status), and run `node <this folder>/record-work.mjs <work folder>/status.md`. This shows which mistakes pass all checks. `Found at` is the time of the comment or the report, `Fixed at` the time of the fixing commit.
5. Save the kept lessons as experience in `ai_tools/library/experience.md`, with the next free id. The lesson is already there: add the line `Came back` to the old entry instead, and set its status to open until a new action covers it:

```
## L-<n>. <what to do next time>
- Why: <what went wrong>
- Source: <links, or the task and the ids of its misses>
- Came back: <the same, for each time the mistake happened again>
- Status: open | covered by <file and section> | retired
```

## 4. The user chooses the action for each experience

Search first what covers it already: team rules, the user's rules, skills, hooks, scripts and lint rules. Then show the ways that fit, with what each one gives and costs, and recommend one:

| Way | Fits when |
|---|---|
| Script or lint rule | a program can find the mistake in the code |
| Hook | it must happen every time at a fixed moment, such as before a commit |
| Test | it is one behaviour of the app that must not break again |
| Skill or checklist | it belongs to one kind of work, such as a review or a migration |
| Rule | it needs judgement while writing code |
| Change of what exists | something covers it, but it was missed: make that clearer, or turn it into a check |
| Nothing for now | the experience stays "open" in the list |

An experience can get more than one way, such as a rule and a script.

A script or hook keeps its cases in a settings file, so a new case does not change the code. If a new case needs new code, first ask whether the script is designed wrong or is needed at all.

## 5. The user decides the place

1. Recommend global or project, with the reason:
   - global: it holds in every project. The public files hold no name, link or code of a project;
   - project: it names code, tools or habits of this project.
2. Show the exact text, or for a script, hook or test what it checks and where it runs. Show each conflict with what exists.
3. Write it only after the OK, and commit it in the repository that holds the file. A test belongs to the product code: offer `start-side-quest`. Never change a rule file of the team: if an experience belongs there, say so.
4. Set the status in `experience.md` to "covered by <file and section>".

The user asks for the open experience: show the entries with the status "open", and go on with step 4.
