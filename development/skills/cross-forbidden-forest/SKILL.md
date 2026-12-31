---
name: cross-forbidden-forest
description: "Build a database change: migration, model, relations, indexes and seed, and test the migration on a temporary database. Use in a database homework, or when the user wants a table change by hand. Not for service code or planning."
---

# Build a database change

The data part of a homework. `do-homework` holds the rest: files, checks, commits and the report.

1. Take the table changes from the card, or from the Data section of the plan that comes with it. Started by hand: agree them with the user first. They name:
   - each table and column, with its type and if it may be empty;
   - each relation, with `ON DELETE` and `ON UPDATE`;
   - the unique rules and the indexes;
   - if it runs before or after the new app version starts.

   Something is missing, or breaks a database rule: return a question.
2. Read the models of the touched and related tables, their latest migrations, and the triggers and functions that use them.
3. Write in this order: the schema migration, the model with both sides of each relation, a separate migration for data, the seed.
4. Run `DB-MIGRATION-PROOF` with the new migration files, and put the result in the report. The project has no such command: say that the migration is not tested.
5. Never run a migration on the local database, because other tasks use the same one.
