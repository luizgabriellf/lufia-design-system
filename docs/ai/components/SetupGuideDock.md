# SetupGuideDock

> A floating setup progress launcher in the bottom corner that opens the setup guide in a non-modal panel.

- Status: beta
- Category: Navigation
- Import: `import { SetupGuideDock } from "@lufia/design-system/components/SetupGuideDock"`
- Also from: `@lufia/design-system`
- Source: [src/components/SetupGuideDock](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/SetupGuideDock)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-navigation-setupguidedock--docs)

## Purpose

A setup guide that stays out of the way. A small `SetupGuideLauncher` is fixed to the bottom inline-end corner of the
viewport and shows the progress; activating it opens the `SetupGuide` in a floating panel above it.

## When to use

- A setup guide that would be too large inline at the top of a home page, and that people can come back to at any time.
- Progress that should stay visible while people use the rest of the product.

## When not to use

- A guide that is the main content of a page: use `SetupGuide` inline.
- A reopen control inside a sidebar or header: use `SetupGuideLauncher` with `onClick`.
- A task that needs the person's full attention: use `Modal`.
- An app with a floating bar at the bottom: raise `--lufia-setup-guide-dock-inset-block-end` instead of letting them overlap.

## API

### `SetupGuideDock`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `label` | `string` | yes |  | The visible text and name of the launcher ("Setup guide"). |
| `done` | `number` | yes |  | How many steps are done. |
| `total` | `number` | yes |  | How many steps count: leave out the ones that are unavailable. |
| `valueText` | `string` | no |  | Spoken instead of the "done/total" figure ("3 of 7 steps done"). Strongly recommended. Strings come from the app. |
| `attention` | `boolean` | no |  | Shows a small dot on the launcher: something new happened, such as a step that just became done. |
| `attentionLabel` | `string` | no |  | Text for assistive technology that says what the dot means ("New progress"). |
| `open` | `boolean` | no |  | Whether the panel is open (controlled). |
| `defaultOpen` | `boolean` | no | `false` | Start open (uncontrolled). Default `false`. |
| `onOpenChange` | `(open: boolean) => void` | no |  | Called with the new value when the person opens or closes the panel. |
| `panelLabel` | `string` | yes |  | Accessible name of the panel ("Setup guide"). |
| `closeLabel` | `string` | yes |  | Accessible name of the control that closes (minimises) the panel. A `SetupGuide` inside shows it in place of its minimise button. |
| `children` | `ReactNode` | yes |  | The content of the panel: normally one `SetupGuide`. |

Other native element attributes pass through to the root element.

## Example

```tsx
import { SetupGuide } from "@lufia/design-system/components/SetupGuide";
import { SetupGuideDock } from "@lufia/design-system/components/SetupGuideDock";

<SetupGuideDock
  label="Setup guide"
  done={3}
  total={7}
  valueText="3 of 7 steps done"
  panelLabel="Setup guide"
  closeLabel="Minimise the guide"
>
  <SetupGuide
    title="Set up your workspace"
    steps={steps}
    progressLabel="Setup progress"
    formatProgress={(done, total) => `${done} of ${total} done`}
    statusLabels={statusLabels}
  />
</SetupGuideDock>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog/).

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Moves between the launcher and the controls in the panel; nothing traps it |
| Enter / Space | On the launcher, opens or closes the panel; on the close control, closes it |
| Escape | With focus inside the panel, closes it and returns focus to the launcher |

- The launcher is a button with `aria-expanded` and `aria-controls` pointing at the panel.
- The panel is a non-modal dialog (`role="dialog"`, `aria-modal="false"`) named by `panelLabel`. There is no focus trap and no scroll lock, and a click outside does not close it: the page stays usable.
- When a person opens the panel, focus moves to the panel itself. A panel that starts open, or is opened by the app, does not take focus.
- Escape and the close control both return focus to the launcher.
- The panel never grows past the viewport (`dvh`) and scrolls inside itself; it keeps a margin at 320px and in right-to-left text.
- The panel is the surface and the clip of its content: a complete guide's step list, its celebration and anything positioned inside stay within the panel's background and scroll box, never over the page.
- Under `prefers-reduced-motion` the panel fades in without movement. In `forced-colors` mode it gets a `CanvasText` border.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-bg-surface`, `--lufia-color-bg-surface-raised`, `--lufia-color-bg-surface-solid`, `--lufia-color-border-subtle`, `--lufia-color-text-default`, `--lufia-motion-duration-enter`, `--lufia-motion-easing-out`, `--lufia-motion-scale-enter`, `--lufia-radius-panel`, `--lufia-setup-guide-dock-inset-block-end`, `--lufia-setup-guide-dock-inset-inline-end`, `--lufia-setup-guide-dock-panel-inline-size`, `--lufia-setup-guide-dock-panel-max-block-size`, `--lufia-setup-guide-dock-z-index`, `--lufia-shadow-lg`, `--lufia-shadow-md`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`, `--lufia-space-6`, `--lufia-z-sticky`.

## Stories

- `components-navigation-setupguidedock--closed`
- `components-navigation-setupguidedock--open`
- `components-navigation-setupguidedock--open-with-celebration`
- `components-navigation-setupguidedock--open-complete`
- `components-navigation-setupguidedock--rtl`
- `components-navigation-setupguidedock--narrow-viewport`
- `components-navigation-setupguidedock--raised-block-end-inset`
- `components-navigation-setupguidedock--controlled`
