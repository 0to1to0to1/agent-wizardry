# Tests

1. Each new logic, contract and fixed bug has a test. Code without its own logic has none.
2. The test fails without the change. Mutation results: explain each mistake that no test caught.
3. The expected value comes from the requirement, not from what the code returns.
4. Only the borders are mocked, never the code under test.
5. No two tests prove the same thing, and none tests the framework.
6. Each changed or deleted old test has a reason.
