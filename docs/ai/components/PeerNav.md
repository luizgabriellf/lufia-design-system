# PeerNav

> Links or tabs for moving between sibling views of the same page.

- Status: beta
- Category: Navigation
- Import: `import { PeerNav } from "@lufia/design-system/components/PeerNav"`
- Also from: `@lufia/design-system`
- Source: [src/components/PeerNav](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/PeerNav)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-navigation-peernav--docs)

## Purpose

A horizontal set of sibling views of one page, such as an overview and a work queue. Each item has a label and, optionally,
a description and an icon. An indicator slides to the chosen one.

## When to use

- Two to six peer views of one screen that share a heading and data.

## When not to use

- Page-level site navigation (use the app shell), steps in order (use `Stepper`), or a switch between two display modes.

## API

### `PeerNav`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `label` | `string` | yes |  | Accessible name of the navigation or the tablist. Required: there is usually more than one on a page. |
| `items` | `readonly PeerNavItem<Href>[]` | yes |  | The destinations, in order. When every item has an `href` the nav is a list of links, otherwise a tablist. |
| `value` | `string` | no |  | Key of the current item. Controlled. For links it is the page being shown. |
| `defaultValue` | `string` | no |  | Initial key when `value` is not given (tabs only; links follow the page). |
| `onValueChange` | `(key: string, event?: MouseEvent<HTMLElement, MouseEvent> \| undefined) => void` | no |  | Called when the person chooses another item. For links it fires on an unmodified primary click, before the browser navigates; call `event.preventDefault()` to take over (it is `undefined` for keyboard-selected tabs). |
| `layout` | `"auto" \| "fit" \| "scroll"` | no | `"auto"` | `"fit"` shares the width between the items; `"scroll"` sizes each one to its text and scrolls sideways with a fade on the edge that hides more. In `"scroll"` the label and the description stay on one line each, ending in an ellipsis at the item's maximum width, with the full text as a tooltip. `"auto"` (default) scrolls from five items. |
| `onItemClick` | `(key: string, event: MouseEvent<HTMLElement, MouseEvent>) => void` | no |  | Called for every click on an enabled item: the current one and modified clicks (Ctrl, Cmd, Shift, Alt, middle button) included, before `onValueChange` and before the browser navigates. `onValueChange` only reports a real change. Call `event.preventDefault()` to take over: `onValueChange` is not called, the indicator stays where it is, a link is not followed and a tab is not selected. Links and tabs. |
| `phoneGrid` | `"row" \| "2x2"` | no | `"row"` | What four items do on a phone (narrower than 35rem, `fit` layout). `"row"` (default) keeps them in one row with the icon above the label; `"2x2"` wraps them into two rows of two so each label keeps its width. |
| `groups` | `readonly PeerNavGroup[]` | no |  | Headings that split the items into groups, inside the one navigation landmark and its single `label`. Items join a group with their `group` key; groups show in this order and an empty group is not rendered. Links only: a tablist cannot hold headings, so tabs ignore it. A grouped nav never scrolls: groups sit side by side where there is room and stack on a phone. Omit it for the plain strip. |
| `phoneGroups` | `"stack" \| "collapse"` | no | `"stack"` | What a grouped nav does on a phone (narrower than 35rem, the breakpoint of `phoneGrid`). `"stack"` (default) lists every group with its items. `"collapse"` shows only the group that holds the current item open; each other group is a single row with its label and item count that expands on press (a button with `aria-expanded`). With no current item in any group, the first group starts open. Wider screens keep the full grouped layout. Needs `groups`; ignored otherwise. |
| `groupCountLabel` | `(count: number) => string` | no | `defaultGroupCountLabel` | Text read to assistive technology after a collapsed group's label, next to the visible count. Receives the number of items in the group. Default is English (`"3 items"`); pass your own for other languages. |

Other native element attributes pass through to the root element.

## Types

- `PeerNavGroup`: `{ key: string; label: string; description?: string | undefined; }`
- `PeerNavItem`: `{ key: string; label: string; description?: string | undefined; icon?: ReactNode; href?: Href | undefined; controls?: string | undefined; disabled?: boolean | undefined; group?: string | undefined; }`

