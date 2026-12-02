---
"@lufia/design-system": minor
---

Tabs: a strip that scrolls now brings the chosen tab (or current link) into view, centred, on first render and whenever it changes, and keeps a tab reached by the arrow keys clear of the edge. Only the strip scrolls, never the page; it is instant under `prefers-reduced-motion`. Edges that hide more tabs fade, driven by `data-more="start" | "end" | "both"` on the list (mirrored in right-to-left, absent when everything fits); the fade width is `--lufia-tabs-fade-size`.
