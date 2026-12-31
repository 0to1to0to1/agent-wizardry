# Engineering rules

## Scope

The task works completely, and the change holds nothing that the task does not need. Solve first; improve later, and only when the user asks.

1. Before you plan, read the project rules for every area the task touches, and the project's planning guide if it has one.
2. A plan step holds no code, unless the user asks for it.
3. Map the change before you write. Search for every name you will change, and list:
   - who calls or imports it;
   - which tests, stories, fixtures, config and exports mention it;
   - what a user could lose: data, privacy, or something that works today.

   Everything on this map is part of the task. Never edit a generated file: change its source and run its generator. If the map is bigger than the task, say so before you go on.
4. New code needs a reason. Before each new function, type, file, option or package, go down this list and stop at the first yes:

   | | Question | Where to look | If yes |
   |---|---|---|---|
   | a | Can the task be finished without it? | the request | leave it out, and name it in one line |
   | b | Does the project already do it? | search what it does, with two different words, also in shared libraries and test helpers | use it as its other callers do |
   | c | Does the platform do it? | the language, browser, framework, database | use it |
   | d | Does an installed package do it? | the package file | use it |
   | e | None of these | | write only what today's requirement uses; a new package is the user's decision |

   Of two versions, take the one that is understood on the first read. Length decides only after that.
5. Done means that every place on the map is changed, or checked and needs no change.
6. Protected code. Never remove or skip these to make a change smaller: checks of data from outside, handling of errors that would lose data, security, accessibility, and anything the user asked for. If one looks useless, ask.
7. No code for needs that may come later: no config option, abstraction layer, wrapper or extension hook without a current, concrete need, and no error handling for a case no caller can reach. Simple, duplicated code beats a general version nobody needs yet. Red flag: "we might need it later", with no ticket or requirement behind it. You may propose an extra (this rule or rule 4a) when it has a real gain, but build it only after the user's yes.
8. After the task is done, name what could be better (a refactor, a speedup, a cleanup), one line each. Do it only when the user says so.
9. Fix a bug where the wrong value is made, not where it shows. Follow it back to its source, list everything that uses this source, and fix it there once. A condition, fallback or workaround around a wrong value is not a fix.
10. Before you correct a change, say which of the two it is. Do not stack fixes.
    - Wrong approach: the correction would replace or work around the code you just wrote. Undo that code back to the last good state, then write the new approach. Example: a filter built in the component has to move to the query, so remove the component filter first.
    - Small miss: the approach stays. Fix it in place. Example: a missing null check.
    - Undo only your own edits. If a file also holds changes you did not make, undo only your part, or ask.
11. When you replace code, remove the old code: no dead branches, no second copy left behind. Deleting code beats adding code.

## Trade-offs

When the code and the rules allow more than one sensible way, show the options.

1. Each option lists the rules it breaks or strains, and why. Cite a rule by file, section and number, with its text in quotes; for a long rule, its first sentence. Example: `engineering.md`, Scope 9: "Fix a bug where the wrong value is made, not where it shows." An option strains a rule when it follows the words of the rule but works against its purpose. An option that breaks or strains no rule says "follows all rules".
2. Correct beats cheap. Less code and less effort win only among options that follow the rules. Diff size and effort are costs of an option; they never remove an option that follows the rules from the list. Example: a one-line workaround in one caller breaks Scope 9, so fixing the shared function is recommended, even though it is a bigger change.
3. When the recommended option breaks or strains a rule, or two rules conflict, the recommendation names those rules, and the user decides.

## Readability

1. Names carry the meaning: a variable, function or type name says what it is or does.
2. Instead of a comment, say it in code: a named variable, a named function, or a test whose title states the behavior (`testing.md`, Structure 5).
3. Comments in code you write: none by default. Add one only to say why, when rule 2 cannot, in one line. Never write a comment that repeats what the code does, a comment about the change or the task ("added", "fixed", "new", "step 2"), or commented-out code.
4. Comments already in the codebase: leave them as they are. If your change makes a comment untrue, remove it. If another comment could go, name it at the end of the task as a possible improvement; do not remove it (Scope 8).
5. Code you write follows the single level of abstraction principle: a function or component either names the steps or does the details of one step. Move a detail into its own named function or component when it needs its own name or its own test; a smaller detail stays inline. Never split only to make the code shorter. Red flag: a function calls `validateOrder(order)` and then sums the prices in a loop.
6. Existing complex code: do not restructure it as part of your task. Put your new logic into its own named function and call it from the old code. At the end of the task, name the wider split as a possible improvement; do not do it (Scope 8). Example: a long handler needs one more check, so write `isRefundAllowed(order)` and call it; do not split the handler.
7. No magic numbers or strings: give them names.
8. Keep nesting flat: return early instead of wrapping code in an `if`. Red flag: more than two levels of nesting in one function.
9. Name components and services after the business capability they serve, not the technical function. Example: `InvoiceReminder`, not `EmailCronHandler`. Before you name something, search how the project names it. Name it by what it does, not by the first place that uses it.
10. Do not export what only the current file uses.
11. Before you branch on a condition with 2 or more `&&` or `||` terms, or on an `if`/`else if` chain over a raw expression, put the condition in a named variable. The name says the intent. Example: `const canRefund = isPaid && !isShipped;`.
12. In code, write a real em dash "—": in test titles, comments, strings, Storybook descriptions and JSDoc. Use "--" only in pull request review comments posted to GitHub.

