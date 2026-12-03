---
"@lufia/design-system": minor
---

Button and IconButton: `md` now matches the height of a default field (`--lufia-control-height`, 2.75rem; was 2.5rem) and `sm` the height of a `size="sm"` field (`--lufia-control-height-sm`), so buttons in a row with fields line up. A disabled button drops its brand fill for new `--lufia-color-bg-disabled`, `-text-disabled` and `-border-disabled` tokens (defined in every theme) instead of fading with opacity.
