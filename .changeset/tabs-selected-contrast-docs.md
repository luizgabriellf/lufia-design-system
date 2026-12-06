---
"@lufia/design-system": patch
---

`Tabs` documents and tests the accent-tinted selected label: `--lufia-tabs-selected-color: var(--lufia-color-text-accent)` meets 4.5:1 in every theme and mode, while `--lufia-color-accent-default` (a fill colour) does not. A new `AccentSelected` story and a light and dark axe contrast test cover it.
