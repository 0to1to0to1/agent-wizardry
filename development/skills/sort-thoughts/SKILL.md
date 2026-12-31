---
name: sort-thoughts
description: "Interview the user about an idea, a ticket or a choice, one question at a time, until nothing is assumed and the user confirms the summary. Use when the user wants to think an idea through, or when another skill needs decisions from the user. Not for a single question."
---

# Sort thoughts

The result is an understanding that the user has confirmed. Nothing is built, and no file is changed, except when the skill that started this one says where to write the answers.

1. List what is not decided yet: the goal, the limits, what is left out, what happens in unusual cases.
2. Look up every fact yourself, in the code, the files and the docs.
3. Ask the user by the global rule for questions. Each question says why it matters. An answer conflicts with another one or with the code: say so, and ask again.
4. No question is left: show a short summary of what was agreed, what you decided without the user, what is left out, and what is still unknown. Wait for the user to confirm it. A correction goes back to step 3.

The user may stop at any time. Then list the open questions, and what you would assume for each.
