---
"@lufia/design-system": patch
---

SetupGuideDock: the floating launcher now has an opaque surface and a shadow, so page content no longer shows through its text when the theme's surface token is translucent. The panel is capped at 70% of the viewport height by default (new `--lufia-setup-guide-dock-panel-max-block-size` hook), so the page stays visible above it on a phone.
