---
"@lufia/design-system": minor
---

`Tabs` in links mode answers a press at once: the pressed link is marked `data-pending` (colour and indicator move before the route renders, navigation is never prevented, modified clicks are ignored, the mark clears when `aria-current` changes or on `pageshow` and `popstate`), and a single indicator slides between links with `transform` only. Reduced motion jumps.
