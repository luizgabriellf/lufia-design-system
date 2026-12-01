# SetupGuideLauncher

> A compact progress control that reopens a minimised or dismissed setup guide.

- Status: beta
- Category: Navigation
- Import: `import { SetupGuideLauncher } from "@lufia/design-system/components/SetupGuideLauncher"`
- Also from: `@lufia/design-system`
- Source: [src/components/SetupGuideLauncher](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/SetupGuideLauncher)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-navigation-setupguidelauncher--docs)

## Purpose

A compact control that brings a minimised or dismissed `SetupGuide` back. It shows a small `ProgressRing`, a label and
the "done/total" figure, so it fits a sidebar or a header.

## When to use

- Reopening a `SetupGuide` that is minimised or dismissed, from a sidebar, a header or a menu.
- A short entry that shows how far setup has got.

## When not to use

- Showing progress with no action to take: use `ProgressRing` on its own.
- A general navigation item: use `NavRow` or `PeerNav`.

## API

### `SetupGuideLauncher`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `href` | `string` | no |  | Where the control goes. It renders a link through the configured link component; without it, a button. |
| `label` | `string` | yes |  | The visible text, and the name of the control ("Setup guide"). |
| `done` | `number` | yes |  | How many steps are done. |
| `total` | `number` | yes |  | How many steps count: leave out the ones that are unavailable. |
| `valueText` | `string` | no |  | Spoken instead of the "done/total" figure ("3 of 7 steps done"). Strongly recommended: some screen readers read "3/7" as a date. Strings come from the app. |
| `onClick` | `MouseEventHandler<HTMLElement>` | no |  | Called on click. Use it without `href` to reopen a minimised or dismissed guide in place. |
| `attention` | `boolean` | no | `false` | Shows a small dot: something new happened, such as a step that just became done. |
| `attentionLabel` | `string` | no |  | Text for assistive technology that says what the dot means ("New progress"). Leave it out and the dot is only visual. |

Other native element attributes pass through to the root element.

## Example

```tsx
import { SetupGuideLauncher } from "@lufia/design-system/components/SetupGuideLauncher";

<SetupGuideLauncher
  label="Setup guide"
  done={3}
  total={7}
  valueText="3 of 7 steps done"
  onClick={() => showGuide()}
/>
<SetupGuideLauncher label="Setup guide" done={3} total={7} href="/getting-started" attention attentionLabel="New progress" />
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Moves to the control |
| Enter | Activates it (follows the link, or calls `onClick`) |
| Space | Activates it when it is a button |

- A native button or link, at least 2.75rem tall, with a visible focus ring.
- Its name is the label followed by the figure. Always pass `valueText` ("3 of 7 steps done"): without it "3/7" is read, and some screen readers announce that as a date.
- The ring is decorative here (hidden from assistive technology): the text carries the meaning.
- The `attention` dot is visual only unless you pass `attentionLabel`, which adds text for assistive technology. It fades in once and never moves; reduced motion shows it at once.
- In `forced-colors` mode the control gets a `CanvasText` border and the dot is `Highlight`.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-bg-surface`, `--lufia-color-bg-surface-raised`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-status-danger-solid`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-font-size-sm`, `--lufia-font-weight-medium`, `--lufia-motion-duration-enter`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-scale-press-subtle`, `--lufia-radius-full`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`.

## Stories

- `components-navigation-setupguidelauncher--default`
- `components-navigation-setupguidelauncher--fresh`
- `components-navigation-setupguidelauncher--complete`
- `components-navigation-setupguidelauncher--with-attention`
- `components-navigation-setupguidelauncher--as-link`
- `components-navigation-setupguidelauncher--no-spoken-value`
- `components-navigation-setupguidelauncher--narrow-container`
- `components-navigation-setupguidelauncher--reduced-motion`
- `components-navigation-setupguidelauncher--interactive`
- `components-navigation-setupguidelauncher--all-themes`
