# SetupGuide

> A card that walks a new person through setup: progress, grouped steps and a completion state.

- Status: beta
- Category: Data display
- Import: `import { SetupGuide } from "@lufia/design-system/components/SetupGuide"`
- Also from: `@lufia/design-system`
- Source: [src/components/SetupGuide](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/SetupGuide)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-setupguide--docs)

## Purpose

A home-page card that walks a new person through setup. It shows a progress bar with a count and a list of steps; one
step is open at a time, with its description and call to action. Each step has a status shown as an icon and as text.

## When to use

- A first-run or onboarding checklist on a home page, with a handful of steps that each lead somewhere else in the product and that can be done in any order.
- When progress is motivating and the person may come back to it over several visits.

## When not to use

- A multi-page wizard that must be completed in sequence in one go: use `Stepper`.
- A static, read-only list of items with statuses: use `Checklist`.
- A guided walk over the interface itself: use `Tour`.
- A single fraction without steps: use `ProgressBar` or `ProgressRing`.

## API

### `SetupGuide`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | `ReactNode` | yes |  | The visible heading of the guide. It also names the region. |
| `description` | `ReactNode` | no |  | One short line under the title. |
| `headingLevel` | `2 \| 3 \| 4 \| 5` | no | `2` | Heading level of `title` (2 to 5). Group headings take the next level. Default 2. |
| `steps` | `readonly SetupGuideStep[]` | yes |  | The steps, in order. Steps that are `unavailable` are listed but not counted. |
| `groups` | `readonly SetupGuideGroup[]` | no |  | Headings that split the steps into sections, in order. Leave out for a single flat list. |
| `progressLabel` | `string` | yes |  | Accessible name of the progress bar ("Setup progress"). |
| `formatProgress` | `(done: number, total: number) => ReactNode` | yes |  | The visible fraction next to the bar, built from the counts ("3 of 7 done"). Strings come from the app. |
| `statusLabels` | `SetupGuideStatusLabels` | yes |  | Screen-reader text read before each step's title, one per status. Strings come from the app. |
| `expandedKey` | `string \| null` | no |  | The `key` of the open step, or `null` for none (controlled). Only one step is open at a time. |
| `defaultExpandedKey` | `string \| null` | no |  | The `key` of the step open at first (uncontrolled), or `null` for none. Default: the first `todo` step. |
| `onExpandedChange` | `(key: string \| null) => void` | no |  | Called with the `key` of the step the person opened, or `null` when they closed the open one. |
| `collapsed` | `boolean` | no |  | Whether the guide is minimised to its header and progress (controlled). |
| `defaultCollapsed` | `boolean` | no | `false` | Start minimised (uncontrolled). Default `false`. |
| `onCollapsedChange` | `(collapsed: boolean) => void` | no |  | Called with the new value when the person minimises or restores the guide. |
| `collapseLabel` | `string` | no |  | Accessible name of the button that minimises the guide. The minimise button renders when both labels are given. |
| `expandLabel` | `string` | no |  | Accessible name of the button that restores a minimised guide. |
| `onDismiss` | `() => void` | no |  | Called when the person dismisses the guide. The dismiss button renders when `dismissLabel` is also given. |
| `dismissLabel` | `string` | no |  | Accessible name of the dismiss button. |
| `recentlyCompleted` | `readonly string[]` | no |  | The `key`s of steps that have just become done. Their check plays a short celebration once, as it appears. Clear it from the app once shown. Progress changes animate on their own, whether or not this is set. |
| `complete` | `SetupGuideComplete` | no |  | Shown above the steps when every step that is not `unavailable` is done. |

Other native element attributes pass through to the root element.

## Types

- `SetupGuideComplete`: `{ title: ReactNode; description?: ReactNode; action?: ReactNode; }`
- `SetupGuideGroup`: `{ key: string; title: ReactNode; }`
- `SetupGuideStatus`: `"todo" | "done" | "pending" | "unavailable"`
- `SetupGuideStatusLabels`: `{ todo: string; done: string; pending: string; unavailable: string; }`
- `SetupGuideStep`: `{ key: string; title: ReactNode; description?: ReactNode; status: SetupGuideStatus; meta?: ReactNode; action?: ReactNode; note?: ReactNode; group?: string | undefined; }`

