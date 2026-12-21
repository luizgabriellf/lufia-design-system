---
"@lufia/design-system": patch
---

Chip remove controls, the SearchInput clear button, the Banner dismiss button and the Toast action and dismiss buttons are now 44px targets at `(pointer: coarse), (width < 40rem)`. The control box itself measures 44px (not only a pseudo-element), and negative margins keep the chip, field and banner at their previous height. Desktop is unchanged.
