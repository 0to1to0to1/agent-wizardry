# Testing rules

## Structure

1. Arrange, Act, Assert, in this order, separated by blank lines.
2. One Act per test.
3. Assert one behavior, so the test has one reason to fail.
4. The title states the expected behavior.
5. Document non-obvious logic in the title of the test that covers it, not in a code comment: `it("<what happens and why>")`. Example: `it("rejects a start date before the course was created, because the schedule counts from creation")`.

## Content

1. Test behavior and outputs, not implementation.
2. Mock only boundaries: API, router, time, randomness, network, external services, and the database, except in a test of what is stored or queried. Keep validation and the code under test real.
3. Tests are isolated and deterministic: no shared state.
4. Cover edges: boundaries, empty and null values, errors.
5. Test a feature first at the component or service that owns it. A parent test only checks that the feature shows up.
6. Never add an export only to reach internals. Test the public surface, or move the logic into its own module.
7. A test that depends on the current date sets a fake clock and uses fixed dates. If it cannot set a fake clock, its dates are relative to now, never hardcoded. A test that does not depend on the current date uses fixed dates.
8. The setup leaves the named behavior as the only cause of the outcome: remove that behavior, and the test fails.
9. Write a test only for:
   - logic that branches, calculates, maps or validates;
   - a contract between modules or layers;
   - a bug that was found.

   Never for code without its own logic (wiring, plain markup, re-exports, constants, pass-through calls: the parent's tests cover it), for coverage alone, for framework behavior, or for test helpers, fixtures or mocks.
10. Test data such as ids and counts may stay literal values: `engineering.md`, Readability 7 ("No magic numbers or strings") does not apply in tests.
11. Wait for a condition, never for a fixed time.
12. Before you add a test, search for one that already proves the same behavior, in the codebase and in your own change. If there is one, do not add a second; when it misses a case, add the case there.

## Workflow

1. Bug fix: a failing test first. Refactor: tests for the current behavior first. New feature: tests first for its logic and contracts, as Content 9 says.
2. Never delete or weaken a test because the code does not pass it. Never change a test you already showed without saying why.
3. List every changed test as `number - file - reason`. A pure mock or stub change needs no reason.
4. Existing tests that break these rules: do not rewrite them as part of your task. A test you add or change follows these rules. At the end of the task, name the old tests as a possible improvement (`engineering.md`, Scope 8).
5. Delete the tests you added only to protect a refactor before the work is finished, unless Content 9 ("Write a test only for") asks for them.
6. Run a check or a test as a normal command and wait for its result. Do not start it detached and guess how long it takes.
