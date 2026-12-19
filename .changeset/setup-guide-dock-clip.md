---
"@lufia/design-system": patch
---

SetupGuideDock: the panel is now the containing block and a stacking context of its own (`position: relative`, `isolation: isolate`), so a complete guide's step list, its celebration and any positioned content stay inside the panel surface and its scroll clip instead of painting over the page. Adds an `OpenComplete` story.
