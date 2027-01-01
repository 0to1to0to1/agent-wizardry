# Security

## Risky areas

Access and login, money, personal data, writes and deletes of data, migrations, contracts used by other apps, background jobs, settings and packages.

## Checklist

1. Access is checked on every path to the data, also in other routes, bulk actions and exports, and for the right tenant.
2. Input from outside is checked where it enters, and output is safe where it is shown.
3. Secrets and personal data stay out of logs and answers. A limit on guessing is set on the secret itself, not only on the address of the caller.
4. A write of several steps is all or nothing. A job that runs twice does no harm.
5. A migration works on existing rows. Name its run time and locks for the real table size; if the size is unknown, ask for it.
6. OWASP Top 10:2025, each item for a web change. OWASP Top 10 for LLM Applications 2026, if the change uses a language model.
7. Each protection has a test.

Report an old hole too, from level 4.
