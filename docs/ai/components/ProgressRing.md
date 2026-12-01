# ProgressRing

> A small circular progress indicator with a native progressbar role.

- Status: beta
- Category: Data display
- Import: `import { ProgressRing } from "@lufia/design-system/components/ProgressRing"`
- Also from: `@lufia/design-system`
- Source: [src/components/ProgressRing](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/ProgressRing)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-progressring--docs)

## Purpose

A small circular progress indicator: a native `progressbar` role with its value, drawn as a track and an arc that runs
clockwise from the top. It has the same API as `ProgressBar`, for places where a bar does not fit.

## When to use

- A known fraction of a whole in a small space: a header or sidebar entry, a card corner, a list row.

## When not to use

- A fraction with room for a full width: use `ProgressBar`.
- A wait of unknown length: use `Spinner`, or `ProgressBar` with `indeterminate`.
- A value against a target tick: use `BulletBar`.

## API

### `ProgressRing`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `value` | `number` | yes |  | Current value, from 0 to `max`. Values outside the range are clamped. |
| `max` | `number` | no | `100` | The value that means done. Defaults to 100. |
| `label` | `string` | yes |  | Accessible name of the ring ("Setup progress"). Required: a progress ring without a name is announced as a bare number. |
| `valueText` | `string` | no |  | Spoken instead of the percentage when the number alone is not enough ("3 of 7 steps"). |
| `tone` | `"accent" \| "success" \| "warning" \| "danger" \| "neutral"` | no | `"accent"` | Colour of the arc. Default `accent`. It only reinforces: the label and any visible figure carry the meaning. |
| `size` | `"sm" \| "md" \| "lg"` | no | `"md"` | Diameter: `sm` (1.75rem), `md` (default, 2.5rem) or `lg` (4rem). |
| `children` | `ReactNode` | no |  | Content drawn in the centre, such as a figure or a short mark. It is read as part of the ring only through `valueText`, so keep it short and visible. |
| `animateChanges` | `boolean` | no | `false` | Animate later changes of `value` with a stroke transition. Off by default: `value` then applies at once. Removed under reduced motion. |

Other native element attributes pass through to the root element.

## Types

- `ProgressRingProps`: `Omit<HTMLAttributes<HTMLDivElement>, "children" | "role"> & { value: number; max?: number | undefined; label: string; valueText?: string | undefined; tone?: ChartTone | undefined; size?: ProgressRingSize | undefined; children?: ReactNode; animateChanges?: boolean | undefined; }`
- `ProgressRingSize`: `"sm" | "md" | "lg"`

## Example

```tsx
import { ProgressRing } from "@lufia/design-system/components/ProgressRing";

<ProgressRing value={45} label="Workspace setup" />
<ProgressRing value={3} max={7} label="Steps done" valueText="3 of 7 steps" size="lg">3/7</ProgressRing>
```

## Accessibility

No keyboard interaction of its own.

- `role="progressbar"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and, when given, `aria-valuetext`. `label` is required: without a name a ring is announced as a bare number.
- Use `valueText` when the percentage alone says too little ("3 of 7 steps").
- It states a fraction, so print the figure beside it as text; colour alone must not carry a warning. The drawn geometry is hidden from assistive technology.
- The arc draws in once on mount and is removed under `prefers-reduced-motion`. With `animateChanges` a change of `value` moves the stroke offset with a transition (`--lufia-motion-duration-enter`); reduced motion applies the new value at once.
- In `forced-colors` mode the track is `GrayText` and the arc is `Highlight`.
- The ring is not interactive, so it has no keyboard behaviour and takes no focus.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-color-accent-default`, `--lufia-color-border-subtle`, `--lufia-color-status-danger-solid`, `--lufia-color-status-success-fg`, `--lufia-color-status-warning-fg`, `--lufia-color-text-default`, `--lufia-color-text-subtle`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-semibold`, `--lufia-motion-duration-enter`, `--lufia-motion-duration-medium`, `--lufia-motion-easing-out`, `--lufia-progress-ring-size`.

## Stories

- `components-data-display-progressring--default`
- `components-data-display-progressring--empty`
- `components-data-display-progressring--complete`
- `components-data-display-progressring--warning`
- `components-data-display-progressring--danger`
- `components-data-display-progressring--custom-range`
- `components-data-display-progressring--sizes`
- `components-data-display-progressring--with-centre-content`
- `components-data-display-progressring--with-visible-figure`
- `components-data-display-progressring--animated-changes`
- `components-data-display-progressring--reduced-motion`
- `components-data-display-progressring--right-to-left`
- `components-data-display-progressring--all-themes`
