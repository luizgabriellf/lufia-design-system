---
"@lufia/design-system": minor
---

A `leading` face on a `Combobox` option (in the list and beside the chosen label), on `PageHeader` (beside the title, in both densities) and on a `Table` cell (`Td`, cut text and an intact face). `Avatar` and `Thumbnail` take their tints from new `--lufia-color-identity-{1,2,3,4,neutral}-{fg,bg}` tokens, kept apart from the status and AI colours; themes that do not define them fall back to the pairs used before. The `tint` prop takes `"1"` to `"4"` and `"neutral"`. The compact `PageHeader` title has its own size token, `--lufia-page-header-compact-title-size`. In forced colours, a `Combobox` with `wrapValue` no longer shows its chosen label twice.
