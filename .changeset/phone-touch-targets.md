---
"@lufia/design-system": patch
---

Phone-width touch targets: the native input and select inside a field now measure 44px, menu items are 44px on phones as well as coarse pointers, `Button variant="link"` gets an opt-in `standalone` prop that makes a link on its own line a 44px box (inline links are unchanged), and the Modal close button never falls under 44px on phones, whatever `--lufia-modal-close-size` says.
