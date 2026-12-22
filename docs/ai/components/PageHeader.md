# PageHeader

> The title row of a page with eyebrow, description and actions.

- Status: beta
- Category: Navigation
- Import: `import { PageHeader } from "@lufia/design-system/components/PageHeader"`
- Also from: `@lufia/design-system`
- Source: [src/components/PageHeader](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/PageHeader)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-navigation-pageheader--docs)

## Purpose

The top of a page: an optional eyebrow, the title as a heading, a description, and the page's actions.

## When to use

- The first element of the main content of a page.
- A section heading with its own actions (`headingLevel={2}`).

## When not to use

- The heading of a card or dialog: `Card` and `Modal` have their own.
- A marketing hero.

## API

### `PageHeader`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `eyebrow` | `ReactNode` | no |  | Small line above the title: the section or the parent record. |
| `title` | `ReactNode` | yes |  | The page heading, rendered at `headingLevel`. |
| `leading` | `ReactNode` | no |  | Decorative slot beside the title: an `Avatar`, a `Thumbnail` or an icon for the record the page is about. Hidden from assistive technology and outside the heading, so the `title` must name the record. It sits level with the top of the text, or centred on it when the text is shorter. Under 40rem the description moves below it and takes the full width. `lg` (48px) suits `density="compact"`, `xl` (64px) the default. |
| `headingLevel` | `5 \| 2 \| 3 \| 4 \| 6 \| 1` | no | `1` | Heading level of `title`. Defaults to 1: a page has one. |
| `description` | `ReactNode` | no |  | A sentence under the title that says what the page is for. |
| `actions` | `ReactNode` | no |  | Page-level actions, usually a `PageActions`. They wrap under the text on narrow screens. |
| `density` | `"comfortable" \| "compact"` | no | `"comfortable"` | `comfortable` (default) is the page-opening header. `compact` is for work pages (a list, a record) where the content is what the person came for: a smaller title (one step down at every width, so `xl` on phones), less space above and below, the description clamped on narrow screens, and the actions sit beside the title whenever they fit (the text column may shrink to 12rem before they wrap). |
| `narrowDescription` | `"show" \| "clamp" \| "hide"` | no |  | What the description does under 40rem: `show` (default for `comfortable`), `clamp` (default for `compact`) or `hide`. `hide` removes it from the page on narrow screens, assistive technology included, so use it only for a sentence that adds nothing a phone user needs. |

Other native element attributes pass through to the root element.

## Types

- `PageHeaderDensity`: `"comfortable" | "compact"`
- `PageHeaderNarrowDescription`: `"show" | "clamp" | "hide"`

## Example

```tsx
import { PageHeader } from "@lufia/design-system/components/PageHeader";
import { Button } from "@lufia/design-system/components/Button";

<PageHeader
  eyebrow="Reports"
  title="Quarterly overview"
  description="Totals for the period."
  actions={<Button variant="primary">New report</Button>}
/>;
```

## Accessibility

No keyboard interaction of its own.

The header is not interactive. Its actions follow the keyboard behaviour of the controls you pass.

- The title is a real heading. A page should have one level 1; use `headingLevel` for secondary headers so the outline stays in order.
- The `leading` slot is decorative: it is hidden from assistive technology and sits outside the heading, so it never changes the heading's name. The title must name the record.
- The eyebrow is a paragraph above the heading, not part of its name.
- Text contrast is checked in every theme. At 320px the title wraps instead of overflowing.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thin`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-color-text-subtle`, `--lufia-font-family-display`, `--lufia-font-family-mono`, `--lufia-font-line-height-normal`, `--lufia-font-line-height-tight`, `--lufia-font-size-2xl`, `--lufia-font-size-3xl`, `--lufia-font-size-sm`, `--lufia-font-size-xl`, `--lufia-font-size-xs`, `--lufia-font-weight-bold`, `--lufia-font-weight-semibold`, `--lufia-letter-spacing-wide`, `--lufia-page-header-compact-title-size`, `--lufia-page-header-eyebrow-color`, `--lufia-page-header-eyebrow-dash-gap`, `--lufia-page-header-eyebrow-dash-size`, `--lufia-page-header-eyebrow-dash-thickness`, `--lufia-page-header-eyebrow-font-family`, `--lufia-page-header-eyebrow-size`, `--lufia-page-header-eyebrow-tracking`, `--lufia-page-header-eyebrow-transform`, `--lufia-page-header-eyebrow-weight`, `--lufia-page-header-title-size`, `--lufia-page-header-title-tracking`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`.

## Content guidelines

A title names the page in one to four words. The description is one sentence of context, not instructions. Put at most one
primary action in `actions`.

## Stories

- `components-navigation-pageheader--default`
- `components-navigation-pageheader--title-only`
- `components-navigation-pageheader--without-actions`
- `components-navigation-pageheader--without-eyebrow`
- `components-navigation-pageheader--section-heading`
- `components-navigation-pageheader--long-text`
- `components-navigation-pageheader--themed-by-tokens`
- `components-navigation-pageheader--phone-320`
- `components-navigation-pageheader--phone-390`
- `components-navigation-pageheader--right-to-left`
- `components-navigation-pageheader--all-themes`
- `components-navigation-pageheader--compact`
- `components-navigation-pageheader--compact-phone-320`
- `components-navigation-pageheader--compact-phone-390`
- `components-navigation-pageheader--compact-long-text`
- `components-navigation-pageheader--compact-hidden-description`
- `components-navigation-pageheader--compact-right-to-left`
- `components-navigation-pageheader--compact-all-themes`
- `components-navigation-pageheader--compact-themed-by-tokens`
- `components-navigation-pageheader--with-leading`
- `components-navigation-pageheader--with-leading-title-only`
- `components-navigation-pageheader--with-leading-compact`
- `components-navigation-pageheader--with-leading-phone-320`
- `components-navigation-pageheader--with-leading-compact-phone-390`
- `components-navigation-pageheader--with-leading-long-text`
- `components-navigation-pageheader--with-leading-right-to-left`
