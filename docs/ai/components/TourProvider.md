# TourProvider

> The runtime for guided tours across pages: it follows the host's router, waits for each step's anchor, completes do steps when the person acts and remembers progress.

- Status: beta
- Category: Overlays
- Import: `import { TourProvider, TourStartButton, useTourOffer, useTours } from "@lufia/design-system/components/TourProvider"`
- Also from: `@lufia/design-system`
- Source: [src/components/TourProvider](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/TourProvider)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-overlays-tourprovider--docs)

## Purpose

The runtime for guided tours that cross pages. `Tour` presents one card and a spotlight; `TourProvider` drives it. It follows
the host's router, navigates to the page a step lives on, waits for the step's anchor to show up, completes a `do` step when
the person acts, and remembers which tours were finished or left. It renders `Tour` itself, so there is nothing else to mount.

## When to use

- A walkthrough that spans more than one page, or that has to wait for the person to act.
- Tours whose done and dismissed state should survive a reload.
- A welcome tour that starts by itself once (`useTourOffer`) and can be replayed from a button.

## When not to use

- A single-page tour you drive from your own state: use `Tour` directly.
- Instructions the person needs to complete a task: put them next to the control, in help text.
- A checklist of setup work with progress: use `SetupGuide`.

## Exports

| Name | Kind |
| --- | --- |
| `TourProvider` | component |
| `TourStartButton` | component |
| `useTourOffer` | hook |
| `useTours` | hook |

## API

### `TourProvider`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `tours` | `readonly TourDefinition[]` | yes |  | Every tour the app can run. |
| `location` | `{ pathname: string; search: string; }` | yes |  | The current location, from the host's router. The provider imports no router. |
| `navigate` | `(path: string) => void` | yes |  | Moves the host's router to a path (with its query). Called when a step lives on another page. |
| `normalizePath` | `(pathname: string) => string` | no | `identity` | Maps a pathname to the form step routes are written in, such as stripping a locale prefix. Default: unchanged. |
| `storageKey` | `string` | yes |  | The `localStorage` key of the progress. Include what scopes it, such as a user id. |
| `labels` | `TourProviderLabels` | yes |  | The strings of the card, in the app's language. |
| `missingBody` | `ReactNode` | yes |  | The body of a step whose target never appears and that has no `missingBody` of its own. |
| `standInNote` | `ReactNode` | no |  | Appended to the body when the spotlight is on an overflow menu's button that stands in for the real target. |
| `anchorAttribute` | `string` | no | `"data-tour"` | The attribute that marks anchors in the page. Default `data-tour`. |
| `dialogLayout` | `TourDialogLayout` | no |  | Layout switches for a target inside an open modal; see `Tour`. |
| `compactOnTyping` | `boolean \| { hideBelowHeight: number; }` | no |  | Compact or hide the card while a field is being typed in; see `Tour`. |
| `onStart` | `(tourId: string) => void` | no |  | Called once when a tour becomes active, whether from `start`, `TourStartButton` or an accepted `offer`, and before the `onStepChange` of its first step. Not called for an offer that is refused (finished, left, or something already running). |
| `onStepChange` | `(tourId: string, stepIndex: number) => void` | no |  | Called whenever the current step changes, including the first step of a run (after `onStart`). Not called again for the same step on a re-render, and not when the tour ends. |
| `onFinish` | `(tourId: string, detail: TourEventDetail) => void` | no |  | Called when a tour is finished, after the progress is saved. `detail` is the last step and the step count. |
| `onDismiss` | `(tourId: string, detail: TourEventDetail) => void` | no |  | Called when a tour is left early, after the progress is saved. `detail` is the step the person was on. |
| `children` | `ReactNode` | yes |  | The app. The tour card is rendered after it, so it sits above the page. |

