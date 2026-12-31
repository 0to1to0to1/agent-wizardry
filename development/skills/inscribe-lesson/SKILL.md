---
name: inscribe-lesson
description: "Learn from the review comments of one or more pull requests, the user's or a teammate's: what was suggested, what was really changed, and which of it is a lesson to keep. The user picks each lesson, its form, how to cover it (rule, script, hook, skill, test) and its place. Use when the user asks what can be learned from a pull request, wants to keep a lesson, also from a big task built with start-challenge, or asks for the open lessons. Not for judging open comments (weigh-advice) or reviewing code (give-advice)."
---

# Learn from finished work

The agent `madam-pince` does steps 1 and 2, one agent for each pull request, at the same time. The main session does the rest. Never post to GitHub.

The input is one or more pull requests, or a search such as "my last 5 merged". A lesson that the user, `weigh-advice` or `start-challenge` already names starts at step 3.

## 1. Collect

1. Read all comments, also from bots and in resolved threads.
2. For each one, find what was really done: the commits after it that touch this code, and the answers in the thread.
   - done: the change follows the suggestion;
   - done in another way: the change solves the problem differently. The lesson is the change, not the suggestion;
   - promised: not done, but the thread says it comes later. Check if a later pull request did it;
   - not done, with the reason from the thread, or "no reason given".

## 2. Group and classify

Put comments about the same problem into one group, and give the group one class:

| Class | When |
|---|---|
| Important | A mistake that can happen again and does harm: a bug, a security hole, lost data, or work done twice |
| Rule exists, but was missed | A team rule or a rule of the user already says it. Name the rule |
| Useful | It makes the code clearer or simpler, and can happen again |
| Taste | Another way that is not better, or a point the team did not agree on |
| One time | Only true for this place |

Return for each group: the class and why, the links, what was suggested, what was done, who asked (people, bots or both), and how often it came up.

## 3. The user picks the lessons

1. Join the groups of all pull requests. Before you recommend a lesson, check its claim in the newest base branch and search the rules that cover it. Show two lists, in this order:
   - Taken: lessons from suggestions the user followed, also in another way. One table: number, lesson, what was changed, who asked, class, how often, links, what you recommend. Important ones come first; Taste and One time are one line with their number, and are shown on request.
   - Promised, at the end: what is still not done, with its links and its ticket, or "no ticket".
2. A lesson says what went wrong and what to do next time. It does not say yet how we make sure of it.
3. For each lesson the user takes, show two forms and recommend one:
   - concrete: names the exact code of this project. Example: "A raw write query outside a transaction needs `useMaster: true`.";
   - abstract: holds in any project. Example: "A write always goes to the main database, never to a read copy."
4. Save the taken lessons in `ai_tools/library/experience.md`, with the next free id:

```
## L-<n>. <what to do next time>
- Why: <what went wrong>
- Source: <links, or the task and the ids of its misses>
- Status: open | covered by <file and section> | retired
```

## 4. The user chooses how to cover each lesson

Search first what covers it already: team rules, the user's rules, skills, hooks, scripts and lint rules. Then show the ways that fit, with what each one gives and costs, and recommend one:

| Way | Fits when |
|---|---|
| Script or lint rule | a program can find the mistake in the code |
| Hook | it must happen every time at a fixed moment, such as before a commit |
| Test | it is one behaviour of the app that must not break again |
| Skill or checklist | it belongs to one kind of work, such as a review or a migration |
| Rule | it needs judgement while writing code |
| Change of what exists | something covers it, but it was missed: make that clearer, or turn it into a check |
| Nothing for now | the lesson stays "open" in the list |

A lesson can get more than one way, such as a rule and a script.

A script or hook keeps its cases in a settings file, so a new case does not change the code. If a new case needs new code, first ask whether the script is designed wrong or is needed at all.

## 5. The user decides the place

1. Recommend global or project, with the reason:
   - global: it holds in every project. The public files hold no name, link or code of a project;
   - project: it names code, tools or habits of this project.
2. Show the exact text, or for a script, hook or test what it checks and where it runs. Show each conflict with what exists.
3. Write it only after the OK, and commit it in the repository that holds the file. A test belongs to the product code: offer `fix-with-magic`. Never change a rule file of the team: if a lesson belongs there, say so.
4. Set the status in `experience.md` to "covered by <file and section>".

The user asks for the open lessons: show those with the status "open", and go on with step 4.
