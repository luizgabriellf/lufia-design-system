# Thumbnail

> A square picture of a thing: a photo or a consumer-supplied icon on a tinted ground, in a reserved box.

- Status: beta
- Category: Data display
- Import: `import { Thumbnail } from "@lufia/design-system/components/Thumbnail"`
- Also from: `@lufia/design-system`
- Source: [src/components/Thumbnail](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/Thumbnail)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-thumbnail--docs)

## Purpose

A square picture of a thing (a product, a file, a place): a photo that fills a reserved box, or an icon you pass on a tinted
ground when there is no photo or it fails. It ships no icons of its own.

## When to use

- Beside the name of a product, a file, an attachment or a place in a list row, a card header or a table cell.

## When not to use

- A person or an organisation: use `Avatar`, which draws initials.
- A large picture: use an `<img>` in your own figure; a thumbnail is at most 64px.
- A status: use a `Badge` or a `StatusIcon`.

## API

### `Thumbnail`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `src` | `string` | no |  | Photo URL. While it loads, and if it fails, the `icon` shows instead. |
| `alt` | `string` | no |  | What the picture shows, in words. Leave it out when the thing's name is printed beside the thumbnail (the common case in a list): the thumbnail is then hidden from assistive technology. With text it becomes an image with that name. |
| `icon` | `ReactNode` | no |  | The icon drawn on the tinted ground when there is no photo, while it loads or when it fails. Pass an icon from your own icon set or from `@lufia/design-system/components/Icon`; it takes the tint's colour. Decorative: it is hidden from assistive technology. |
| `size` | `"sm" \| "md" \| "lg" \| "xs" \| "xl"` | no | `"md"` | `xs` 24px, `sm` 32px, `md` 40px (default), `lg` 48px, `xl` 64px: the same steps as `Avatar`. |
| `fit` | `"cover" \| "contain"` | no | `"cover"` | `cover` (default) fills the square and crops; `contain` shows the whole picture with room around it. |
| `tint` | `"neutral" \| "success" \| "warning" \| "1" \| "2" \| "3" \| "4" \| "accent" \| "ai"` | no |  | Which of the five quiet tints the ground takes. Default `neutral`. With `tintKey` the tint is chosen from the key instead; an explicit `tint` wins over both. `"1"` to `"4"` are the four hues of the theme's `--lufia-color-identity-*` tokens; `accent`, `success`, `warning` and `ai` are former names of them and carry no status. |
| `tintKey` | `string` | no |  | Chooses the tint from a stable id, so each thing keeps its colour. Ignored when `tint` is set. |
| `badge` | `ReactNode` | no |  | A small mark on the bottom end corner, such as a count or a `StatusIcon`. It is not hidden from assistive technology, so give it its own text: a state must never rest on colour alone. |
| `loading` | `"lazy" \| "eager"` | no | `"lazy"` | `lazy` (default) defers an off-screen photo; use `eager` for one above the fold. |
| `ref` | `Ref<HTMLSpanElement>` | no |  | Ref to the root element. |

Other native element attributes pass through to the root element.

## Types

- `ThumbnailFit`: `"cover" | "contain"`
- `ThumbnailSize`: `"sm" | "md" | "lg" | "xs" | "xl"`
- `ThumbnailTint`: `"neutral" | "success" | "warning" | "1" | "2" | "3" | "4" | "accent" | "ai"`

## Example

```tsx
import { Thumbnail } from "@lufia/design-system/components/Thumbnail";
import { FileTextIcon } from "@lufia/design-system/components/Icon";

<Thumbnail src="/photos/item-12.jpg" icon={<FileTextIcon size="1em" />} />;

<Thumbnail size="lg" tintKey="item-12" icon={<FileTextIcon size="1em" />} badge={<span>New</span>} />;
```

## Accessibility

No keyboard interaction of its own.

A thumbnail is not interactive and takes no focus. To make one a target, put it inside a `Link` or a `Button`.

- Decorative unless it has an `alt`: the thing's name is normally printed beside it. With a non-empty `alt` it becomes an image with that name.
- The photo itself has an empty `alt`; the name goes on the thumbnail, so a failed photo does not change what is announced.
- The icon is hidden from assistive technology.
- The `badge` is not hidden. A status needs a shape and text (`StatusIcon` with `label`), never colour alone (WCAG 1.4.1).
- The icon meets 4.5:1 on its tint in every theme and mode. In forced-colors mode the tint gives way to the system colours and a border.
- Nothing moves: there is no animation to turn off.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thin`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface`, `--lufia-color-identity-`, `--lufia-color-identity-1-bg`, `--lufia-color-identity-1-fg`, `--lufia-color-identity-2-bg`, `--lufia-color-identity-2-fg`, `--lufia-color-identity-3-bg`, `--lufia-color-identity-3-fg`, `--lufia-color-identity-4-bg`, `--lufia-color-identity-4-fg`, `--lufia-color-identity-neutral-bg`, `--lufia-color-identity-neutral-fg`, `--lufia-color-status-ai-bg`, `--lufia-color-status-ai-fg`, `--lufia-color-status-neutral-bg`, `--lufia-color-status-neutral-fg`, `--lufia-color-status-success-bg`, `--lufia-color-status-success-fg`, `--lufia-color-status-warning-bg`, `--lufia-color-status-warning-fg`, `--lufia-color-text-accent`, `--lufia-radius-md`, `--lufia-thumbnail-radius`.

## Stories

- `components-data-display-thumbnail--default`
- `components-data-display-thumbnail--with-photo`
- `components-data-display-thumbnail--contain`
- `components-data-display-thumbnail--missing-photo`
- `components-data-display-thumbnail--no-photo-no-icon`
- `components-data-display-thumbnail--labelled`
- `components-data-display-thumbnail--with-badge`
- `components-data-display-thumbnail--sizes`
- `components-data-display-thumbnail--tints`
- `components-data-display-thumbnail--long-name`
- `components-data-display-thumbnail--phone-320`
- `components-data-display-thumbnail--right-to-left`
- `components-data-display-thumbnail--all-themes`