### `TourStartButton`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `variant` | `"primary" \| "secondary" \| "ghost" \| "danger" \| "link"` | no | `"ghost"` | Visual weight. One `primary` per view; `danger` only for destructive actions. `link` is text with no fill, border or padding, for an action inside a sentence or a quiet "show more"; it stays text-sized on touch screens, where a pseudo-element takes the touch. |
| `standalone` | `boolean` | no |  | `variant="link"` only. Marks a link that stands on its own line (a "show more", a footer link) rather than sitting in running text: on phones and touch screens it measures 44px tall as a real box, where the default inline link stays text-sized and takes the touch through a pseudo-element. Leave it off for a link inside a sentence. |
| `size` | `"sm" \| "md" \| "lg"` | no | `"sm"` | Default `md`. With `variant="link"` the default is no size: the text inherits the font size around it. |
| `loading` | `boolean` | no |  | Shows a spinner in place of the content and ignores activation. The button keeps its width, stays focusable and reports `aria-busy`. It is not natively disabled, so keyboard focus is not lost when the work starts. |
| `fullWidth` | `boolean` | no |  | Stretches to the full width of its container. |
| `iconStart` | `ReactNode` | no |  | Decorative icon before the label; hidden from assistive technology. |
| `iconEnd` | `ReactNode` | no |  | Decorative icon after the label; hidden from assistive technology. |
| `ref` | `Ref<HTMLButtonElement>` | no |  | Forwarded to the button element. |
| `tourId` | `string` | yes |  | The tour to start. The button renders nothing when no provider is above it or the id is not one of its tours. |
| `stepIndex` | `number` | no |  | The step to start on. Default `0`. |
| `route` | `string` | no |  | Replaces that step's route for this run; see `TourNavigation.start`. |
| `onClick` | `(event: MouseEvent<HTMLButtonElement, MouseEvent>) => void` | no |  | Runs first. Call `event.preventDefault()` to keep the tour from starting. |
| `children` | `ReactNode` | yes |  | The label, such as "Show me how". |

Other native element attributes pass through to the root element.

### `useTourOffer`

Offers a tour once per mount while `enabled` (default `true`): it starts by itself unless the person already finished or left it (see `TourNavigation.offer`). For a first-visit welcome tour on a landing page. Does nothing without a provider.

```ts
useTourOffer(tourId: string, enabled?: boolean): void
```

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `tourId` | `string` | yes |  |
| `enabled` | `boolean` | no |  |

### `useTours`

The tour controls, or `null` outside a `TourProvider`: callers then render nothing.

```ts
useTours(): TourNavigation | null
```

Returned members:

| Member | Type | Required | Description |
| --- | --- | --- | --- |
| `start` | `(tourId: string, stepIndex?: number \| undefined, route?: string \| undefined) => void` | yes | Starts a tour at `stepIndex` (default `0`). `route` replaces that step's own route for this run, so a start from one record can carry its query. An unknown id does nothing. A tour that is already running is left as dismissed first (`onDismiss` is called for it). The first step is looked up a tick later, so a menu that launched the tour can close first. |
| `offer` | `(tourId: string, stepIndex?: number \| undefined, route?: string \| undefined) => boolean` | yes | Starts a tour like `start`, but only when the person has neither finished nor left it, no tour is running and none is about to start; the stored progress is read at call time, so it is safe in an effect right after hydration. Returns whether the tour will start. For a tour that should run by itself once, such as a first-visit welcome; see `useTourOffer`. |
| `progress` | `TourProgress` | yes | The tours finished and the tours left early, persisted under `storageKey`. Empty on the server and until hydration. |
| `active` | `{ tourId: string; stepIndex: number; } \| null` | yes | The tour that is running and its current step, or `null`. |

## Types

