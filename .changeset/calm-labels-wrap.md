---
"@lufia/design-system": patch
---

Fix three layout gaps. `StatTile layout="compact"` wraps its label only between words: a long single word grows the tile up to `--lufia-stat-tile-compact-max-size`, then is cut with an ellipsis, and a string label is also set as the `title`. In the card layout of `Table`, only a lone icon-only `Td actions` control (an `IconButton`, or a wrapper holding one) is pinned to the card corner, so a labelled button no longer covers the title. `Checkbox` reads `--lufia-checkbox-align-self` for its placement in a centring flex parent, and a story shows it.
