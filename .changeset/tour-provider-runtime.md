---
"@lufia/design-system": minor
---

Add `TourProvider`, `useTours` and `TourStartButton`: the runtime for guided tours across pages. It follows the host's router (`location` and `navigate` props, no router import), navigates to the page a step lives on, waits for the step's anchor, completes `do` steps on a click, an anchor or a URL, and saves done and dismissed tours in `localStorage`. It renders `Tour` itself. `MoreActions` now lists the `data-tour` anchors of its items in `data-tour-menu-targets`, so a tour can point at the trigger of a closed menu.
