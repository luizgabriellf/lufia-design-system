---
"@lufia/design-system": patch
---

Tabs: a strip that scrolls no longer leaves the first tab cut mid-word at its start edge. When the chosen tab fits from the start the strip stays there; otherwise it scrolls to a tab boundary at the fade edge (nearest to centring the tab), and a tab focused from the keyboard moves the strip as little as possible to the same kind of boundary. The list's `scroll-padding` now equals the fade width in tabs mode too, and the hook reads it, so reveals, focus and the links-mode snap agree. Works in right-to-left and vertical strips.
