# Database rules

Rules for database schema, migrations and data.

## Records that can be lost

1. Before an operation that can remove or overwrite records, stop and ask the user. Such operations are `DROP`, `TRUNCATE`, `DROP DATABASE`, `DELETE` without a narrow `WHERE`, recreating a database, and restoring a dump over existing data.
2. Rule 1 holds on a local or dev database too, in the middle of a task. An OK for a wider action never covers it.
3. Never run such an operation against a remote or shared database (staging, production, any host that is not localhost). Refuse, and tell the user to run it.

## Migrations

1. A migration runs entirely in one transaction, or every step in it is safe to run again. Never mix the two in one migration.
2. A guard such as `IF NOT EXISTS` belongs only in a migration without a transaction, because it also hides drift (a schema that differs from what the migrations expect). Example: an existing column with another type is skipped silently.
3. Before you change a table, find the triggers and functions that read or write it. Change them in the same migration when the change affects them.
4. When a migration brings a new rule for a column, existing rows are filled so they follow it. `down` also works with rows written after `up`. Example: a column was made optional, so `down` fills the empty values before it makes the column required again.

## Deploys without downtime

1. During a deploy, the old and the new app run against the same schema. Ship additive changes first. Remove the old shape only after no running code uses it.
2. Rename a column or change its type in steps: add the new one, write to both, backfill, switch the reads, then drop the old one.
3. Add a constraint to a large existing table in two steps: add it without checking the existing rows, then validate it separately.

## Data migrations

1. A backfill (filling a new or changed column in existing rows) runs in batches by key range and is safe to run again. It logs the counts it changed, checks the end state, and never imports application models, because they change later.
2. Before a backfill on a large table, build the index its `WHERE` or `JOIN` searches by. Build an index on the column being filled after the backfill.
3. Estimate the runtime of a data migration on data of production size.

## Locks

1. Set a lock timeout on a schema change, so a migration that waits for a lock fails instead of making all traffic wait behind it.
2. Build an index on a live table without blocking writes, where the database can.
3. Commit a schema change in its own short transaction, then run the long data step after it. A schema change takes a lock that blocks even reads until its transaction ends.

## Tables and relations

1. The database enforces the rules: `NOT NULL`, foreign keys, unique and check constraints back every check in code. A check in code only gives a better error message.
2. A rule about one row is a `CHECK` constraint. Example: an end after its start.
3. A natural key is unique within its owner or tenant.
4. Choose `ON DELETE` from the business meaning: `CASCADE` when the child is part of the parent; `RESTRICT` or `NO ACTION` when the child is a record of its own or history; `SET NULL` when the link is optional.
5. State `ON DELETE` and `ON UPDATE` on every foreign key. ORM defaults differ from database defaults.
6. A many-to-many relation goes through a join table with a unique constraint on the pair.
7. A relation never links rows of two different tenants. Enforce it with a composite foreign key or a check in the write path.
8. With soft delete, `ON DELETE` does not fire, and uniqueness among live rows needs a partial unique index (an index only over rows that are not deleted).
9. No column points to rows of several tables (a polymorphic reference), because a foreign key cannot cover it.

## Transactions and queries

1. Wrap a write of several steps in a transaction. Roll back on failure.
2. Know the isolation level. Under Read Committed (the usual default), two reads in one transaction can see different data, so a read-check-write is not safe even inside a transaction. Use a constraint, a row lock (`SELECT … FOR UPDATE`) or a stricter level.
3. A new query that filters, sorts or joins a growing table on a column has an index on that column, added in the same change.
