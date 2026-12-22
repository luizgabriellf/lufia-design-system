# Card

> A bordered surface that groups related content, optionally interactive.

- Status: beta
- Category: Data display
- Import: `import { Card, CardInset } from "@lufia/design-system/components/Card"`
- Also from: `@lufia/design-system`
- Source: [src/components/Card](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/Card)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-card--docs)

## Purpose

A surface that groups related content, with an optional title, header action, body and footer. With `href` the whole card
is clickable through one link.

## When to use

- A self-contained unit: a record, a report, a summary, a setting group.
- An interactive card for a list of destinations where each item has a title and a bit of context.

## When not to use

- Content people need to select or copy: use a plain `Card`.
- Page layout or grouping that has no visual boundary: use spacing.
- A card with several equal destinations inside: link them separately, and leave the card plain.
- A card whose only content is a button: use `Button`.

## Exports

| Name | Kind |
| --- | --- |
| `Card` | component |
| `CardInset` | component |

## API

### `Card`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `as` | `"div" \| "section" \| "article" \| "li"` | no | `"div"` | Element of the card. `section` with `aria-labelledby` (see `titleId`) or `aria-label` makes it a named region; `article` suits a self-contained item of a feed. `li` makes the card an item of a list: its parent must be a `ul` or `ol` that the app renders, and it gets no region semantics of its own. Defaults to `div`. |
| `title` | `ReactNode` | no |  | Heading of the card. With `href` it is also the text of the card's single link. |
| `headingLevel` | `5 \| 2 \| 3 \| 4 \| 6` | no | `3` | Heading level of `title` (2 to 6). Pick the one that fits the page outline. |
| `titleId` | `string` | no |  | `id` of the heading, so `aria-labelledby` on the card (or anywhere else) can point at the `title`. |
| `titleRef` | `Ref<HTMLHeadingElement>` | no |  | Ref to the heading element, for code that scrolls to it or moves focus to it. |
| `titleFocusable` | `boolean` | no | `false` | Lets code move focus to the heading (`tabIndex={-1}`): after a view change, a deletion or an in-page jump, focus lands on the title of the card that now matters. The heading stays out of the tab order. Ignored with `href`, where the title link is already the focus target. |
| `description` | `ReactNode` | no |  | One short line under the `title` (or on its own, when there is no title). |
| `leading` | `ReactNode` | no |  | Decorative slot at the start of the header row, before the title: an `Avatar`, a `Thumbnail` or an icon. Hidden from assistive technology, so the `title` must name the record. Not clickable on its own: with `href` the title link is the target. |
| `headerAction` | `ReactNode` | no |  | Control or badge at the end of the header row. Not available together with `href` unless it is non-interactive. |
| `footer` | `ReactNode` | no |  | Pinned to the bottom of the card, separated from the body. |
| `href` | `string` | no |  | Makes the whole card clickable through one link: the `title` renders as a link whose hit area is stretched over the card. Needs a `title`, which is the link's accessible name. |
| `padding` | `"none" \| "sm" \| "md" \| "lg"` | no | `"md"` | Inner spacing of every slot. Defaults to `md`. |
| `flush` | `boolean` | no | `false` | Lets the body span the full width of the card while the header and footer keep their padding. For lists and tables that draw their own row padding and dividers. |
| `divider` | `boolean` | no | `false` | Draws a rule under the header, between it and the body. Its colour is `--lufia-card-divider-color`. |

Other native element attributes pass through to the root element.

### `CardInset`

No props of its own. Native element attributes pass through.

## Types

- `CardElement`: `"div" | "section" | "article" | "li"`
- `CardInsetProps`: `ClassAttributes<HTMLDivElement> & HTMLAttributes<HTMLDivElement>`
- `CardPadding`: `"none" | "sm" | "md" | "lg"`

## Example

```tsx
import { Card } from "@lufia/design-system/components/Card";
import { Badge } from "@lufia/design-system/components/Badge";
import { Button } from "@lufia/design-system/components/Button";

<Card title="Quarterly report" headerAction={<Badge tone="info">New</Badge>} footer={<Button size="sm">Download</Button>}>
  Totals for the period.
</Card>

<Card title="Quarterly report" href="/reports/q3">Totals for the period.</Card>
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Tab | Interactive card: focuses the link. Then any control in footer |
| Enter | Follows the link |

- `title` renders as a heading (`headingLevel`, default 3). Choose the level that keeps the page outline in order.
- In the interactive variant, put nothing interactive in `headerAction` and `footer` that duplicates the link's destination.
- Contrast of text on the surface is checked in every theme. The border and focus ring use semantic tokens; in forced-colors mode the border is `CanvasText` and the ring `Highlight`.
- Hover only adds an accent border and shadow; nothing is revealed on hover alone.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-card-body-color`, `--lufia-card-body-font-size`, `--lufia-card-body-line-height`, `--lufia-card-body-padding`, `--lufia-card-body-padding-block`, `--lufia-card-body-padding-inline`, `--lufia-card-divider-color`, `--lufia-card-header-padding`, `--lufia-card-heading-min-inline-size`, `--lufia-card-overflow`, `--lufia-card-radius`, `--lufia-card-shadow`, `--lufia-card-shadow-hover`, `--lufia-color-accent-border`, `--lufia-color-bg-surface`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-control-height`, `--lufia-font-family-display`, `--lufia-font-line-height-normal`, `--lufia-font-line-height-tight`, `--lufia-font-size-md`, `--lufia-font-size-sm`, `--lufia-font-weight-semibold`, `--lufia-motion-duration-fast`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-scale-press-subtle`, `--lufia-radius-card`, `--lufia-radius-control`, `--lufia-shadow-md`, `--lufia-shadow-sm`.

## Content guidelines

A title says what the card is ("Quarterly report"). The body is one to three short lines. Do not repeat the title in the
body.

## Stories

- `components-data-display-card--default`
- `components-data-display-card--with-header-action`
- `components-data-display-card--with-footer`
- `components-data-display-card--with-description`
- `components-data-display-card--flush`
- `components-data-display-card--flush-with-inset`
- `components-data-display-card--divider`
- `components-data-display-card--themed-by-tokens`
- `components-data-display-card--named-region`
- `components-data-display-card--list-item`
- `components-data-display-card--wrapping-header-action`
- `components-data-display-card--body-only`
- `components-data-display-card--interactive`
- `components-data-display-card--interactive-with-footer-button`
- `components-data-display-card--interactive-with-body-controls`
- `components-data-display-card--padding-none`
- `components-data-display-card--padding-small`
- `components-data-display-card--padding-large`
- `components-data-display-card--long-text`
- `components-data-display-card--phone-320`
- `components-data-display-card--right-to-left`
- `components-data-display-card--all-themes`
- `components-data-display-card--header-action-alignment`
- `components-data-display-card--with-leading`
- `components-data-display-card--with-leading-interactive`
