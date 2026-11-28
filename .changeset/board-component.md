---
"@lufia/design-system": minor
---

New `Board` (alpha): columns of cards, where a card moves to another column by dragging it (mouse) or through its move menu (keyboard and touch). Wide screens show equal columns side by side; narrow ones scroll them sideways inside the board with scroll snap. Each column has a heading, a count (which can exceed the cards rendered), an empty text and an optional footer; a card can be a link, with the move menu as a separate control. `onMove` reports the intent and the app re-renders: the board keeps no order of its own.
