import type { ReactNode } from "react";
import type { TourStep } from "../Tour";

/** What a `do` step waits for. The default is a click on the step's own target. */
export type TourCondition =
  | { kind: "click" }
  /** Another anchor became visible (a dialog opened, a section appeared). */
  | { kind: "anchor"; anchor: string }
  /** The location (path and query, after `normalizePath`) matches, for example after a save redirects. */
  | { kind: "url"; pattern: RegExp };

export type TourStepDefinition = {
  /** The page this step lives on, a path with an optional query. The provider navigates there when the person is elsewhere. */
  route?: string;
  /** Count the query of `route` too: the same path with another query still navigates. Default `false`: the path decides. */
  matchQuery?: boolean;
  /** The anchor to spotlight: the value of the anchor attribute (`data-tour`) on the element. Without one the card is centred. */
  target?: string;
  title: ReactNode;
  body: ReactNode;
  /** `read` (default) explains; `do` waits until the person acts (see `until`). */
  mode?: "read" | "do";
  /** What completes a `do` step. Default: a click on the target. */
  until?: TourCondition;
  /** Which side of the target the card opens on; see `TourStep`. */
  placement?: TourStep["placement"];
  /** Shown in place of `body` when the target never appears (no permission, an empty state). Falls back to the provider's `missingBody`. */
  missingBody?: ReactNode;
};

export type TourDefinition = {
  /** Stable id: `start` takes it and the progress records it. */
  id: string;
  /** Passed to `labels.stepOf` as its third argument, to name the tour in the step counter. */
  title?: string;
  steps: readonly TourStepDefinition[];
};

/** Where a tour was when it ended: the step the person was on (the last one for a finished tour) and how many it has. */
export type TourEventDetail = { stepIndex: number; stepCount: number };

/** Completed and dismissed tours, by id. */
export type TourProgress = { done: string[]; dismissed: string[] };

export type TourStatus = "seeking" | "ready" | "missing";
export type TourSnapshot<A> = { tour: TourDefinition; index: number; status: TourStatus; anchor: A | null };

export interface TourEnv<A> {
  /** The first reachable element carrying this anchor, or `null`. */
  findAnchor(id: string): A | null;
  /** The current path and query, after `normalizePath`, such as `/projects?view=board`. */
  location(): string;
  /** Maps a pathname to the one a step's route is written in (strips a locale prefix, say). */
  normalizePath(pathname: string): string;
  navigate(route: string): void;
  now(): number;
}

/** How long a step waits for its anchor before saying that it is missing. */
export const SEEK_TIMEOUT_MS = 2500;
/** The same wait after a navigation, which has to load the next page first. */
export const NAVIGATION_TIMEOUT_MS = 8000;

