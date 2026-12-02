"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Button, type ButtonProps } from "../Button";
import { Tour, type TourDialogLayout, type TourLabels, type TourTargetStatus } from "../Tour";
import { TourController, type TourControllerConfig } from "./tourController";
import { anchorsOnPath, isMenuStandIn, topModal } from "./tourDom";
import {
  withStepRoute,
  type TourDefinition,
  type TourEventDetail,
  type TourProgress,
  type TourSnapshot,
} from "./tourMachine";

/** The strings of the card. `stepOf` also receives the tour, to name it in the counter. */
export type TourProviderLabels = Omit<TourLabels, "stepOf"> & {
  /** The step counter, such as "Getting started · step 2 of 5". `tour.title` is there to name the tour. */
  stepOf: (current: number, total: number, tour: TourDefinition) => string;
};

/** What `useTours()` returns inside a `TourProvider`. */
export type TourNavigation = {
  /**
   * Starts a tour at `stepIndex` (default `0`). `route` replaces that step's own route for this run, so a start from one
   * record can carry its query. An unknown id does nothing. A tour that is already running is left as dismissed first (`onDismiss` is called for it). The first step is looked up a tick later, so a menu that
   * launched the tour can close first.
   */
  start: (tourId: string, stepIndex?: number, route?: string) => void;
  /**
   * Starts a tour like `start`, but only when the person has neither finished nor left it, no tour is running and none is
   * about to start; the stored progress is read at call time, so it is safe in an effect right after hydration. Returns
   * whether the tour will start. For a tour that should run by itself once, such as a first-visit welcome; see `useTourOffer`.
   */
  offer: (tourId: string, stepIndex?: number, route?: string) => boolean;
  /** The tours finished and the tours left early, persisted under `storageKey`. Empty on the server and until hydration. */
  progress: TourProgress;
  /** The tour that is running and its current step, or `null`. */
  active: { tourId: string; stepIndex: number } | null;
};

export type TourProviderProps = {
  /** Every tour the app can run. */
  tours: readonly TourDefinition[];
  /** The current location, from the host's router. The provider imports no router. */
  location: { pathname: string; search: string };
  /** Moves the host's router to a path (with its query). Called when a step lives on another page. */
  navigate: (path: string) => void;
  /** Maps a pathname to the form step routes are written in, such as stripping a locale prefix. Default: unchanged. */
  normalizePath?: (pathname: string) => string;
  /** The `localStorage` key of the progress. Include what scopes it, such as a user id. */
  storageKey: string;
  /** The strings of the card, in the app's language. */
  labels: TourProviderLabels;
  /** The body of a step whose target never appears and that has no `missingBody` of its own. */
  missingBody: ReactNode;
  /** Appended to the body when the spotlight is on an overflow menu's button that stands in for the real target. */
  standInNote?: ReactNode;
  /** The attribute that marks anchors in the page. Default `data-tour`. */
  anchorAttribute?: string;
  /** Layout switches for a target inside an open modal; see `Tour`. */
  dialogLayout?: TourDialogLayout;
  /** Compact or hide the card while a field is being typed in; see `Tour`. */
  compactOnTyping?: boolean | { hideBelowHeight: number };
  /**
   * Called once when a tour becomes active, whether from `start`, `TourStartButton` or an accepted `offer`, and before the
   * `onStepChange` of its first step. Not called for an offer that is refused (finished, left, or something already running).
   */
  onStart?: (tourId: string) => void;
  /**
   * Called whenever the current step changes, including the first step of a run (after `onStart`). Not called again for the
   * same step on a re-render, and not when the tour ends.
   */
  onStepChange?: (tourId: string, stepIndex: number) => void;
  /** Called when a tour is finished, after the progress is saved. `detail` is the last step and the step count. */
  onFinish?: (tourId: string, detail: TourEventDetail) => void;
  /** Called when a tour is left early, after the progress is saved. `detail` is the step the person was on. */
  onDismiss?: (tourId: string, detail: TourEventDetail) => void;
  /** The app. The tour card is rendered after it, so it sits above the page. */
  children: ReactNode;
};

