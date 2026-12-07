# StatStrip

> A horizontally scrolling strip of compact stat tiles for a phone, instead of a tall stack.

- Status: beta
- Category: Data display
- Import: `import { StatStrip } from "@lufia/design-system/components/StatStrip"`
- Also from: `@lufia/design-system`
- Source: [src/components/StatStrip](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/StatStrip)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-statstrip--docs)

## Purpose

A horizontal strip of compact `StatTile`s for a phone. A dashboard with 3 to 8 key figures would otherwise stack them
and push the content below the first screen; the strip keeps them in one row that scrolls sideways, with snap points and
the next tile peeking in at the edge.

## When to use

- Three to eight key figures on a phone, where stacking them would push the content off the first screen.

## When not to use

- On a wide page, where a grid of full tiles shows every figure at once.
- One or two figures: a stack of two tiles is short enough.
- Figures that each need a sparkline or a hint: use `StatTile` `layout="row"` in a list instead.

## API

### `StatStrip`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `aria-label` | `string` | no |  | Defines a string value that labels the current element. Names the strip for assistive technology ("Key figures"). Without it the group has no name; a keyboard user still reaches the strip to scroll it. |
| `children` | `ReactNode` | yes |  | The tiles, normally `StatTile` with `layout="compact"`. They keep their own width and the strip scrolls sideways when they do not fit. |

Other native element attributes pass through to the root element.

## Types

- `StatStripProps`: `HTMLAttributes<HTMLDivElement> & { children: ReactNode; "aria-label"?: string | undefined; }`

## Example

```tsx
import { StatStrip } from "@lufia/design-system/components/StatStrip";
import { StatTile } from "@lufia/design-system/components/StatTile";

<StatStrip aria-label="Key figures">
  <StatTile layout="compact" label="Open items" value="128" />
  <StatTile layout="compact" label="Overdue" value="4" tone="danger" />
</StatStrip>;
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Tab | Moves focus to the strip, then to any link or button tile in it. |
| Arrow keys | Scroll the focused strip sideways. |

- The strip is a `role="group"`; give it an `aria-label` ("Key figures") so it has a name.
- A scrollable region has to be reachable without a pointer, so the strip is a tab stop with a visible focus ring.
- Each tile keeps its own semantics: a plain tile is text, a link or button tile is one link or button.
- Layout uses logical properties: in right-to-left text the strip starts at the right edge.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-color-focus-ring`, `--lufia-stat-strip-gap`.

## Stories

- `components-data-display-statstrip--default`
- `components-data-display-statstrip--few-tiles`
- `components-data-display-statstrip--long-words`
- `components-data-display-statstrip--phone-320`
- `components-data-display-statstrip--right-to-left`
- `components-data-display-statstrip--all-themes`
