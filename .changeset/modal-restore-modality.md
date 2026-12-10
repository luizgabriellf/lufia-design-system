---
"@lufia/design-system": patch
---

`Modal` with `renderAs="dialog"`: an open dialog whose ancestor is moved in the DOM (a keyed list reorder, `insertBefore`) is opened as a modal again. The browser takes a moved dialog out of the top layer and clears its modal state while `open` stays, which left it pinned in the page flow with no backdrop and no inert page. The repair does not call `onClose`.
