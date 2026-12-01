import { browserStorage, findTourAnchor } from "./tourDom";
import {
  readTourProgress,
  recordTourOutcome,
  TourMachine,
  type TourDefinition,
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
  onFinish?: (tourId: string) => void;
  onDismiss?: (tourId: string) => void;
};

/**
 * Browser glue around `TourMachine`: the host's router, the done and dismissed memory and the focus to restore when a tour
 * ends. It lives outside React so the provider only subscribes.
 */
export class TourController {
  readonly machine: TourMachine<HTMLElement>;
  private opener: HTMLElement | null = null;
  private progress: TourProgress | null = null;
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
      (tourId, completed) => this.ended(tourId, completed),
    );
  }

  /** Replaces what the host supplied, after a render. */
  configure(config: TourControllerConfig) {
    this.config = config;
  }

  /** The attribute that marks anchors, as of the latest render. */
  get anchorAttribute() {
    return this.config.anchorAttribute;
  }

  start(tour: TourDefinition, step: number) {
    if (!this.machine.getSnapshot()) {
      this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    this.machine.start(tour, step);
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

  private ended(tourId: string, completed: boolean) {
    this.progress = recordTourOutcome(browserStorage(), this.config.storageKey, tourId, completed);
    this.listeners.forEach((listener) => listener());
    if (completed) this.config.onFinish?.(tourId);
    else this.config.onDismiss?.(tourId);
    const back = this.opener;
    this.opener = null;
    if (back?.isConnected && !back.closest("[inert]")) {
      window.setTimeout(() => back.focus({ preventScroll: true }), 0);
    }
  }
}
