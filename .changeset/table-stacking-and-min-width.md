---
"@lufia/design-system": minor
---

Table: rows now stack into cards under 60rem of the table's own width (was 40rem); `cardsBelow` (rem) moves the width and `responsive="scroll"` turns stacking off. `Th`, `SortableTh` and `Td` take `minWidth` so columns keep a readable width and the table scrolls sideways. The edge scroll shadows no longer paint covers and show only on a side with more to scroll to.
