# Variables contract

Every name that a public file uses for a project value. Public files use the name, never the value.

| Name | Meaning | Required | Value from |
|---|---|---|---|
| `APP-URL` | Address of the running app | yes | checkout |
| `APP-STORYBOOK` | Address of the running Storybook | no | checkout |
| `CHECK-CHANGES` | Command that checks the changed files before a commit | yes | project |
| `CHECK-STORIES` | Command that checks the changed stories | no | project |
| `CHECK-BATTLE` | Command that checks the commits of a battle: types, and all unit tests that reach the changed code; it takes the start commit | no | project |
| `CHECK-FINAL` | Command that checks everything the branch changed, with the full tests and the search for copied code, at the end of a mission; it takes the base branch | no | project |
| `CHECK-MUTATION` | Command that breaks the changed code on purpose, to see if a test notices; it takes the start commit | no | project |
| `TEST-INTEGRATION` | Command that runs the changed integration tests | no | project |
| `TEST-INTEGRATION-ONE` | Command that runs one integration test by its name | no | project |
| `TEST-E2E-ONE` | Command that runs one end-to-end test by its name, against the running app | no | project |
| `DB-MIGRATION-PROOF` | Command that tests the given migration files on a temporary database | no | project |

1. `project`: the value is in the project's `variables.md`.
2. `checkout`: `variables.md` names the env file and the variable that hold the value. It is read each time it is needed.
3. A skill needs a name that has no value: it stops and asks. It never uses the value of another checkout. One exception: a `project` name that is not required and has no value means that the project does not have it. The skill skips that step and says so.
