# Guard: agents

Read by the guard. It lists each flow agent that has an edit tool, and the files it may edit. An agent without an edit tool needs no row. The main session is not limited here.

A path ending in `/` covers everything under it. A `*` stands for one folder level, and a path with `*` names exactly the files it matches.

## Agents

| Agent | May edit | Never edits |
|---|---|---|
| `wizard-frontend` | all | `ai_tools/` |
| `wizard-backend` | all | `ai_tools/` |
| `dwarf-database` | all | `ai_tools/` |
| `imp` | all | `ai_tools/` |
| `oracle` | all | `ai_tools/` |
| `archmage` | `ai_tools/tasks/` | none |
| `wizard-hero` | all | none |
