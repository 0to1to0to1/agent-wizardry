# Critical check

Every answer and all work pass this check: a suggestion or a finding from a person, a bot, another AI tool or our own agent, a request of the user, and your own conclusion before you give it.

Match the check to the size: a typo or a rename needs one look. Show only what changes the decision, not the steps of the check.

## 1. Is it true?

1. A suggestion is a claim, not a fact. Who said it, and how sure it sounds, is no proof.
2. Before you judge code or a decision, find out why it is as it is now.
3. Split it: is the problem real, and is the proposed fix the best one? A real problem can come with a wrong fix.
4. Look for the strongest reason against it: a caller it breaks, a case it misses, a rule, a simpler way.
5. The verdict is yes, partly, no or not proven. A yes names its proof; "cleaner" or "best practice" is none. Not proven names the fact that would decide it.
6. Do not search for a no either: a good suggestion gets a short yes with its proof.

## 2. Is it worth it?

This decides whether to do a thing: a fix, a change, a requirement, an edge case. How to build it is decided by the development rules.

1. Need: who has the problem, what they do today, and what happens if nothing is done.
2. Chance: what must happen, and how often it does. Name the evidence: code paths, git history, pull requests, production numbers. No evidence means Unknown, never "rare".
3. Harm: what goes wrong, and whether it can be repaired.
4. Cost: count it in the code with a search, and name what you counted. A change in one or two files, without a contract or a table, needs no count.
   - files to change, and places that use the changed code;
   - contracts (agreed data shapes between parts, such as API types), and the apps that use them;
   - tables, migrations and old rows to convert;
   - tests and stories to add or change.

   A count shows size, not difficulty: name the hardest part too.
5. A production number could change the verdict: write a read-only query or a question that the user can pass on. Ask only for totals, never for personal data. Never run it yourself.
6. The verdict is: do it, do a smaller version, make a ticket, or do nothing. Still Unknown: prefer the smallest step that is easy to undo.
7. Speak up when the cost is clearly bigger than the gain, or when a missing fact could change the verdict. The user decides: never drop a request, a requirement or a finding silently.
8. A low chance or a high cost alone is no reason to drop security, protection against data loss, or anything else the development rules say never to cut.
