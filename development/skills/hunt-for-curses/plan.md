# Plan

No code is written yet. The input is the brief, the plan and the missions to check. Read the code they name, and what uses it.

1. Every requirement, edge case and kept behaviour has a battle, or a mission that will cover it.
2. No place in the code is missing: search for every caller, route, screen and check that the change must reach, and compare them with Files and Used by.
3. What the plan says about today's code is true.
4. Each battle can be finished in the given order, and nothing is used before it is built. Its tests would fail if the code were wrong.
5. Each mission has one of the three reasons of `make-adventure-plan`, Missions, and is ready for production when it ends, as the same section says.
6. Nothing is planned that nobody needs.
7. Design: only for code the plan adds. Each new part has one job, sits where the project puts such parts, and gets what it needs the way the project does. A new layer, interface or base class has a second case today. Poor design in existing code is not a finding: name it in one line as an idea.

Leave out paperwork: a wrong rule number, a missing table row or a wording that misleads nobody.
