---
"@lufia/design-system": patch
---

Fix `MoreActions` and `NotificationCenter` sheets opened from inside a native `<dialog>` modal (`Modal` with `renderAs="dialog"`). The sheet was portalled to the body, which the browser keeps inert while a modal dialog is open, so it could not take focus (keyboard) or a press. It now renders inside the open dialog; outside one, and inside a portal `Modal`, it still renders on the body.
