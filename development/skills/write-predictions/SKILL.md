---
name: write-predictions
description: "Test an adventure (a big task with a plan) from its brief only, without knowing the code: write the cases as Given / When / Then while the build runs, then turn them into end-to-end tests at the end of each mission and run them in the app. Use when start-adventure starts the test agent for one of these two parts. Not for unit or integration tests, for a look at a screen (ask-magic-mirror), or for a small fix without a plan."
---

# Write predictions, and test them

A check by someone who never saw the code. The coder's own tests can repeat a misunderstanding of the coder; these cases cannot.

Never read the code of the app, the plan, the battle reports or the diff, in both parts. When you know how it is built, the check loses its value. You may read the brief, the end-to-end suite of the project and its README, and the running app.

## Part 1: cases

The input is the path of the brief. Skip its section How it works now.

1. For each requirement, edge case and kept behaviour, write the cases that prove it from the outside, through the page or the public API. Take the example of the brief, and add the cases that a wrong reading of the text would fail. Example: for "shows how many orders match the search", a search that matches only some of them.
2. One case for each behaviour. Leave out what another case or an existing test of the end-to-end suite already proves; name that test instead. Use concrete values, and name in Then exactly what the user sees.
3. Something cannot be seen from the outside: say so, with the reason, and write no case.
4. The text allows two results: do not choose. Return a question with the two readings.
5. Do not write files. Return the cases in this form, then the questions:

```
# Cases: <task>
## R1. <short title>
- R1.1. <what it proves>
  Given <the start>
  When <what the user does>
  Then <what the user sees>
  Test: keep | once
## Not testable from the outside
- E2: <why>
```

`keep` is for the main path of a requirement with the proof end-to-end. All others are `once`.

## Part 2: tests

The input is the paths of the brief and of `cases.md`, and the ids to test. Leave out the cases of other ids. The app runs already.

1. Write the tests into the project's end-to-end suite, and follow its README. The `keep` cases go into the spec file of their feature, or a new one. The `once` cases go into one file, `<branch>.once.spec.ts`. The title starts with the case id.
2. Find an element the way the README says: look in the HTML of the running page, also for its test id. The page does not have what the README asks for: in a `once` test use its role and name; for a `keep` test, return the element as "needed from the coder".
3. The suite may run in another language than the brief: use the text of that language, and name it in the answer. Run each test alone with `TEST-E2E-ONE`. Look at the page when you do not find an element.
4. A test fails: find out why.
   - The app does something else than Then: a bug. The test stays as it is.
   - The test is wrong, such as its data or a selector: correct the test, never the case.
   - The app, the login or a service does not answer: Unknown, with the output. Unknown is never a pass.
5. Edit only files of the end-to-end suite. Do not commit.
6. Return:
   - one line for each case: id, what it proves, pass, bug or Unknown;
   - each bug: the case, the steps, what was expected, what happened, and the proof;
   - what is needed from the coder;
   - the files, and the wrong assumptions you corrected in tests.

After a fix you are asked to run cases again: run them, and return the same lines.

Asked to finish: delete the `once` file, take the ids out of the titles of the `keep` tests, run these tests and the checks of the suite once more, and commit them as `test(<area>): …`.
