import { browserStorage, findTourAnchor } from "./tourDom";
import {
  readTourProgress,
  recordTourOutcome,
  TourMachine,
  type TourDefinition,
  type TourEventDetail,
  type TourProgress,
} from "./tourMachine";

const EMPTY: TourProgress = { done: [], dismissed: [] };

/** What the host supplies; the provider refreshes it after every render, so the machine always reads the latest. */
export type TourControllerConfig = {
  pathname: string;
  search: string;
  navigate: (path: string) => void;
  normalizePath: (pathname: string) => string;
  storageKey: string;
  anchorAttribute: string;
  onStart?: (tourId: string) => void;
  onStepChange?: (tourId: string, stepIndex: number) => void;
  onFinish?: (tourId: string, detail: TourEventDetail) => void;
  onDismiss?: (tourId: string, detail: TourEventDetail) => void;
};

/**
 * Browser glue around `TourMachine`: the host's router, the done and dismissed memory and the focus to restore when a tour
 * ends. It lives outside React so the provider only subscribes.
 */
export class TourController {
  readonly machine: TourMachine<HTMLElement>;
  private opener: HTMLElement | null = null;
  private progress: TourProgress | null = null;
  private readonly timers = new Set<number>();
  /** Starts scheduled and not yet run, so a second offer in the same tick does not replace the first. */
  private scheduledStarts = 0;
  private replacing = false;
  private readonly listeners = new Set<() => void>();

  constructor(private config: TourControllerConfig) {
    this.machine = new TourMachine<HTMLElement>(
      {
        findAnchor: (id) => findTourAnchor(id, this.config.anchorAttribute),
        location: () => {
          const { pathname, search, normalizePath } = this.config;
          const query = search && !search.startsWith("?") ? `?${search}` : search;
          return `${normalizePath(pathname)}${query}`;
        },
        normalizePath: (pathname) => this.config.normalizePath(pathname),
        navigate: (path) => this.config.navigate(path),
        now: () => Date.now(),
      },
      (tourId, completed, detail) => this.ended(tourId, completed, detail),
      (tourId, stepIndex, started) => this.stepped(tourId, stepIndex, started),
    );
  }

  /** Replaces what the host supplied, after a render. */
  configure(config: TourControllerConfig) {
    const rekeyed = config.storageKey !== this.config.storageKey;
    this.config = config;
    if (rekeyed) {
      // Another person's progress: read it again under the new key.
      this.progress = null;
      this.listeners.forEach((listener) => listener());
    }
  }

  /** The attribute that marks anchors, as of the latest render. */
  get anchorAttribute() {
    return this.config.anchorAttribute;
  }

  /** Starts a tour a tick later, so the menu that launched it can close first. */
  schedule(tour: TourDefinition, step: number) {
    this.scheduledStarts += 1;
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      this.scheduledStarts -= 1;
      this.start(tour, step);
    }, 0);
    this.timers.add(timer);
  }

  /**
   * Schedules a tour only when the person has neither finished nor left it and nothing else is running or about to start.
   * Reads the stored progress at call time, so it is safe in an effect right after hydration. Returns whether it starts.
   */
  offer(tour: TourDefinition, step: number): boolean {
    const progress = this.getProgress();
    if (progress.done.includes(tour.id) || progress.dismissed.includes(tour.id)) return false;
    if (this.machine.getSnapshot() || this.scheduledStarts > 0) return false;
    this.schedule(tour, step);
    return true;
  }

  /** Starts a tour now. One already running is left as dismissed first. */
  start(tour: TourDefinition, step: number) {
    if (this.machine.getSnapshot()) {
      this.replacing = true;
      this.machine.exit();
      this.replacing = false;
    } else {
      this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    this.machine.start(tour, step);
  }

  /** The host is going away: clears what is pending and drops the running tour without recording it. */
  dispose() {
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers.clear();
    this.scheduledStarts = 0;
    this.opener = null;
    this.machine.discard();
  }

  subscribeProgress = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  /** Read lazily in the browser; the server snapshot is always empty. */
  getProgress = (): TourProgress =>
    (this.progress ??= readTourProgress(browserStorage(), this.config.storageKey));
  getServerProgress = (): TourProgress => EMPTY;

  /** A host callback that throws is logged: it must not stop the tour or the focus hand-back. */
  private notify(call: () => void) {
    try {
      call();
    } catch (error) {
      console.error(error);
    }
  }

  private stepped(tourId: string, stepIndex: number, started: boolean) {
    if (started) this.notify(() => this.config.onStart?.(tourId));
    this.notify(() => this.config.onStepChange?.(tourId, stepIndex));
  }

  private ended(tourId: string, completed: boolean, detail: TourEventDetail) {
    this.progress = recordTourOutcome(browserStorage(), this.config.storageKey, tourId, completed);
    this.listeners.forEach((listener) => listener());
    this.notify(() =>
      completed ? this.config.onFinish?.(tourId, detail) : this.config.onDismiss?.(tourId, detail),
    );
    // A tour that is being replaced hands focus on to the next one, not back to the page.
    if (this.replacing) return;
    const back = this.opener;
    this.opener = null;
    if (back?.isConnected && !back.closest("[inert]")) {
      const timer = window.setTimeout(() => {
        this.timers.delete(timer);
        back.focus({ preventScroll: true });
      }, 0);
      this.timers.add(timer);
    }
  }
}
