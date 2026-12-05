---
"@lufia/design-system": patch
---

Fix `AppShell` navigation highlighting after Back. A clicked sidebar item looks current at once, but that state was kept after `currentPath` moved on, so returning to the original path made the previously clicked item (and its branch styling) look current again while the real current item lost its highlight. The pending state now clears as soon as `currentPath` changes.
