---
"@lufia/design-system": minor
---

`Tabs` in links mode snaps a strip that scrolls sideways: `scroll-snap-type: x proximity` on the strip, `scroll-snap-align: start` on each link and `scroll-padding` equal to the fade width (`--lufia-tabs-fade-size`), so a snapped link clears the edge fade. Tabs mode and strips that fit are unchanged.
