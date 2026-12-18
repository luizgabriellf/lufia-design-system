---
"@lufia/design-system": minor
---

`Chip` takes `removeHref`, the link form of `onRemove`: the remove control is an `<a href>` (through the `LufiaProvider` link adapter) with the same look and the name from `removeLabel`, so a server-rendered filter chip is removable without JavaScript. `removeHref` and `onRemove` are mutually exclusive in the types. Optional; without the prop the output is unchanged.
