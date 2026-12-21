# SectionIndex

> A wrapping row of links to the sections of the same page, which moves focus to the section it scrolls to.

- Status: beta
- Category: Navigation
- Import: `import { SectionIndex } from "@lufia/design-system/components/SectionIndex"`
- Also from: `@lufia/design-system`
- Source: [src/components/SectionIndex](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/SectionIndex)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-navigation-sectionindex--docs)

## Purpose

A row of links to the sections of the page you are on, for a long page such as a report. It wraps onto more lines, so every
section stays in sight and nothing scrolls sideways. It is not sticky.

## When to use

- A long single page with several sections that people jump between, such as a report or a settings page.

## When not to use

- Views that have their own URL, or sibling pages: `PeerNav` or `Tabs` in links mode.
- Filters on one list: `FilterLinks`.
- Switching content in place: `Tabs`.

## API

### `SectionIndex`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | `string \| (string & ReactElement<unknown, string \| JSXElementConstructor<any>>) \| (string & Iterable<ReactNode>) \| (string & ReactPortal) \| (string & Promise<AwaitedReactNode>)` | no |  | Short visible lead above the links ("On this page"). It is text, not a heading: it does not enter the page outline. |
| `label` | `string` | yes |  | Accessible name of the navigation ("On this page"). Required: a page can have more than one navigation. |
| `items` | `readonly SectionIndexItem[]` | yes |  | The sections, in page order. Each links to the element on the same page with that `id`. |
| `ref` | `Ref<HTMLElement>` | no |  | Ref to the `<nav>` element. |

Other native element attributes pass through to the root element.

## Types

- `SectionIndexItem`: `{ id: string; label: ReactNode; }`
- `SectionIndexProps`: `Omit<HTMLAttributes<HTMLElement>, "children"> & { label: string; items: readonly SectionIndexItem[]; title?: ReactNode; ref?: Ref<HTMLElement> | undefined; }`

## Example

```tsx
import { SectionIndex } from "@lufia/design-system/components/SectionIndex";

<SectionIndex
  label="On this page"
  title="On this page"
  items={[
    { id: "summary", label: "Summary" },
    { id: "findings", label: "Findings" },
    { id: "appendix", label: "Appendix" },
  ]}
/>;

<h2 id="summary">Summary</h2>;
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Moves between the links |
| Enter | Scrolls to the section and moves focus to it (the link's click) |

- A `<nav>` with the `label` as its name, around a list of links. Give a `label` that tells it apart from other navigation.
- The `title` is text, not a heading, so it does not change the page outline.
- Focus moves to the target, so a screen reader announces the section and Tab continues from there.
- Links are at least 2rem tall, and 2.75rem (`--lufia-target-touch`) under a coarse pointer or a narrow viewport.
- The scroll is instant under `prefers-reduced-motion`. The focus ring is visible and kept in `forced-colors` mode.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-border-strong`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-color-text-subtle`, `--lufia-font-line-height-tight`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-bold`, `--lufia-font-weight-medium`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-scale-press-subtle`, `--lufia-radius-md`, `--lufia-section-index-focus-width`, `--lufia-section-index-gap`, `--lufia-section-index-min-block-size`, `--lufia-section-index-radius`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-target-touch`.

## Content guidelines

Labels repeat the section headings, shortened to one or two words, in sentence case.

## Stories

- `components-navigation-sectionindex--default`
- `components-navigation-sectionindex--without-title`
- `components-navigation-sectionindex--phone-390`
- `components-navigation-sectionindex--desktop-1440`
- `components-navigation-sectionindex--right-to-left`
- `components-navigation-sectionindex--all-themes`
