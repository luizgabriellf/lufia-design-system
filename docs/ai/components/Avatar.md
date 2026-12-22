# Avatar

> A person or organisation as an image with an initials fallback on a quiet tint, plus a small overlapping group.

- Status: beta
- Category: Data display
- Import: `import { Avatar, AvatarGroup } from "@lufia/design-system/components/Avatar"`
- Also from: `@lufia/design-system`
- Source: [src/components/Avatar](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/Avatar)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-avatar--docs)

## Purpose

A face for a person or an organisation: an image that falls back to initials on a quiet tint, in five sizes from 24 to 64px.
`AvatarGroup` stacks a handful of them and folds the surplus into a `+N` face.

## When to use

- Beside the name of a person or an organisation in a list row, a card header, a table cell or a comment.
- To tell records apart at a glance in a long list.

## When not to use

- A picture of a thing (a product, a file, a place): use `Thumbnail`.
- A status: use a `Badge` or a `StatusIcon`.
- As the only name of a person in a dense list: print the name too.

## Exports

| Name | Kind |
| --- | --- |
| `Avatar` | component |
| `AvatarGroup` | component |

## API

### `Avatar`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `name` | `string` | yes |  | The person's or organisation's name. It gives the initials, picks the tint (unless `tintKey` is set) and, with `decorative={false}`, is the accessible name. |
| `src` | `string` | no |  | Image URL. While it loads, and if it fails, the initials show instead. |
| `size` | `"sm" \| "md" \| "lg" \| "xs" \| "xl"` | no |  | `xs` 24px, `sm` 32px, `md` 40px (default), `lg` 48px, `xl` 64px. Inside an `AvatarGroup` the default is the group's `size`. |
| `shape` | `"circle" \| "square"` | no | `"circle"` | `circle` (default) suits a person; `square` (rounded corners) suits an organisation. |
| `tint` | `"neutral" \| "success" \| "warning" \| "1" \| "2" \| "3" \| "4" \| "accent" \| "ai"` | no |  | Which of the five quiet tints the initials sit on. By default it is chosen from `tintKey` (or `name`), so one record always has the same colour. Set it only to force one: `"1"` to `"4"` are the four hues of the theme's `--lufia-color-identity-*` tokens and `neutral` is the plain one. `accent`, `success`, `warning` and `ai` are former names of `"1"` to `"4"`; they carry no status, so use the numbers. |
| `tintKey` | `string` | no |  | What the tint is chosen from. Pass a stable id so a renamed record keeps its colour. Defaults to `name`. |
| `decorative` | `boolean` | no | `true` | Default `true`: the avatar is hidden from assistive technology, for when the name is printed beside it. Set `false` when the avatar stands alone: it then becomes an image named `name`. |
| `badge` | `ReactNode` | no |  | A small mark on the bottom end corner, such as a `StatusIcon`. It is not hidden from assistive technology, so give it its own text: a state must never rest on colour alone. |
| `loading` | `"lazy" \| "eager"` | no | `"lazy"` | `lazy` (default) defers an off-screen image; use `eager` for one above the fold. |
| `ref` | `Ref<HTMLSpanElement>` | no |  | Ref to the root element. |

Other native element attributes pass through to the root element.

### `AvatarGroup`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `label` | `string` | yes |  | Names the group for assistive technology ("Assigned people"). Required: the faces themselves are decorative. |
| `children` | `ReactNode` | yes |  | The `Avatar`s, in order. They keep their own `size` if they set one; otherwise they take the group's. |
| `size` | `"sm" \| "md" \| "lg" \| "xs" \| "xl"` | no | `"md"` | Size handed to the avatars inside. Default `md`. |
| `max` | `number` | no |  | How many avatars to show before folding the rest into a `+N` face. Default: all of them. |
| `overflowLabel` | `(hidden: number) => string` | no |  | The full text of the `+N` face for screen readers ("3 more people"). Without it the face reads as "+3". Give the count back as words in your language. |

