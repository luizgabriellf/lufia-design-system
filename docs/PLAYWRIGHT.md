# Playwright browser tests

Playwright runs the existing Storybook stories in Chromium and WebKit.

## Run locally

```bash
npm ci
npx playwright install chromium webkit
npm run test:browser
```

The test runner starts Storybook on port 6006. An already running local server is reused. In CI it serves the
`storybook-static` the verify job built (`scripts/serve-static.mjs`); set `PW_STATIC=1` after `npm run build-storybook`
to do the same locally.
Use `npm run test:browser:ui` for interactive debugging.

## Coverage

- Board, touch drag (Chromium only, raw touch through CDP): at 320 px a long press picks a card up with the page and board held still, holding at the board's edge scrolls it despite mandatory scroll snapping, and lifting over the next column moves the card.
- Modal focus: Shift+Tab from the first focusable wraps to "Save changes", Tab from the last wraps back, Escape closes, and the opener regains focus.
- Combobox inside a modal: Escape closes the list before the dialog.
- Theme: the modal surface background (computed style) differs between light and dark in both themes, and the primary action colour differs between the default and example-brand themes.
- Layout: buttons do not overflow horizontally at 320, 390, 768 and 1440 px; the open modal fits the viewport at 320 and 1440 px.
- Right-to-left: the Storybook `dir` toolbar sets `dir="rtl"` (`globals=dir:rtl`), and the status timeline connector moves to the opposite physical side.
- Page actions breakpoints: `hideBelow`, `primaryPlacement="external"` and the secondary collapse flip at 959/960 and 767/768 px.
- Page actions container collapse: a 49rem host collapses the secondary actions into the menu and a 51rem host keeps them; a narrow-only item is listed in the sheet at 390 px even in a wide host.
- Page actions sheet: at 390 px the `MoreActions` sheet's backdrop covers the viewport, the sheet is anchored to the bottom above a fixed high-z-index dock, a long list scrolls inside it, and Escape returns focus to the trigger.
- More actions sheet in a native dialog footer: at 390 px Enter and Space on the trigger open the sheet inside the dialog, the first item is focused and hit-testable, Escape returns focus to the trigger, and a tap opens and selects.
- Notification center: at 1440 px the bell opens a popover that takes focus, tabs switch the list and Escape returns focus to the bell; at 390 px the panel is a modal sheet above a fixed dock; a long list scrolls inside the panel with the footer in place; the open animation runs and is absent under reduced motion.
- Popover: near the bottom edge the panel flips above the trigger and stays inside the viewport; inside an `overflow: hidden` card it is portalled out and not clipped, and Escape returns focus to the trigger; at 320 px it fits the viewport width.
- Tabs: the selected label of the default and the accent-tinted tabs passes axe colour contrast in light and dark.
- Setup guide dock: at 320 px (left-to-right and right-to-left) the open panel sits above the launcher inside the viewport with no sideways scroll; Escape inside the panel closes it and returns focus to the launcher.
- Menu: near the bottom edge the list flips above the trigger and stays inside the viewport; inside an `overflow: hidden` card it is portalled out and not clipped, ArrowDown from the trigger focuses the items and Escape returns focus to the trigger; at 320 px long labels wrap with no horizontal overflow; under a coarse pointer the options are at least 44px tall.
- Menu, native link items: Enter on a `native` item with `download` downloads the file under normal and reduced motion (the anchor is not removed before the browser follows it) and the list closes.
- Menu, inline listbox in a modal sheet: at 320 and 390 px in light and dark the list fits the sheet and the viewport with no horizontal overflow, a long label wraps, options are at least 44px tall under a coarse pointer, the selected option is `aria-selected`, bold and shows a check, and axe finds no violations.
- ListTransition: a removed item collapses and unmounts with its `fieldset` wrapper (`ul > li > fieldset[role=none]`) and axe finds no violations.
- Banner, focus on mount: a banner with `focusOnMount` takes focus once when it mounts and is not a tab stop (tabindex -1).
- Disclosure, compact and indicator: the compact summary is shorter than the default one, and a custom or `null` indicator removes the built-in chevron.
- OneWayDisclosure: activating the button by keyboard shows the content, hides the button and leaves focus on the content (not on the body), so Tab continues from inside it; the button is a 44px target under a coarse pointer.
- FilterLinks: a long row wraps at 320 px without widening the page, the current link is `aria-current="true"` and shows a focus ring, and under a coarse pointer the links are at least 44px tall.
- FilterLinks scroll layout: at 390 px the chips stay on one line inside the row, the current link is centred without scrolling the page, both edges are marked, the last link scrolls into view on focus, and from 1024 px the row wraps with no fade.
- PageHeader compact: at 390 px the title is smaller and the header shorter than the default, the description is cut at two lines, and at 320 px the actions stay in view with the description hidden.
- Avatar and Thumbnail: a missing image falls back to the initials or the icon in a box that keeps its size; under forced colors a face keeps a border.
- Combobox wrapped label, forced colors: in light and dark the chosen label shows once, a focused box keeps its outline while the input under the label is hidden, and the typed text and the caret are visible from the first key.
- Opaque faces: in light and dark, a face of an `AvatarGroup` looks the same with and without the face it overlaps, and the colour of the row under an `Avatar` or a `Thumbnail` does not change it.
- Leading faces: at 320, 390 and 1440 px a face makes no `Combobox` option and no box taller, and a press on the chosen face opens the list with focus in the input; a `PageHeader` puts the description under the face on a phone and under the title at 1440 px, and centres a short title on the face; a `Table` cell cuts a long text and never the face, which stays on the first line (left-to-right and right-to-left), and in card mode at 320 px the text wraps.
- PageHeader compact title token: a theme that only sets the ordinary title size keeps a smaller compact title, and the compact token decides it when set.
- Identity tints: the initials pass axe colour contrast on every tint in each theme and mode, and no tint shares a text colour with a status.
- SectionIndex: at 390 px the links wrap onto more lines, each is at least 44px tall and the page does not widen; Enter on a link scrolls to its section (instantly under reduced motion) and focuses the heading.
- Tabs: arrow keys, Home and End move focus and the chosen tab (reversed in right-to-left), a long row at 320 px scrolls inside itself without widening the page and keeps a focused tab in view, at 390 px an early current link leaves the strip at its start and a late one lands on a link boundary at the fade edge (left-to-right and right-to-left), the chosen tab shows an indicator and a focus ring, and links mode has no tablist.
- Disclosure, plain padding: the variant has no inline padding by default (boxed keeps 16px), and a one-class `root > summary` rule or the `--lufia-disclosure-*-padding-inline` custom properties restore it.
- Tour: the spotlight surrounds the target and the card sits beside it inside the viewport while the page behind still takes input; arrow keys step and Escape closes; a missing target gives a centred card; at 390 px the card is a docked sheet clear of the target.
- Tour with no target under a modal: with a native `dialog` opened by `showModal()` and the package `Modal` in both `renderAs` variants, the centred card is visible above the modal and its buttons can be clicked.
- Tour above later overlays: a `MoreActions` bottom sheet at 390 px and a portal `Modal` at 1280 px opened after the card is showing do not cover it: `elementFromPoint` at the card buttons returns them, Next and Skip work with a real click, and Tab on the card is not pulled back into the sheet.
- Tour, dock and in-dialog fallback: at 390x844 a `Modal` sheet shorter than the viewport ends where the docked card starts (no target and a target inside it) and its footer buttons take a real click; at 1440x900 the card inside a wide dialog form touches neither the target, its sibling fields nor the footer; at 390 px the ring of a target filling the dialog body ends above the docked card.
- Tour, typing: on a 420 px-high viewport, focusing a field with `compactOnTyping={{ hideBelowHeight }}` hides the card (`data-typing-hidden`) and blurring it brings it back; `placement: "auto"` keeps the card beside the target inside the viewport.
- SlotPicker: the page does not overflow and every day and slot is at least 44px tall at 320, 390 and 1440 px; at 320 px the row of days scrolls inside the component, the arrow keys keep the focused day in view and it shows a focus outline.
- Select: a long selected label in a 96 px box keeps its computed end padding at least as wide as the chevron, so the text stops before it, in left-to-right and right-to-left.
- Select, compact: the same room for the smaller chevron in the `size="sm"` box, in left-to-right and right-to-left.
- Textarea, auto height: the box grows with its content from `rows`, stops at `maxRows` and scrolls, and shrinks back when emptied.
- Table: `frame="flush"` has no outer border, radius or background at 390 and 1440 px (the header rule stays); a link in the `after` slot is hit by `elementFromPoint` and is not nested in the row control while the rest of the row still hits the control; `--lufia-table-row-scroll-margin` keeps a focused row control below a sticky bar after the browser scrolls it into view.
- Table, card controls: the controls of an actions cell share one centre line; a `stretch` cell gives a progress bar the full value width while a badge keeps its natural width; with the primary cell as the third column the title is the first line of the card at 320 and 390 px, `cardOrder` places the actions right after it, and the corner cell is pinned to the end corner without overlapping the title text; `cardLayout="grid"` has two columns at 390 px and one at 320 px; the corner moves to the other side in right-to-left.
- Table, comparison: `cardColumns={3}` keeps three values on one line of the card at 390 and 320 px without horizontal overflow; an `emphasis` column has a tinted background in table (1440 px) and card (390 px) mode while the other cells have none.
- Table, headers and cards: `Th wrap` and `Th abbr` make a nine-column table fit at 1440 px that scrolls without them (wrapped headers share a bottom edge, the short text is the only visible one, the full name takes no room and shows in the revealed card header); in card mode a corner cell with an inline `width` keeps its content size; a long pill in a `cardLayout="grid"` cell stays on one line and takes its own row.
- Table, style hooks: the header typography hooks restyle the column headers and (at 390 px) the card labels while the defaults stay uppercase mono; `captionTone="muted"` and the caption hooks change colour, size and weight; `--lufia-table-cell-vertical-align: top` top-aligns a multi-line prose row without moving the actions' centre line; the cell colour hook dims non-primary cells but not the primary one in table and card mode; the scroll covers and shadows have zero width on an idle table where `animation-timeline` is supported (and keep today's widths where it is not), and full width while the table overflows.
- Press feedback and spring: a held `Button` reaches the press scale (`matrix(0.97, ...)`) and a disabled one does not; a pressed `Switch` thumb scales to 0.97 and travels to its end state; the spring token is a sampled `linear()` curve in Chromium; under reduced motion both scale tokens are `1`, a held button does not scale and the switch still reaches its end state.
- Overlay exits: the `MoreActions` and `NotificationCenter` sheets, the `Combobox` popup, the rail tooltip, a native-dialog `Modal` and a keep-mounted `Modal` panel stay in the document with an `-out` animation and `pointer-events: none` right after closing, leave the document afterwards, return focus (a native dialog once it has closed), go straight back to open when opened again during the exit, and leave at once under reduced motion. A modal opened in the handler that closes a native dialog gets focus at once (the leaving dialog is finished first) and gives focus back to the first opener; closing the top of two stacked native dialogs still animates and returns focus into the lower one; Escape during a native dialog's exit does not close it twice.
- Stat tile: at 390 px the button label is at least 24 by 24 px and the tile is no taller than a plain one.

Everything runs in Chromium and WebKit. Failing tests upload screenshots and traces, plus an HTML report, as CI artifacts.

## Design choices

- `retries` is 0. A retry would hide a flaky first attempt, so a flaky test has to be fixed or removed.
- No `toHaveScreenshot` baselines are committed. Pixels depend on the OS, fonts and browser build, so a baseline captured
  locally would fail on CI runners. Computed-style and geometry assertions are deterministic and fail on real regressions.
  Add screenshot baselines only if they are generated in CI itself.
- Locally the suite runs against `storybook dev`, with a 15 s expect timeout for the cold start. CI and `PW_STATIC=1` use the
  built Storybook, which has no cold compile, so the expect timeout is 5 s.
- Native modal moved in the DOM: a `renderAs="dialog"` modal portalled into a keyed list item stays `:modal`, centred in the viewport with a fixed position and a backdrop after the list is reordered (the browser drops a moved dialog out of the top layer).
