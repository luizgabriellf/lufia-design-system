---
"@lufia/design-system": minor
---

lufia-ai: tokens, resources, changes_since; Foundations in llms. The `lufia-ai` CLI and MCP server gain `tokens` / `list_tokens` (the `--lufia-*` tokens with light and dark values, primitives marked as not for direct use) and `changes` / `changes_since` (release notes newer than a version), serve the docs as MCP resources (`lufia://llms.txt`, `lufia://agent-index.md`, `lufia://component/<Name>`, `lufia://tokens`), return `structuredContent` and an `outputSchema` on every tool, and suggest the closest components for an unknown name. `llms.txt` links the Foundations pages, `llms-full.txt` carries their text, and each category has its own smaller `llms-<category>.txt`. The generated component specs say "No keyboard interaction of its own." for a component without keyboard behaviour; `NavRow`, `Toast`, `TableToolbar` and `useDismiss` document their keys.