## Example

```tsx
import { PeerNav } from "@lufia/design-system/components/PeerNav";
import { GridIcon, InboxIcon } from "@lufia/design-system/icons";

<PeerNav
  label="Dashboard views"
  value="overview"
  items={[
    { key: "overview", label: "Overview", description: "Totals", icon: <GridIcon />, href: "/dashboard" },
    {
      key: "work",
      label: "Work",
      description: "Needs attention",
      icon: <InboxIcon />,
      href: "/dashboard/work",
    },
  ]}
/>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/).

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Moves between links \| Enters and leaves the tablist (one stop) |
| Enter | Follows the focused link \| Selects the focused tab (it is a button) |
| Left / Right arrow | Not used \| Previous / next tab, wrapping; reversed in RTL |
| Home / End | Not used \| First / last tab |
| Space / Enter on a group row | Opens or closes the group (`phoneGroups="collapse"`, phone) \| Not used |

- Always give `label`: a page often has several navigations or tablists.
- Icons are decorative. The description is part of the link's or tab's name.
- A click on a link moves the indicator and the chosen styling at once, but `aria-current` stays on the page shown until the route changes. Modified clicks (open in new tab) change nothing.
- With long labels use `layout="scroll"`: each item takes the width of its text (up to 20rem), and the label and description stay on one line each, so every tab has the same height. Text past the cap ends in an ellipsis; the full text is the native tooltip and stays in the DOM.
- Five or more items scroll sideways instead of shrinking; the current one is brought into view and a fade marks the edge that hides more. On narrow screens the description is hidden and the icon moves above the label.
- Target height is at least 3rem. Focus shows a 2px ring. The indicator slide uses `transform` only and is a no-op under `prefers-reduced-motion`. In forced-colors mode the active item keeps a `Highlight` border.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-border`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface`, `--lufia-color-bg-surface-raised`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-text-accent`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-color-text-subtle`, `--lufia-font-line-height-tight`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-bold`, `--lufia-motion-duration-enter`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-easing-spring`, `--lufia-motion-scale-press-subtle`, `--lufia-opacity-disabled`, `--lufia-peer-nav-active-icon-color`, `--lufia-peer-nav-description-line-height`, `--lufia-peer-nav-description-size`, `--lufia-peer-nav-disabled-opacity`, `--lufia-peer-nav-focus-width`, `--lufia-peer-nav-indicator-border`, `--lufia-peer-nav-indicator-shadow`, `--lufia-peer-nav-item-radius`, `--lufia-peer-nav-label-line-height`, `--lufia-peer-nav-label-size`, `--lufia-peer-nav-label-size-phone`, `--lufia-peer-nav-max-inline-size`, `--lufia-peer-nav-radius`, `--lufia-radius-card`, `--lufia-radius-control`, `--lufia-radius-md`, `--lufia-shadow-md`, `--lufia-space-2`, `--lufia-space-4`.

## Content guidelines

Labels are one or two words. Descriptions are a short phrase and may be omitted; they disappear on phones.

## Stories

- `components-navigation-peernav--links`
- `components-navigation-peernav--tabs`
- `components-navigation-peernav--object-href`
- `components-navigation-peernav--without-descriptions`
- `components-navigation-peernav--without-icons`
- `components-navigation-peernav--two-views`
- `components-navigation-peernav--disabled-item`
- `components-navigation-peernav--many-items`
- `components-navigation-peernav--long-text`
- `components-navigation-peernav--long-labels-scroll`
- `components-navigation-peernav--nine-long-items-scroll`
- `components-navigation-peernav--long-word-fit`
- `components-navigation-peernav--phone-320`
- `components-navigation-peernav--phone-two-by-two`
- `components-navigation-peernav--themed-by-variables`
- `components-navigation-peernav--phone-390`
- `components-navigation-peernav--right-to-left`
- `components-navigation-peernav--all-themes`
- `components-navigation-peernav--all-themes-tabs`
- `components-navigation-peernav--grouped`
- `components-navigation-peernav--grouped-phone-320`
- `components-navigation-peernav--grouped-compact-phone-390`
- `components-navigation-peernav--grouped-compact-phone-320`
