# Plugins

What a Claude Code plugin (a folder that packs skills, agents and hooks as one unit) can hold, and how it loads.

Sources, read 2026-12-27:
- U1: https://code.claude.com/docs/en/plugins/components
- U2: https://code.claude.com/docs/en/plugins/manifest-reference
- U3: https://code.claude.com/docs/en/plugins/create
- U4: https://code.claude.com/docs/en/plugins/loading

## How it works

- A plugin can hold skills, agents, hooks, MCP servers and executables, among others (U1). Neither the component list nor the manifest fields name rules, permissions or general settings (U1, U2). A `CLAUDE.md` in a plugin is not loaded (U1).
- Plugin skills and agents get the plugin name as a prefix, such as `/my-plugin:hello` (U3).
- Plugin agents ignore `permissionMode`, `hooks`, `mcpServers` and `initialPrompt` (U1).
- A plugin from a local marketplace folder loads in place; edits count from the next session or `/reload-plugins`. Most other marketplace plugins are copied into a cache (U4).
- A component path or symlink that leads outside the plugin folder is rejected, except links between plugins of one marketplace (U4).
- The docs advise a standalone setup "while it serves one project or only you", and a plugin to share a setup or install it in several projects (U3).