## Example

```tsx
import { SetupGuide } from "@lufia/design-system/components/SetupGuide";

<SetupGuide
  title="Set up your workspace"
  description="Five quick steps to get the most out of it."
  steps={[
    {
      key: "email",
      title: "Verify your email",
      description: "Confirm your address.",
      status: "done",
    },
    {
      key: "team",
      title: "Invite your teammates",
      status: "todo",
      meta: "2 min",
      action: <a href="/team">Invite teammates</a>,
    },
  ]}
  progressLabel="Setup progress"
  formatProgress={(done, total) => `${done} of ${total} done`}
  statusLabels={{ todo: "To do", done: "Done", pending: "Waiting", unavailable: "Not available" }}
  collapseLabel="Minimise setup guide"
  expandLabel="Show setup guide"
  dismissLabel="Dismiss setup guide"
  onDismiss={() => hideGuide()}
/>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/).

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Moves between the minimise button, the dismiss button and the steps |
| Enter or Space | Opens the focused step and closes the one that was open, or closes it |

- The card is a `section` named by its title. `headingLevel` sets the level (2 by default) and group headings take the next one, so the outline stays right wherever the card sits.
- The steps are an ordered list. Each toggle is a button with `aria-expanded` and `aria-controls`, and follows the WAI-ARIA **accordion** pattern with one panel open at a time. A step with nothing to show is plain text, not a button.
- Status is an icon with its own shape per status, plus text read before the title from `statusLabels`; colour never carries it alone.
- The progress bar has the name from `progressLabel`; the visible fraction comes from `formatProgress`.
- The minimise button has `aria-expanded` and `aria-controls`; its name changes with the state (`collapseLabel`, `expandLabel`). Neither it nor the dismiss button renders unless it has its label.
- A visually hidden `status` region is mounted from the first render and receives `complete.title` when the last counted step is done, so the completion is announced; the visible complete message is not a live region.
- Nothing moves focus on mount or when a step completes.
- Dismissing removes the focused button. In `onDismiss`, move focus to where the guide can be reopened (for example a `SetupGuideLauncher`) or to the page heading, so focus does not fall back to the document.
- The step opened by default is the first `todo` step that has a description, an action or a note.
- Motion: panels use `Collapse` (the one approved layout exception), the bar scales with `transform`, the celebration is a short `transform` and `opacity` pop (`--lufia-motion-duration-enter`). Under `prefers-reduced-motion` panels open at once, the bar and the check show their final state, and no pop plays.
- In `forced-colors` mode the open step and the complete message get a `CanvasText` border.
- It reflows down to 320 px: the progress row wraps, titles wrap, and every row is at least 2.75rem tall.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-card-`, `--lufia-card-body-padding`, `--lufia-card-header-padding`, `--lufia-card-shadow`, `--lufia-color-bg-surface-raised`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-status-success-bg`, `--lufia-color-status-success-border`, `--lufia-color-status-success-fg`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-font-line-height-normal`, `--lufia-font-size-md`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-medium`, `--lufia-font-weight-regular`, `--lufia-font-weight-semibold`, `--lufia-motion-duration-enter`, `--lufia-motion-duration-fast`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-easing-spring`, `--lufia-radius-control`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`.

## Stories

- `components-data-display-setupguide--fresh`
- `components-data-display-setupguide--in-progress`
- `components-data-display-setupguide--with-groups`
- `components-data-display-setupguide--pending-and-unavailable`
- `components-data-display-setupguide--recently-completed`
- `components-data-display-setupguide--complete`
- `components-data-display-setupguide--collapsed`
- `components-data-display-setupguide--no-controls`
- `components-data-display-setupguide--interactive`
- `components-data-display-setupguide--reduced-motion`
- `components-data-display-setupguide--narrow-width`
- `components-data-display-setupguide--right-to-left`
- `components-data-display-setupguide--all-themes`