- `TourCondition`: `{ kind: "click"; } | { kind: "anchor"; anchor: string; } | { kind: "url"; pattern: RegExp; }`
- `TourDefinition`: `{ id: string; title?: string | undefined; steps: readonly TourStepDefinition[]; }`
- `TourEventDetail`: `{ stepIndex: number; stepCount: number; }`
- `TourNavigation`: `{ start: (tourId: string, stepIndex?: number | undefined, route?: string | undefined) => void; offer: (tourId: string, stepIndex?: number | undefined, route?: string | undefined) => boolean; progress: TourProgress; active: { tourId: string; stepIndex: number; } | null; }`
- `TourProgress`: `{ done: string[]; dismissed: string[]; }`
- `TourProviderLabels`: `Omit<TourLabels, "stepOf"> & { stepOf: (current: number, total: number, tour: TourDefinition) => string; }`
- `TourStartButtonProps`: `Omit<AsButton, "children" | "ref" | "href" | "onClick" | "render"> & { ref?: Ref<HTMLButtonElement> | undefined; tourId: string; stepIndex?: number | undefined; route?: string | undefined; onClick?: ((event: MouseEvent<HTMLButtonElement, MouseEvent>) => void) | undefined; children: ReactNode; }`
- `TourStepDefinition`: `{ route?: string | undefined; matchQuery?: boolean | undefined; target?: string | undefined; title: ReactNode; body: ReactNode; mode?: "read" | "do" | undefined; until?: TourCondition | undefined; placement?: "auto" | Side | undefined; missingBody?: ReactNode; }`

## Example

```tsx
import {
  TourProvider,
  TourStartButton,
  useTours,
  type TourDefinition,
} from "@lufia/design-system/components/TourProvider";
import { Button } from "@lufia/design-system/components/Button";

const tours: TourDefinition[] = [
  {
    id: "getting-started",
    title: "Getting started",
    steps: [
      { target: "create", title: "Create a project", body: "Projects hold your tasks." },
      {
        route: "/team",
        target: "invite",
        title: "Invite a teammate",
        body: "Send an invite from here.",
      },
      { title: "That is all", body: "Reopen this from the help menu." },
    ],
  },
];

<TourProvider
  tours={tours}
  location={{ pathname, search }}
  navigate={(path) => router.push(path)}
  storageKey={`tours.${userId}`}
  labels={{
    next: "Next",
    back: "Back",
    skip: "Skip tour",
    close: "Close tour",
    finish: "Done",
    stepOf: (current, total, tour) => `${tour.title}: step ${current} of ${total}`,
  }}
  missingBody="This is not on the page right now. You can skip the step."
  standInNote="It is in this menu."
>
  {children}
</TourProvider>;

// Anywhere below it:
<Button data-tour="create">New project</Button>;
<TourStartButton tourId="getting-started">Show me around</TourStartButton>;
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Right / Left arrow | Focus on the card \| Next / previous step (reversed in right-to-left text); an arrow key never finishes the tour |
| Escape | Card or no focus \| Leaves the tour. A menu or dialog opened above it closes first |
| Tab / Shift+Tab | Card \| Moves between the card's buttons; focus is not trapped |
| Enter / Space | A button \| Activates it, including `TourStartButton` |

- The card is the `Tour` card: `role="dialog"` with `aria-modal="false"`, named by the step title and described by its body, with the step counter announced politely when the step changes. The page stays operable.
- While the provider waits for a page or an anchor the card says so (`labels.seeking`); a step whose target never appears says `missingBody` and offers to skip it. Nothing hangs silently.
- When the tour ends, focus goes back to the control that started it if it is still in the page.
- Every string comes from your props, so the card is as translatable as the rest of the page.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Its stylesheet reads no `--lufia-*` tokens directly (no CSS module, or it composes other components).

## Content guidelines

Tour titles name what the person will learn; the counter reads best as "Tour title: step 2 of 5". Keep `missingBody` neutral:
the target may be missing for a reason the person cannot fix (no permission, nothing to show yet), so say they can skip it.

## Stories

- `components-overlays-tourprovider--default`
- `components-overlays-tourprovider--running`
- `components-overlays-tourprovider--waits-for-the-target`
- `components-overlays-tourprovider--inside-a-menu`