/** The path of a location or route, without query and hash or a trailing slash, as `normalizePath` maps it. */
export function pagePath(
  location: string,
  normalizePath: (pathname: string) => string = (path) => path,
): string {
  return normalizePath(trimTrailingSlashes(location.split(/[?#]/)[0] || "/") || "/");
}

/** Drops trailing slashes with a scan instead of `/\/+$/`, which backtracks polynomially on long runs of slashes. */
function trimTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 0 && path.charCodeAt(end - 1) === 47) end -= 1;
  return path.slice(0, end);
}

function queryOf(location: string): URLSearchParams {
  return new URLSearchParams((location.split("#")[0] ?? "").split("?")[1] ?? "");
}

/** Whether a step's page is the one shown: the path, and with `matchQuery` every query parameter of its route. */
export function stepOnRoute(
  step: Pick<TourStepDefinition, "route" | "matchQuery">,
  location: string,
  normalizePath?: (pathname: string) => string,
): boolean {
  if (!step.route) return true;
  if (pagePath(step.route, normalizePath) !== pagePath(location, normalizePath)) return false;
  if (!step.matchQuery) return true;
  const actual = queryOf(location);
  return [...queryOf(step.route)].every(([key, value]) => actual.get(key) === value);
}

/** A copy of the tour whose step `index` lives on `route` (query included): one run on a named record, without a second definition. */
export function withStepRoute(tour: TourDefinition, index: number, route: string): TourDefinition {
  return {
    ...tour,
    steps: tour.steps.map((step, position) =>
      position === index ? { ...step, route, matchQuery: true } : step,
    ),
  };
}

const EMPTY: TourProgress = { done: [], dismissed: [] };

export function readTourProgress(storage: Pick<Storage, "getItem"> | null, key: string): TourProgress {
  try {
    const parsed = JSON.parse(storage?.getItem(key) ?? "null") as Partial<TourProgress> | null;
    const list = (value: unknown) =>
      Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    return parsed && typeof parsed === "object"
      ? { done: list(parsed.done), dismissed: list(parsed.dismissed) }
      : EMPTY;
  } catch {
    // Storage that throws (blocked, private mode) or holds garbage reads as nothing yet.
    return EMPTY;
  }
}

/** Records how a tour ended and returns the new progress, also when it could not be stored. */
export function recordTourOutcome(
  storage: Pick<Storage, "getItem" | "setItem"> | null,
  key: string,
  tourId: string,
  completed: boolean,
): TourProgress {
  const before = readTourProgress(storage, key);
  const done = completed || before.done.includes(tourId);
  const next: TourProgress = {
    done: done ? [...new Set([...before.done, tourId])] : before.done,
    dismissed: done
      ? before.dismissed.filter((id) => id !== tourId)
      : [...new Set([...before.dismissed, tourId])],
  };
  try {
    storage?.setItem(key, JSON.stringify(next));
  } catch {
    // Quota or a blocked store: the progress still holds for this session.
  }
  return next;
}

/**
 * The framework-free core of a running tour. The React side supplies the environment (DOM anchors, location, router) and
 * calls `tick()` on a timer and after location changes.
 */
export class TourMachine<A> {
  private snapshot: TourSnapshot<A> | null = null;
  private since = 0;
  private timeout = SEEK_TIMEOUT_MS;
  private entryLocation = "";
  private sawAnchor = false;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly env: TourEnv<A>,
    private readonly onEnd: (tourId: string, completed: boolean, detail: TourEventDetail) => void = () => {},
    /** Called when a step becomes the current one; `started` is true for the first step of a run. */
    private readonly onStep: (tourId: string, stepIndex: number, started: boolean) => void = () => {},
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;

  get step(): TourStepDefinition | null {
    return this.snapshot ? (this.snapshot.tour.steps[this.snapshot.index] ?? null) : null;
  }

  /** Starts at `step`, clamped to the tour, so a contextual start can skip what the person already did. */
  start(tour: TourDefinition, step = 0) {
    if (!tour.steps.length) return;
    this.enter(tour, Math.min(Math.max(0, step), tour.steps.length - 1), true);
  }

  /** A `do` step moves on by itself, unless its anchor is missing (then it is skipped). */
  next() {
    const current = this.snapshot;
    const step = this.step;
    if (!current || !step) return;
    if (step.mode === "do" && current.status !== "missing") return;
    this.advance();
  }

  previous() {
    const current = this.snapshot;
    if (current && current.index > 0) this.enter(current.tour, current.index - 1);
  }

  exit() {
    this.finish(false);
  }

  /** Drops the running tour without recording an outcome: the host is going away, the person did not leave. */
  discard() {
    if (!this.snapshot) return;
    this.snapshot = null;
    this.emit();
  }

  /** The anchors on the path of a click, innermost first. */
  clicked(anchors: readonly string[]) {
    const step = this.step;
    if (!step || step.mode !== "do" || !step.target) return;
    if ((step.until ?? { kind: "click" }).kind === "click" && anchors.includes(step.target)) this.advance();
  }

  /** Finds the anchor and checks the conditions of a `do` step. */
  tick() {
    const current = this.snapshot;
    const step = this.step;
    if (!current || !step) return;
    if (
      step.mode === "do" &&
      step.until &&
      step.until.kind !== "click" &&
      this.conditionMet(step.until, step)
    ) {
      this.advance();
      return;
    }
    // While the router is still on the previous page, its anchors do not count.
    const arrived = stepOnRoute(step, this.env.location(), this.env.normalizePath);
    if (!step.target && arrived) return this.update({ status: "ready", anchor: null });
    const anchor = arrived && step.target ? this.env.findAnchor(step.target) : null;
    if (anchor) {
      this.sawAnchor = true;
      return this.update({ status: "ready", anchor });
    }
    if (current.status === "ready") {
      // The anchor went away (a dialog closed, the page changed): look for it again.
      this.since = this.env.now();
      this.timeout = arrived ? SEEK_TIMEOUT_MS : NAVIGATION_TIMEOUT_MS;
      return this.update({ status: "seeking", anchor: null });
    }
    if (current.status === "seeking" && this.env.now() - this.since >= this.timeout) {
      this.update({ status: "missing", anchor: null });
    }
  }

  private conditionMet(condition: TourCondition, step: TourStepDefinition): boolean {
    if (condition.kind === "anchor") return this.env.findAnchor(condition.anchor) !== null;
    if (condition.kind === "url") {
      const here = this.env.location();
      // A global or sticky pattern remembers where its last match ended.
      condition.pattern.lastIndex = 0;
      if (!condition.pattern.test(here)) return false;
      // A query left by an earlier save must not complete this step: the page has to change since the step began, or the
      // step's own form has to be gone.
      return (
        here !== this.entryLocation ||
        (this.sawAnchor && !!step.target && this.env.findAnchor(step.target) === null)
      );
    }
    return false;
  }

  private advance() {
    const current = this.snapshot;
    if (!current) return;
    if (current.index + 1 >= current.tour.steps.length) this.finish(true);
    else this.enter(current.tour, current.index + 1);
  }

  private enter(tour: TourDefinition, index: number, started = false) {
    const step = tour.steps[index];
    if (!step) return;
    this.entryLocation = this.env.location();
    this.sawAnchor = false;
    this.since = this.env.now();
    this.timeout = SEEK_TIMEOUT_MS;
    const away = Boolean(step.route) && !stepOnRoute(step, this.env.location(), this.env.normalizePath);
    if (away && step.route) {
      this.env.navigate(step.route);
      this.timeout = NAVIGATION_TIMEOUT_MS;
    }
    // A step on another page is not ready until the router arrives, even with no target to wait for.
    this.snapshot = { tour, index, status: step.target || away ? "seeking" : "ready", anchor: null };
    this.emit();
    this.onStep(tour.id, index, started);
    this.tick();
  }

  private finish(completed: boolean) {
    const current = this.snapshot;
    if (!current) return;
    this.snapshot = null;
    this.emit();
    this.onEnd(current.tour.id, completed, {
      stepIndex: current.index,
      stepCount: current.tour.steps.length,
    });
  }

  private update(change: Pick<TourSnapshot<A>, "status" | "anchor">) {
    const current = this.snapshot;
    if (!current || (current.status === change.status && current.anchor === change.anchor)) return;
    this.snapshot = { ...current, ...change };
    this.emit();
  }

  private emit() {
    this.listeners.forEach((listener) => listener());
  }
}
