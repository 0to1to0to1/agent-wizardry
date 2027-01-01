---
name: weigh-advice
description: "Check the review comments on the user's own pull request: what the reviewer means, whether it is right, what to do, and a short message to answer with. Takes one link or a whole pull request. Use when the user asks to check, explain or answer a suggestion or comment on their pull request. Not for reviewing a teammate's pull request (give-advice)."
---

# Judge the comments on the user's pull request

The main session does all steps. The user has no time, or asks for the agent: `familiar` does steps 1 and 2 in the background, and the main session goes on with step 3. Never post to GitHub.

## 1. Collect

1. A link: that comment and its thread. A pull request: all threads that are not resolved, and the comments outside the threads. `gh api graphql` (`reviewThreads`) says which threads are resolved.
2. Read what was agreed: the brief and the plan in `ai_tools/tasks/` for this branch (without `-m2` or `-m3` at its end), or else the description of the pull request. Do not ask for the ticket.

## 2. Check each comment

1. Read the code the comment was written on, the code now, and why it is so (`git log -L`, the brief).
2. Find out what the reviewer means. It is unclear: say so, and write a question to the reviewer as the message.
3. Do the critical check (`critical-check.md`), both parts, also when the comment comes from a bot. A claimed bug: use the Proof of the skill `give-advice`. A better way: compare it with the code as it is now, and name what gets better and what gets worse.
4. Check the comment, and each option, against two kinds of rules:
   - team rules: `AGENTS.md` and the team skills it names. They must be followed;
   - the user's rules: the global rules, and the files in `.claude/rules/` whose `paths:` match. This is the user's code, so they are preferred.

   Both say the same: name it once, as a team rule. They conflict: the team rule wins, and the user sees the conflict.
   A suggestion goes against a rule of the user, and no team rule asks for it: find out what it really gives here. Recommend it only when that is more than the rule gives, and say why. Otherwise recommend to keep the user's way.
5. Look for the same problem in other places of the pull request.

## 3. Show and decide

For one comment:

- the link, the reviewer and the place;
- **What they mean**: in simple words, with an example or a small diagram;
- **Is it right**: yes, partly, no or not proven, the proof, and the level. The problem and the proposed fix get their own answer when they differ;
- **Strongest reason against it**: what you found, or what you checked and found nothing;
- **Rules**: team rules and your rules, on separate lines. Leave out a line with nothing to say;
- **What to do**: lettered options, the recommended one first. "Change nothing" is an option when the code is good as it is.

For two or more comments, first a table: number with link, what they mean, right or not, level, what I recommend. A comment with only one sensible answer is marked as decided, and the user can object. Then ask the real choices one at a time, in the form above. The number of a comment never changes, and every later answer about it shows its link.

## 4. Change

1. Collect all accepted changes. Start `start-side-quest` once for all of them.
2. A change goes against the brief: say so before the OK, and correct the brief too.

## 5. Messages

Show a list: the number with link, and the message to copy. A message that needs no change comes right after the decisions, the others after the change is made.

A message sounds like the user, a person who talks to a colleague:

- one or two short sentences in everyday words;
- what was done, or why not. No long proof;
- no rule of the user and no id from our files as a reason, because the reviewer cannot see them.

Examples: "Good catch, fixed." / "I'd keep it here. Both steps have to be saved together, so I'll split it in a follow-up." / "Do you mean the check in the route or in the service?"

The user writes a message: check that it is true, and offer a shorter version only when it helps.

## 6. Lesson

An accepted comment shows a mistake that can happen again, and no rule covers it: name it in one line. The user wants to keep it: go on with step 3 of `save-to-grimoire`.