Other native element attributes pass through to the root element.

## Types

- `AvatarGroupProps`: `Omit<HTMLAttributes<HTMLDivElement>, "children"> & { label: string; children: ReactNode; size?: FaceSize | undefined; max?: number | undefined; overflowLabel?: ((hidden: number) => string) | undefined; }`
- `AvatarShape`: `"circle" | "square"`
- `AvatarSize`: `"sm" | "md" | "lg" | "xs" | "xl"`
- `AvatarTint`: `"neutral" | "success" | "warning" | "1" | "2" | "3" | "4" | "accent" | "ai"`

## Example

```tsx
import { Avatar, AvatarGroup } from "@lufia/design-system/components/Avatar";

<Avatar name="Ada Lovelace" src="/photos/ada.jpg" />;

<Avatar name="Acme Industries" shape="square" size="lg" tintKey="org-42" />;

<AvatarGroup label="Assigned people" max={3} overflowLabel={(count) => `${count} more people`}>
  <Avatar name="Ada Lovelace" />
  <Avatar name="Grace Hopper" />
  <Avatar name="Alan Turing" />
  <Avatar name="Katherine Johnson" />
</AvatarGroup>;
```

## Accessibility

No keyboard interaction of its own.

An avatar and a group are not interactive and take no focus. To make one a target, put it inside a `Link` or a `Button`.

- Decorative by default: the face is hidden from assistive technology, because the name is printed beside it. Set `decorative={false}` when the avatar stands alone: it becomes an image named by `name`.
- The image has an empty `alt`: the name, not the picture, identifies the record.
- An `AvatarGroup` is a group named by `label`. Its faces are decorative, so print the names, or a count, in text next to it. The `+N` face reads as "+3", or as the whole of `overflowLabel` when given.
- The `badge` is not hidden. A status needs a shape and text (`StatusIcon` with `label`), never colour alone (WCAG 1.4.1).
- The initials meet 4.5:1 on their tint in every theme and mode. In forced-colors mode the tint gives way to the system colours and a border, so the shape remains.
- Nothing moves: there is no animation to turn off.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-avatar-radius`, `--lufia-avatar-ring-color`, `--lufia-avatar-ring-width`, `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface`, `--lufia-color-identity-`, `--lufia-color-identity-1-bg`, `--lufia-color-identity-1-fg`, `--lufia-color-identity-2-bg`, `--lufia-color-identity-2-fg`, `--lufia-color-identity-3-bg`, `--lufia-color-identity-3-fg`, `--lufia-color-identity-4-bg`, `--lufia-color-identity-4-fg`, `--lufia-color-identity-neutral-bg`, `--lufia-color-identity-neutral-fg`, `--lufia-color-status-ai-bg`, `--lufia-color-status-ai-fg`, `--lufia-color-status-neutral-bg`, `--lufia-color-status-neutral-fg`, `--lufia-color-status-success-bg`, `--lufia-color-status-success-fg`, `--lufia-color-status-warning-bg`, `--lufia-color-status-warning-fg`, `--lufia-color-text-accent`, `--lufia-font-family-body`, `--lufia-font-numeric-tabular`, `--lufia-font-weight-semibold`, `--lufia-radius-full`, `--lufia-radius-md`.

## Content guidelines

Pass the full name as the person writes it. Do not shorten it yourself: the initials are derived.

## Stories

- `components-data-display-avatar--default`
- `components-data-display-avatar--with-image`
- `components-data-display-avatar--missing-image`
- `components-data-display-avatar--organisation`
- `components-data-display-avatar--labelled`
- `components-data-display-avatar--with-badge`
- `components-data-display-avatar--sizes`
- `components-data-display-avatar--tints`
- `components-data-display-avatar--names`
- `components-data-display-avatar--long-name`
- `components-data-display-avatar--group`
- `components-data-display-avatar--phone-320`
- `components-data-display-avatar--right-to-left`
- `components-data-display-avatar--all-themes`
