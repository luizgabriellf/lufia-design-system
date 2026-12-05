---
"@lufia/design-system": patch
---

Fix CommandPalette and NavSheet ignoring Escape when they were already open as the page hydrated: the focus trap started before the portal existed and never started again.
