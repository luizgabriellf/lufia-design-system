---
"@lufia/design-system": minor
---

Add `SlotPicker`: pick a day, then one of its time slots. A scrollable row of days and a grid of the chosen day's slots, both as radio groups with arrow keys, a `timezoneLabel` caption, taken slots announced as unavailable, empty and no-slots states, `name` for plain forms and entrance motion that respects reduced motion. The app computes and formats the days and slots; every string is a prop.

`RadioGroup`: the invisible validity input of a required group now sets `box-sizing: border-box` and no padding or border, so a flush group cannot overflow its container by the input's own padding in an app without a border-box reset.
