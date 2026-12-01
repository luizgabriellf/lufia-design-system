---
"@lufia/design-system": minor
---

TourProvider: `useTours().offer(tourId)` starts a tour only when the person has neither finished nor left it and nothing else is running, and `useTourOffer(tourId, enabled)` offers it once per mount, for a welcome tour that runs by itself once.

AppShell: `search.data` now also lands on the sidebar's search entry, so one tour anchor marks the search on every layout.
