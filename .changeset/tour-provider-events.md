---
"@lufia/design-system": minor
---

TourProvider: new optional `onStart(tourId)` and `onStepChange(tourId, stepIndex)` callbacks, and `onFinish` and `onDismiss` now receive a second argument `detail: TourEventDetail` (`{ stepIndex, stepCount }`, the step the tour ended on). A throwing callback is logged and no longer interrupts the tour. `TourEventDetail` is exported.
