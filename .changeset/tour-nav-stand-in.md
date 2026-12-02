---
"@lufia/design-system": minor
---

TourProvider: a closed container that lists anchors in `data-tour-menu-targets` now stands in for them when it is any disclosure or popup trigger (`aria-haspopup` menu, dialog, listbox or true, or `aria-expanded="false"`), including the root itself, so tour steps can target navigation items on phones and inside collapsed groups. AppShell: `ShellNavGroup` takes `data`, `data-*` attributes on the group's toggle button.
