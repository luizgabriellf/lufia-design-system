---
"@lufia/design-system": minor
---

`Stepper` steps take an optional `status` (`complete`, `incomplete` or `error`), so a visited step the user left unfinished no longer reads as done. Each status has its own mark and outline and is read out after the step's name through the new `LufiaProvider` labels `stepComplete`, `stepIncomplete` and `stepError`. Without a `status` nothing changes. `Stepper` is now a client component because it reads the provider labels.
