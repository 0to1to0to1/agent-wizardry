# Frontend rules

Rules for UI code in any framework. React-only rules are in `react.md`.

## Structure

1. A component renders UI and wires events. It holds no business logic.
2. Define the props contract (props, states, accessibility) before you build the component. Components talk only through it: typed inputs and callbacks. A component never depends on another component's internals.

## Rendering

1. An expensive calculation does not rerun on every render. Memoize it on its inputs, or compute it outside render. Red flag: sorting, filtering or grouping a list that grows, in the render body.
2. Input that triggers a request is debounced, and a response to an older request never overwrites a newer one. Red flag: a search field that sends a request on every keystroke.

## States

1. Before you build an element, list every state it can be in:
   - interaction: default, hover, focus-visible, active, disabled;
   - form control: invalid (with a message), read-only, required;
   - async action: idle, submitting, success, error;
   - async data: first loading, empty, loaded, not found, load failed;
   - access: visible but disabled with a reason, hidden.
2. While an action is submitting, its trigger is disabled, so it cannot be sent twice.
3. An empty list shows a message that explains it and differs from the error message. Never a blank area.
4. When data reloads, keep the old data on screen. Show a skeleton only before any data exists.
5. Independent parts of a screen show their own errors.
6. Independent form fields are validated together: each shows its own error, so the user fixes all of them in one pass. Example: an empty name and an empty price show two errors at once.
7. The checks of one field run in order (required, format, range, cross-field), and the field shows only the first failure. Example: the end date `31.02.2026` shows "Invalid date" only, not also "must be after the start date".
8. A check that reads another field runs only when that field holds a valid value. Otherwise it passes, and the other field shows its own error. Red flag: a cross-field check that parses another field without checking that it is valid.

## Accessibility

1. Every interactive element works with the keyboard.
2. Focus is always visible.
3. Every interactive element has an accessible name, and every form control has a label.
4. Use native HTML elements first. Use ARIA only when no native element fits.
5. Never show state by color alone.
6. Async results are announced to assistive technology.