type TourContextValue = { api: TourNavigation; known: ReadonlySet<string> };

const TourContext = createContext<TourContextValue | null>(null);

/** The tour controls, or `null` outside a `TourProvider`: callers then render nothing. */
export function useTours(): TourNavigation | null {
  return useContext(TourContext)?.api ?? null;
}

const TICK_MS = 150;
const none = () => null;
const identity = (pathname: string) => pathname;

function Overlay({
  snapshot,
  controller,
  labels,
  missingBody,
  standInNote,
  anchorAttribute,
  dialogLayout,
  compactOnTyping,
}: {
  snapshot: TourSnapshot<HTMLElement>;
  controller: TourController;
  labels: TourProviderLabels;
  missingBody: ReactNode;
  standInNote?: ReactNode;
  anchorAttribute: string;
  dialogLayout?: TourDialogLayout;
  compactOnTyping?: boolean | { hideBelowHeight: number };
}) {
  const machine = controller.machine;
  const { tour, index, status, anchor } = snapshot;
  // The machine's anchor is the target (a new ref per anchor, so a late one is scrolled into view). There is no selector to
  // fall back on: an element the machine does not count as reachable stays unhighlighted.
  const steps = useMemo(
    () =>
      tour.steps.map((own, position) => ({
        target: position === index ? { current: anchor } : undefined,
        title: own.title,
        body: own.body,
        placement: own.placement ?? "auto",
        mode: own.mode === "do" ? ("do" as const) : ("read" as const),
        missingBody: own.missingBody ?? missingBody,
        standInNote,
      })),
    [tour, index, anchor, missingBody, standInNote],
  );
  const tourLabels = useMemo<TourLabels>(
    () => ({ ...labels, stepOf: (current, total) => labels.stepOf(current, total, tour) }),
    [labels, tour],
  );
  const targetStatus: TourTargetStatus = status === "missing" ? (topModal() ? "blocked" : "missing") : status;
  const target = tour.steps[index]?.target;

  return (
    <Tour
      key={tour.id}
      open
      steps={steps}
      stepIndex={index}
      labels={tourLabels}
      targetStatus={targetStatus}
      isStandIn={(element) => isMenuStandIn(element, target, anchorAttribute)}
      dialogLayout={dialogLayout}
      compactOnTyping={compactOnTyping}
      showCloseButton={false}
      skipOnLastStep
      onStepChange={(next) => (next > index ? machine.next() : machine.previous())}
      onFinish={() => machine.next()}
      onClose={() => machine.exit()}
    />
  );
}

/**
 * Runs guided tours across pages: it follows the host's location, navigates to the page a step lives on, waits for the
 * step's anchor, completes `do` steps when the person acts, and remembers which tours were finished or left. The card is
 * the package `Tour`. Render it once, inside the router, above the pages.
 */
