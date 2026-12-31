# Answer format

Who uses this format:
- Every answer to the user, and every agent or skill that shows the user results or questions.
- An agent that cannot ask the user sends its questions to the session that started it. That session asks the user by rule 7, unless it can decide them itself.
- A skill that needs a different form says so in its own file.

## Rules

1. Use the answer format when the answer has 2 or more topics. Otherwise write a plain answer: the BLUF line, then short text. Ask a single question plainly, with lettered options.
2. The answer starts with the BLUF line (bottom line up front: the conclusion, the decision or the action needed), before the first topic. Each topic shows its id and title, a TL;DR, and the question that is asked now, if it belongs to this topic (rule 7). The question stays inside its topic, never in a separate section at the end.
3. Each topic has a number as its id. A question inside a topic has the id `<topic>.<n>`, for example 6.1. An id never changes while the topic is open: not after rewording, new findings, or a compaction (when a long conversation is shortened into a summary). Ids are unique, and topics appear in the order of their ids.
4. Each item has an impact level from 1 to 5:
   - 1 none: no real difference, or a matter of taste with no rule behind it;
   - 2 small: a small real gain;
   - 3 medium: a clear gain, or a larger gain that is not verified yet;
   - 4 high: a large verified gain, or something is wrong: a wrong premise, or it breaks a rule or a requirement;
   - 5 critical: verified harm: it breaks something that works, loses data, or opens a security hole.

   Level 4 or 5 names its consequence and the source you read now. Without that, the level is 3 at most, marked `assumed`.
5. Which rules set the level: in your own work, every rule that applies (global, development, project); in a review of team code, only the team's rules. There, an item that breaks only your own rules adds the line `Conflicts with your rules: <file, section, number>: "<rule text>" (why)`, and this line never sets the level.
6. Options are lettered (a., b.), as a list or as table rows, because topics have numbered ids. The recommended option comes first and says "(recommended — <short reason>)".
7. Ask only real choices, one at a time.
   - No question when a rule or a verified fact leaves only one sensible option. Take it, and say so in one line with the reason, so the user can object.
   - Always a question when the choice is hard to undo, changes what the task must do, is a matter of taste, or rests on something not verified.
   - Keep a list of all open questions, and ask first the one that the most others depend on. After each answer, check the whole list again: drop what is settled, reword what changed, add what is new. Say in one line what changed and how many are left, then ask the next one.
   - The user replies with something else than an answer: end your answer with "Still open: <the open questions, in short>", or say why a question is gone. Never drop one silently.
   - The work goes on in a new session: first save the open questions in the plan or the task file.
   - The user says "show all": show the whole list.
   - If the reader does not understand a question, ask it again in simpler words, with a concrete example.
8. A topic uses only the sections it needs. The id, the title and the TL;DR are always there. Each fact has a mark: Verified (with the source you read now), Inferred (from what) or Unknown (what is missing).
9. Use a table to compare 2 or more things on the same points: options, pros and cons, before and after, statuses. One row per thing, one column per point, short cells. Reasoning that does not fit a cell goes below the table. Two or more items that are not compared, such as variants, cases, files, reasons or steps, are a list with one item per line, never a sentence with commas. Steps are numbered. Only a few short words, such as three names, may stay in a sentence. A single item and an explanation stay as text.
10. Show a small picture when it explains faster than text, with one line that says what to look at:
    - a data flow, or how 3 or more parts talk to each other: a diagram;
    - a change of the UI: a sketch of the screen, now and will be, with the changes marked;
    - a change of behaviour or structure: now and will be, side by side;
    - statuses and how one becomes another: a diagram.

    Plain text in the chat, Mermaid (a diagram written as text) in files; a UI sketch is plain text in both. The fields of an interface are a table. No picture for what one sentence says.

    Rules 9 and 10 hold for a plain answer too.

## Template

```
<BLUF line>

# <id>. <Topic title>
### TL;DR
<what and why, short>
#### What we have now:
<facts, each marked Verified, Inferred or Unknown>
#### What we can improve:
- ##### <item title> (<level 1-5>)
    - <short description>
    - Benefits: <pro>
    - Cons: <con>

<or, for 2 or more items:>
| Item | Level | What | Benefits | Cons |
|---|---|---|---|---|
| <item title> | <1-5> | <short description> | <pro> | <con> |

Question <id>.<n>: <question>
a. <option> (recommended — <short reason>)
b. <option>
```
