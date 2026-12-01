---
"@lufia/design-system": minor
---

TourProvider: `useTours().offer(tourId)` starts a tour only when the person has neither finished nor left it and nothing else is running, and `useTourOffer(tourId, enabled)` offers it once per mount, for a welcome tour that runs by itself once.