## Design

1. Keep logic apart from frameworks and from input and output code (UI, HTTP, database, files). Put calculations, mapping, validation, formatting and similar logic into pure functions, so it can be tested without them. Red flag: a UI component or a route handler that calculates a price itself.
2. Prefer composition to inheritance.
3. One reason to change per class, module or function. Red flag: its description needs "and" or "or", or one file mixes database access, business logic and the HTTP response.
4. Add an extension point only when a second case exists now. When the code already has one, add the new case through it, not around it.
5. A subtype works wherever its base type is used. Red flag: an override accepts fewer inputs, throws more errors, changes what it returns, or throws "not supported".
6. No client depends on methods it does not use. Red flag: an implementation needs stub or empty methods. Split the interface.
7. A high-level module receives the services it needs instead of creating them, so a test or a second implementation can swap them. Follow the way the codebase already wires its dependencies. Red flag: a module creates a concrete database client or HTTP client inside its own logic.
8. Utilities, types and configuration hold no domain logic.
9. Mocks stay out of production builds.
10. Contract first: layers or domains that depend on each other talk through a contract. Define and test the contract before code on either side uses it. Both sides import it from one place; never redefine it on either side.
11. A business rule that must always hold lives in one check, and every path that writes the fields it guards calls that check: create, update, status changes such as publish, import, bulk. Red flag: a new check added to update only.
12. An empty input maps to `null`, never to a default with its own meaning. `||` and `??` defaults are for display only. Red flag: `value || 0` or `value || ''` in a payload builder. Example: a cleared price is sent as `null` (not set), not `0` (free).
13. Put a new feature where the codebase puts features like it. If the codebase has no pattern, give the feature its own directory.
14. No import cycles: modules do not import each other, directly or through other modules. Type-only imports do not count. Red flag: module A imports B, and B imports A.
15. A module does not expose its internals or the shape of a lower layer to its callers. Map it to its own type at the boundary. Red flag: a service returns a database row or a raw external API response. Example: a service returns the `{ id, name }` it built, not the row with its audit columns.

## Performance and scalability

1. Optimize only for a cost that exists: name the data size, the call frequency or the measurement the change addresses. Red flag: "faster" or "scales better" with no growing input named.
2. Work that grows with the data has a bound: a query, loop, list or response over a collection that grows with users or time has a limit or pages. Red flag: loading every row of a table that grows with users.
3. No database query or network request per item in a loop. Load related data in one query or one batch. Red flag: an `await`, a query or a request inside a loop or `.map` over records (the N+1 problem: one query for the list, then one more for each item).
4. Independent async calls run at the same time. The exception is queries inside one database transaction: a transaction uses one connection, and one connection runs one query at a time (unless the driver pipelines queries), so running them together gains nothing. Red flag: `await`s in a row where no call uses the result of the one before, outside a transaction.
5. Do the same work once. Red flag: a `.find` or `.filter` inside a loop over another list that grows. Build a map once instead.
6. Existing code that breaks rules 2–5: do not fix it as part of your task, unless the task is about it. At the end of the task, name it as a possible improvement (Scope 8).

## Git

1. Commit messages follow Conventional Commits 1.0.0 (https://www.conventionalcommits.org/en/v1.0.0/), with the types of `@commitlint/config-conventional`. The rules below add to it.
2. A commit holds one kind of change. The scope is a feature area of the project.
3. The subject names the change in the code, never what triggered it (a review, an audit, a finding, a task): imperative, about 50 characters, 72 at most. Example: `test: cover the empty filter`, not `fix: correct the audit findings`.
4. The body has 1 to 3 lines, each at most 72 characters: the problem, in the present tense; what changes and why; optionally a limit or a follow-up. The body says what was done in words that make sense without the plan: no step, part or task numbers. No ticket prefix, requirement id or ticket footer. A revert body says why.
5. Each type holds only its kind of change:
   - `feat` and `fix` change behavior, and carry the tests that prove it.
   - `test` changes only tests, of behavior that already exists.
   - `refactor` moves, renames or extracts code, with no change of behavior. A moved file stays unedited in the move commit; the edits come in the next commit.
6. Mark a breaking change only for a change of intent the user approved.
7. A merge commit keeps git's default message (`Merge branch ...`), with no body. Finish it with `git merge --continue`.
8. A fixup commit (`git commit --fixup=<commit> -- <files>`: subject `fixup! <subject>`, no body) may target only a commit that is not pushed. Squash it before you push: `git rebase --autosquash <base>`, after the backup branch of rule 13.
9. Never add an AI co-author trailer to a commit message.
10. Never commit broken code or failing tests.
11. Commit only the files of your own task: `git commit -- <files>`, never `-a`.
12. Never force push.
13. Before a rebase or a squash (`git reset --soft`), make a backup branch of the branch it rewrites: `backup-<branch name>-<YYMMDDHHmm>`. Example: `backup-feature-search-2609101730`.

## Reports

1. A bug in an answer or a review adds a Reproduction: the steps, what was expected, what happened, and the root cause. If the root cause is not found yet, mark it Unknown and say what is missing.
2. A finished change is explained part by part, in short: what changed, why, and how it helps solve the problem.