export function TourProvider({
  tours,
  location,
  navigate,
  normalizePath = identity,
  storageKey,
  labels,
  missingBody,
  standInNote,
  anchorAttribute = "data-tour",
  dialogLayout,
  compactOnTyping,
  onStart,
  onStepChange,
  onFinish,
  onDismiss,
  children,
}: TourProviderProps) {
  const config: TourControllerConfig = {
    pathname: location.pathname,
    search: location.search,
    navigate,
    normalizePath,
    storageKey,
    anchorAttribute,
    onStart,
    onStepChange,
    onFinish,
    onDismiss,
  };
  const [controller] = useState(() => new TourController(config));
  const machine = controller.machine;
  useEffect(() => {
    controller.configure(config);
  });
  useEffect(() => {
    // The router moved: a step that was waiting for its page can look again.
    machine.tick();
  }, [machine, location.pathname, location.search]);
  const progress = useSyncExternalStore(
    controller.subscribeProgress,
    controller.getProgress,
    controller.getServerProgress,
  );
  const snapshot = useSyncExternalStore(machine.subscribe, machine.getSnapshot, none);
  const running = snapshot !== null;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => machine.tick(), TICK_MS);
    const onClick = (event: MouseEvent) =>
      machine.clicked(anchorsOnPath(event.target, controller.anchorAttribute));
    document.addEventListener("click", onClick, true);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, [controller, machine, running]);

  // Going away (a layout switch, a sign-out) is not the person leaving: nothing is recorded, nothing stays pending.
  useEffect(() => () => controller.dispose(), [controller]);

  const toursRef = useRef(tours);
  useEffect(() => {
    toursRef.current = tours;
  });
  const start = useCallback(
    (tourId: string, stepIndex = 0, route?: string) => {
      const found = toursRef.current.find((tour) => tour.id === tourId);
      if (!found) return;
      controller.schedule(route ? withStepRoute(found, stepIndex, route) : found, stepIndex);
    },
    [controller],
  );
  const offer = useCallback(
    (tourId: string, stepIndex = 0, route?: string) => {
      const found = toursRef.current.find((tour) => tour.id === tourId);
      if (!found) return false;
      return controller.offer(route ? withStepRoute(found, stepIndex, route) : found, stepIndex);
    },
    [controller],
  );
  // Keyed by the ids, so an inline `tours` array does not re-render every consumer on each render.
  const ids = tours.map((tour) => tour.id).join("\u0000");
  const known = useMemo(() => new Set(ids.split("\u0000")), [ids]);
  const activeId = snapshot?.tour.id;
  const activeStep = snapshot?.index;
  const value = useMemo<TourContextValue>(
    () => ({
      api: {
        start,
        offer,
        progress,
        active:
          activeId !== undefined && activeStep !== undefined
            ? { tourId: activeId, stepIndex: activeStep }
            : null,
      },
      known,
    }),
    [start, offer, progress, activeId, activeStep, known],
  );

  return (
    <TourContext.Provider value={value}>
      {children}
      {snapshot ? (
        <Overlay
          snapshot={snapshot}
          controller={controller}
          labels={labels}
          missingBody={missingBody}
          standInNote={standInNote}
          anchorAttribute={anchorAttribute}
          dialogLayout={dialogLayout}
          compactOnTyping={compactOnTyping}
        />
      ) : null}
    </TourContext.Provider>
  );
}

/**
 * Offers a tour once per mount while `enabled` (default `true`): it starts by itself unless the person already finished or
 * left it (see `TourNavigation.offer`). For a first-visit welcome tour on a landing page. Does nothing without a provider.
 */
export function useTourOffer(tourId: string, enabled = true): void {
  const tours = useTours();
  const offered = useRef(false);
  useEffect(() => {
    if (!tours || !enabled || offered.current) return;
    offered.current = true;
    tours.offer(tourId);
  }, [tours, tourId, enabled]);
}

export type TourStartButtonProps = Omit<
  Extract<ButtonProps, { href?: undefined }>,
  "onClick" | "children" | "render" | "href" | "ref"
> & {
  /** Forwarded to the button element. */
  ref?: Ref<HTMLButtonElement>;
  /** The tour to start. The button renders nothing when no provider is above it or the id is not one of its tours. */
  tourId: string;
  /** The step to start on. Default `0`. */
  stepIndex?: number;
  /** Replaces that step's route for this run; see `TourNavigation.start`. */
  route?: string;
  /** Runs first. Call `event.preventDefault()` to keep the tour from starting. */
  onClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  /** The label, such as "Show me how". */
  children: ReactNode;
};

/**
 * A button that starts a tour, such as "Show me how" on a notice. It renders nothing without a `TourProvider` above it or
 * for an unknown `tourId`, so it can sit in shared content.
 */
export function TourStartButton({
  tourId,
  stepIndex,
  route,
  onClick,
  children,
  type = "button",
  variant = "ghost",
  size = "sm",
  ...rest
}: TourStartButtonProps) {
  const context = useContext(TourContext);
  if (!context || !context.known.has(tourId)) return null;
  return (
    <Button
      {...rest}
      type={type}
      variant={variant}
      size={size}
      data-tour-start={tourId}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) context.api.start(tourId, stepIndex, route);
      }}
    >
      {children}
    </Button>
  );
}
