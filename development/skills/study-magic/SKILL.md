---
name: study-magic
description: "Learn a topic over time: save it during work, prepare a note about it, and later discuss it case by case with open questions. A point that stays unclear gets an interactive HTML page. Use when the user says \"save this to learn\", \"I want to learn X\", \"teach me X\", \"prepare my topics\", or asks what there is to learn or repeat. A plain \"explain X\" gets a plain answer. Not for lessons from pull requests (save-to-grimoire)."
argument-hint: "[save <topic> | prepare [topic] | learn [topic] | list]"
---

# Learn a topic

Runs in the main session. Everything is in `${user_config.learning_folder}`, a git repository without a remote. The folder does not exist: create it, and run `git init` in it. It holds:

- `<topic>.md`: one note per topic, in the format at the end of this file;
- `<topic>.html`: its page, when it has one;
- `inbox.md`: ideas the user adds by hand, one per line.

Before you save, prepare or learn, read the headers of all notes. The topic exists already, also in other words: use that note. Not certain: ask.

After each command, commit only the files it changed, for example `docs(database-locks): save the topic`, with one line as the body.

**Only general knowledge goes into this folder.** No code, name, address, ticket or data of a company or project, and no such words in a web search. Turn the example into an invented one. The topic makes sense only inside one project: say so, and do not save it.

## save

It must not stop the work: ask nothing, search nothing.

1. Write the note with the status `saved`: the question in the user's words, why it came up in general words, and the explanation from the chat, if there was one.
2. Answer with one line: the topic and its file.

## prepare

For the named topic, else for every `saved` topic and every line of `inbox.md`.

1. Find the sources and open them. Name only a page you opened. A claim that no source supports is left out.
   - Always the official documentation, and one or two good articles that explain the topic in another way. An old article is fine when it is still true.
   - The latest articles and changes only when the topic changes fast, such as a young tool or a new version of a library.
2. Write the note: the words you need, the explanation, 3 to 5 cases, the common mistakes, and 3 to 6 parts to learn, the basic ones first. Correct the saved explanation when a source says something else, and tell the user.
3. Set the status `prepared`, and remove the line from `inbox.md`.
4. Answer with one line per topic: the file and the first part.

"update the links": search again, and change only the sources and what they prove wrong.

## learn

No topic given: take the one with the oldest repeat date that has passed, else show the list. A topic that is not prepared: prepare it first.

1. The first session of a topic: ask why the user wants to learn it and what they want to be able to do. Write it into the note. Leave out parts that do not help with it.
2. Find out what the user knows: 2 or 3 open questions, from easy to hard. Teach nothing yet. In a later session, start with the parts whose repeat date has passed.
3. Then take the parts that are not solid, one by one. Something the user cannot work out alone: explain it first, in a few sentences. Then ask with cases, not for definitions, and go up one step after a good answer:
   1. a simple case with people and real values: what happens, and why?
   2. the same case with one thing changed;
   3. a case with a wrong statement: do you agree?
   4. a real task, close to the user's goal: for example code from a pull request, with invented names;
   5. the user names a case of their own.
4. A wrong or vague answer: do not give the solution. Make the case smaller, so that the user sees the contradiction. After two tries explain it, with a new comparison, and ask about it again later with a new case.
5. The answer after that explanation is still wrong, or the user says that it is not clear: remember the point. Two such points, or the end of the session: name them, and propose a page that shows only them (see Page). Make it only after a yes. The user can ask for a page at any time.
6. After about 15 minutes, or when the user stops: set the state of each part, the repeat dates and what the user got wrong. Show the parts with their states, and the one link that fits best to what was unclear. Do not search in a session.

Rules of the questions:

- One open question at a time, and nothing after it. No answers to choose from, and no hint about the answer.
- Say plainly what is right and what is missing. No praise.
- "just tell me" gives the answer to this question at once. "easier", "harder" and "stop" work at any time.

States of a part:

- `new`: not asked yet;
- `shaky`: wrong, vague, or right only once. Repeat it after 3 days;
- `solid`: two good answers in the user's own words, one of them in a later session. Repeat it after 2 weeks, then after 2 months. A bad answer makes it `shaky` again.

All parts are solid: the status is `known`. The repeat dates stay.

## list

One table: topic, status, the parts that are solid (2 of 5), the next repeat date. First what to repeat today, then `learning`, `prepared`, `saved`, and the lines of the inbox. `known` topics are only a number.

## Page

One HTML file that works without internet: no outside scripts, fonts or styles. It shows only the points that stayed unclear in a session, or what the user asked for; the questions and their check belong to the session.

Everything is on one page, like a coding exercise: the text on the left, "Try it" on the right and always in view. On a narrow screen it comes below the text. In this order:

1. **The problem**: a small story with people and real values, what we want and what we get. No technical word yet.
2. **Words you need**: each technical word of the page, also a basic one such as transaction or lock, and each field name such as version. What it is, a comparison from daily life, and who sets it: the tool or the developer. A small picture when it helps.
3. **Examples**: one that goes wrong, one that works. Each has the order of events as a picture, the result, and why. For things that happen in time: one column per person or part, time goes down, arrows are messages, bars show how long something lasts. A button loads it into "Try it".
4. **Try it**: "Next step" plays the loaded example, and the user can also act freely in any order. It shows the state, the same picture growing with every step, what just happened in plain words, and at the end if the result is good.
5. **Think about it**: one open question that the user can try out, with a hidden answer. No quiz, no points.

- One idea and short texts. It works with the keyboard, on a narrow screen, and in light and dark mode. A state is never shown by color alone.
- Check it once with `playwright-cli`: play every example, act once in another order, and correct what is wrong. It refuses `file:` addresses, so serve the folder on a free port with `python3 -m http.server <port> --bind 127.0.0.1`, and stop that server afterwards. Not possible: tell the user that the page was not checked.
- Show it with `open <file>`.

## Note format

```
---
title: <Topic>
status: saved | prepared | learning | known
saved: <YYYY-MM-DD>
---

# <Topic>

## Question
<the user's question, and why it came up>

## Goal
<what the user wants to be able to do; written in the first session>

## Words you need
- **<word>**: <what it is, also for a basic word; a comparison from daily life>

## Explanation
<short>

## Cases
### <short name>
<who does what, with real values>
**Result:** <what happens>
**Why:** <the reason>

## Common mistakes
- <mistake>: <what happens, what to do instead>

## Page
[<title>](<topic>.html)

## Parts
| Part | State | Last | Repeat |
|---|---|---|---|

## What I got wrong
- <YYYY-MM-DD>: <the wrong idea, and the right one>

## Sources
- [<title>](<URL>), <date, for an article>: <what it is good for>
```

A saved note has only the parts that are known. A section without content is left out.
