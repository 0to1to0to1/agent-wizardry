---
name: check-live-picture
description: "Look at the running app in a real browser with playwright-cli and prove what unit tests cannot see: size, overlap, scrolling, focus, layouts, console errors. Use for a requirement with the proof browser, after a visible change, to see a visible bug, or when the user asks to check a screen. Not for stories, for lasting end-to-end tests (test-by-secret-map, do-homework), or for changing code."
---

# Look at the running app

Runs in the main session, or in `student-frontend` for its own change. The check changes no code and no data.

An agent cannot ask the user, and does not start the app. Where a step needs one of them, it stops the check, and returns each open point as Unknown with the reason.

Give each check its own browser: add `-s=<name>` to every `playwright-cli` command below, with the homework id as the name, or `main` in the main session. Without a name, a second check takes over the browser of the first.

## 1. Agree what to see

Take these from the requirement, the card or the user. Something is missing: ask.

- the screens;
- for each screen, what must be true, with a value when it can be measured. Example: "the rows do not overlap: 0 px";
- the layouts: wide and narrow, as the project rules define them. No definition: 1600 and 420 px wide;
- for "looks as before": the same values from before the change.

## 2. Open the app

1. Read `APP-URL` for this checkout or worktree. The app does not answer: in a worktree start it in the background; in a normal checkout it belongs to the user, so ask.
2. `playwright-cli open`, then `playwright-cli state-load .playwright-cli/auth-state.json` when that file exists, then `playwright-cli goto <APP-URL>`.
3. The page shows a login form: the saved login is missing, too old, or belongs to another address. First read `console error`: a server error here means that nobody can log in, for example because the database lacks a migration. Find the cause and tell the user. No server error: close the browser, open a visible one with `playwright-cli open <APP-URL> --headed`, and ask the user to log in there. Then save it with `playwright-cli state-save .playwright-cli/auth-state.json`, close the window, and start again with step 2. Never type a password, and never print the saved file.
4. Always block saving, also when the check only reads, so that it leaves nothing in the database:

   ```
   playwright-cli run-code "async page => { await page.context().route('**/*', r => ['GET','HEAD','OPTIONS'].includes(r.request().method()) ? r.fallback() : r.abort()); }"
   ```

   The block holds until the browser closes. An error on the page that comes only from a blocked request is not a finding. The screen needs a blocked request that only reads: allow that one address.
5. What must be true is about saving itself: first agree with the user which record is used. Then leave the block out, and name in the answer every record that was created or changed.

## 3. Look

Use one browser for all screens and layouts. Start with the cheapest command that gives the proof, because each output fills the context:

1. `eval` for a value: a size, a position, a style, a count.
2. `find "<text>"` for one element.
3. `snapshot --depth=4` only to find your way on an unknown page.
4. `screenshot` only when the look itself is the question.

Set each layout with `resize <width> <height>`, and check the width inside the page. Read `console error` at the end of each screen. For something that loads, wait for a condition. For something that moves, measure in every frame, after the frame is drawn: `requestAnimationFrame` alone runs before the browser has placed the elements.

At the end: `playwright-cli close`.

## 4. Answer

One line for each point and layout:

`<what must be true> — <layout> — Verified: <command and value> | Wrong: <value, and what was expected> | Unknown: <what is missing>`

Then the new console errors, and the records that were changed, or "none". A point that was not seen is Unknown, never a pass.
