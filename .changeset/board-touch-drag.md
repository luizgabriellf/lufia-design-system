---
"@lufia/design-system": minor
---

Board: long-press drag for touch and pen. Pressing and holding a card for `longPressDelay` (450 ms by default) picks it up: a ghost follows the finger or pen, the columns that accept it are outlined, and lifting over one calls `onMove` like a mouse drop. Near the board's edge the board scrolls sideways so an off-screen column can be reached. A swipe still scrolls and a tap still opens the card's link; Escape, a second finger or `pointercancel` cancel the drag. The mouse keeps the native drag, and the move menu remains the keyboard and assistive-technology path. A pen on a desktop screen now uses the long-press path instead of an immediate native drag.
