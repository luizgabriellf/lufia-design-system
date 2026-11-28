"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Badge } from "../Badge";
import { Card } from "../Card";
import { useLufia } from "../LufiaProvider";
import { MoreActions } from "../MoreActions";
import { VisuallyHidden } from "../VisuallyHidden";
import styles from "./Board.module.css";

export type BoardItem = {
  /** Stable identifier of the item, unique across the whole board. */
  id: string;
  /** Plain-text name, used in accessible names and announcements. */
  label: string;
  /** Visible title of the card. Defaults to `label`. */
  title?: ReactNode;
  /**
   * Makes the card title a link (through `LufiaLink`) and the whole card clickable through a stretched link. The move
   * menu button stays a separate control, never nested in the link.
   */
  href?: string;
  /** Small lines under the title, such as who and when. */
  meta?: ReactNode;
  /** Badges row, such as a status or a priority. */
  badges?: ReactNode;
};

export type BoardColumn = {
  /** Stable key of the column, the value `onMove` and `moveTargets` use. */
  key: string;
  /** Heading of the column. */
  title: string;
  /** The cards of the column, in order. */
  items: readonly BoardItem[];
  /** Number shown next to the title. Defaults to `items.length`; lets a column show a total larger than the cards rendered. */
  count?: number;
  /** Text shown when the column has no items. */
  emptyLabel: string;
  /** Content under the cards, such as a "show all" link. */
  footer?: ReactNode;
};

export type BoardMoveTarget = {
  /** Key of the destination column. */
  key: string;
  /** Visible name of the destination, shown in the move menu. */
  label: string;
};

export type BoardProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** Accessible name of the board region. */
  label: string;
  /** The columns, in order. */
  columns: readonly BoardColumn[];
  /** Ref to the board region element. */
  ref?: Ref<HTMLDivElement>;
  /** Heading level of the column titles (2 to 5); the card titles use the next level. Pick the one that fits the page outline. Defaults to 3. */
  headingLevel?: 2 | 3 | 4 | 5;
  /**
   * The columns an item may move to from its column. An empty list, or leaving the prop out, means the item cannot
   * move: its card is not draggable and has no move menu.
   */
  moveTargets?: (item: BoardItem, fromColumn: string) => readonly BoardMoveTarget[];
  /**
   * Text placed before each destination in the move menu, such as "Move to". The menu item reads
   * `${moveToLabel} ${target.label}`.
   */
  moveToLabel?: string;
  /**
   * Called when a card is dropped on an allowed column or a destination is chosen in its move menu. The app performs the
   * move (often asynchronously, or by navigating) and re-renders with new `columns`: the board never reorders items
   * itself. Without it the board is read only: no drag and no menu.
   */
  onMove?: (item: BoardItem, toColumn: string) => void;
  /**
   * Accessible name of an item's move menu button, such as "Move" followed by the item label. Without it the name is
   * the `moveItem` label of `LufiaProvider` (English "Move") followed by the item's `label`; set one of the two for the
   * app's language.
   */
  moveMenuLabel?: (item: BoardItem) => string;
  /**
   * Text announced to assistive technology (a polite status) once a move has landed: the item has appeared in another
   * column after `onMove`, whether by menu or by drag. Without it nothing is announced. After a move from the menu,
   * focus also goes to the card in its new column when focus is on the page body or inside the board: its move
   * button, else its link, else the card itself. The board waits up to 10 seconds for the move to show up in `columns`.
   */
  announcement?: (item: BoardItem, toColumn: BoardColumn) => string;
  /**
   * How long, in milliseconds, a finger or pen must stay on a card before it starts to drag. Moving more than a few pixels
   * first is a scroll, and lifting first is a tap: neither starts a drag. Defaults to 450.
   */
  longPressDelay?: number;
};

type Dragging = { item: BoardItem; allowed: ReadonlySet<string>; touch?: boolean };
type PendingMove = { id: string; from: string; focus: boolean; startedAt: number };

/** The press, then drag, of a finger or pen. `ghost` and the frame loop exist only once the drag is active. */
type TouchDrag = {
  pointerId: number;
  card: HTMLElement;
  item: BoardItem;
  from: string;
  allowed: ReadonlySet<string>;
  startX: number;
  startY: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  active: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
  frame: number | undefined;
  reduced: boolean;
  ghost: HTMLElement | undefined;
  stop: () => void;
};

/** How long a requested move may take to show up in `columns` before the board stops waiting for it. */
const MOVE_BUDGET_MS = 10_000;
/** Pixels a press may travel before it counts as a scroll rather than a long press. */
const PRESS_SLOP = 8;
/** Distance from the board's edge, in pixels, where a dragged card scrolls the board sideways. */
const EDGE_ZONE = 40;
const DEFAULT_LONG_PRESS_MS = 450;
/** Descendants that keep their own touch behaviour: a press on them never starts a drag. */
const OWN_TOUCH = "button, input, select, textarea, [role='button'], [role^='menuitem']";

const reducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

/**
 * A board of cards in columns, where a card can move to another column. Wide screens show the columns side by side; narrow
 * ones scroll them sideways inside the board, one column at a time.
 *
 * A card moves by dragging it onto a column (mouse), by a long press and drag (touch and pen: HTML5 drag and drop does not
 * work with a finger) or through its move menu (keyboard and assistive technology, always there). The board holds no order
 * of its own: `onMove` reports the intent and the app re-renders.
 */
export function Board({
  label,
  columns,
  moveTargets,
  onMove,
  moveMenuLabel,
  moveToLabel,
  announcement,
  longPressDelay = DEFAULT_LONG_PRESS_MS,
  headingLevel = 3,
  className,
  ref,
  ...rest
}: BoardProps) {
  const baseId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pendingRef = useRef<PendingMove | null>(null);
  const touchRef = useRef<TouchDrag | null>(null);
  const columnsRef = useRef(columns);
  const requestMoveRef = useRef<(item: BoardItem, from: string, to: string, focus: boolean) => void>(
    () => {},
  );
  const announcementRef = useRef(announcement);
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [scrollable, setScrollable] = useState(false);
  const [status, setStatus] = useState("");
  const cardHeading = Math.min(6, headingLevel + 1) as 3 | 4 | 5 | 6;
  const Heading = `h${headingLevel}` as const;

  const targetsOf = (item: BoardItem, from: string) => (onMove ? (moveTargets?.(item, from) ?? []) : []);

  const endDrag = () => {
    setDragging(null);
    setOver(null);
  };

  const dropAllowed = (key: string) => dragging?.allowed.has(key) === true;

  // Finger and pen: a long press picks the card up, a ghost follows the finger, the columns are found by hit-testing.
  // The page scroll is only held back once the drag is active, so a quick swipe on a card still scrolls.
  const startTouchPress = (
    event: ReactPointerEvent<HTMLElement>,
    item: BoardItem,
    from: string,
    allowed: ReadonlySet<string>,
  ) => {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    // React events bubble through portals (the open move menu): only presses inside the card in the DOM count.
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (event.target instanceof Element && event.target.closest(OWN_TOUCH)) return;
    if (touchRef.current) {
      touchRef.current.stop();
      return;
    }
    const card = event.currentTarget;
    const touch: TouchDrag = {
      pointerId: event.pointerId,
      card,
      item,
      from,
      allowed,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      offsetX: 0,
      offsetY: 0,
      active: false,
      timer: undefined,
      frame: undefined,
      reduced: false,
      ghost: undefined,
      stop: () => {},
    };
    touchRef.current = touch;

    const columnAt = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      const column = hit?.closest<HTMLElement>("[data-column]");
      const key = column?.dataset.column;
      return key !== undefined && rootRef.current?.contains(column ?? null) && allowed.has(key) ? key : null;
    };
    const place = () => {
      if (touch.ghost) {
        touch.ghost.style.transform = `translate3d(${touch.x - touch.offsetX}px, ${touch.y - touch.offsetY}px, 0)`;
      }
    };
    const hover = () => {
      const key = columnAt(touch.x, touch.y);
      setOver((current) => (current === key ? current : key));
    };
    const frame = () => {
      touch.frame = requestAnimationFrame(frame);
      const root = rootRef.current;
      if (!root) return;
      const rect = root.getBoundingClientRect();
      const toStart = touch.x - rect.left;
      const toEnd = rect.right - touch.x;
      const { reduced } = touch;
      let step = 0;
      if (toStart < EDGE_ZONE) step = -(reduced ? 8 : 2 + 14 * (1 - Math.max(toStart, 0) / EDGE_ZONE));
      else if (toEnd < EDGE_ZONE) step = reduced ? 8 : 2 + 14 * (1 - Math.max(toEnd, 0) / EDGE_ZONE);
      if (step === 0) return;
      const before = root.scrollLeft;
      root.scrollLeft += step;
      if (root.scrollLeft !== before) hover();
    };
    const block = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    const onTouchMove = (e: Event) => {
      if (touch.active) block(e);
    };
    const onContextMenu = block;
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== touch.pointerId) return;
      touch.x = e.clientX;
      touch.y = e.clientY;
      if (!touch.active) {
        if (Math.hypot(touch.x - touch.startX, touch.y - touch.startY) > PRESS_SLOP) touch.stop();
        return;
      }
      place();
      hover();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== touch.pointerId) return;
      const wasActive = touch.active;
      touch.x = e.clientX;
      touch.y = e.clientY;
      const target = wasActive ? columnAt(touch.x, touch.y) : null;
      touch.stop();
      if (!wasActive) return;
      // The pointer-up of a drag must not also follow the card's link.
      const swallow = (click: Event) => click.preventDefault();
      document.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", swallow, true), 100);
      if (target && target !== from) {
        requestMoveRef.current(item, findColumnOf(columnsRef.current, item.id) ?? from, target, false);
      }
    };
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === touch.pointerId) touch.stop();
    };
    const onOtherPointer = (e: PointerEvent) => {
      if (e.pointerId !== touch.pointerId) touch.stop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") touch.stop();
    };

    const listeners: [string, EventListener, AddEventListenerOptions?][] = [
      ["pointermove", onMove as EventListener],
      ["pointerup", onUp as EventListener],
      ["pointercancel", onCancel as EventListener],
      ["pointerdown", onOtherPointer as EventListener],
      ["keydown", onKey as EventListener],
      ["contextmenu", onContextMenu],
    ];
    for (const [type, listener, options] of listeners) document.addEventListener(type, listener, options);
    // Non-passive, on the board (see the mount effect), so the drag can hold the page and the board still once it starts.
    const surface = rootRef.current;
    surface?.addEventListener("touchmove", onTouchMove, { passive: false });

    touch.stop = () => {
      clearTimeout(touch.timer);
      if (touch.frame !== undefined) cancelAnimationFrame(touch.frame);
      for (const [type, listener, options] of listeners)
        document.removeEventListener(type, listener, options);
      surface?.removeEventListener("touchmove", onTouchMove);
      touch.ghost?.remove();
      if (card.hasPointerCapture?.(touch.pointerId)) card.releasePointerCapture(touch.pointerId);
      if (touchRef.current === touch) touchRef.current = null;
      if (touch.active) {
        touch.active = false;
        setDragging(null);
        setOver(null);
      }
    };

    touch.timer = setTimeout(() => {
      touch.active = true;
      touch.reduced = reducedMotion();
      const rect = card.getBoundingClientRect();
      touch.offsetX = touch.startX - rect.left;
      touch.offsetY = touch.startY - rect.top;
      const ghost = card.cloneNode(true) as HTMLElement;
      ghost.className = [ghost.className, styles.ghost].filter(Boolean).join(" ");
      ghost.removeAttribute("data-item");
      ghost.removeAttribute("tabindex");
      ghost.setAttribute("aria-hidden", "true");
      ghost.setAttribute("inert", "");
      for (const node of Array.from(ghost.querySelectorAll("[id]"))) node.removeAttribute("id");
      // Physical on purpose: the transform carries viewport coordinates, which are the same in either direction.
      ghost.style.left = "0";
      ghost.style.top = "0";
      ghost.style.inlineSize = `${rect.width}px`;
      ghost.style.blockSize = `${rect.height}px`;
      document.body.append(ghost);
      touch.ghost = ghost;
      place();
      card.setPointerCapture?.(touch.pointerId);
      navigator.vibrate?.(10);
      setDragging({ item, allowed, touch: true });
      touch.frame = requestAnimationFrame(frame);
    }, longPressDelay);
  };

  const requestMove = (item: BoardItem, from: string, to: string, focus: boolean) => {
    // eslint-disable-next-line react-hooks/purity -- runs from event handlers, never during render
    pendingRef.current = { id: item.id, from, focus, startedAt: Date.now() };
    onMove?.(item, to);
  };

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  useEffect(() => {
    announcementRef.current = announcement;
    requestMoveRef.current = requestMove;
    columnsRef.current = columns;
  });

  // WebKit (iOS Safari) decides at touchstart whether a touchmove can be cancelled, from the non-passive listeners that
  // already exist on the page at that moment; one added later, from pointerdown, is too late: preventDefault does
  // nothing, the board pans and the browser cancels the pointer. A no-op non-passive listener on the board, in place
  // before any touch, makes the region cancellable; the listener that holds the page still is added at press time.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const noop = () => {};
    root.addEventListener("touchmove", noop, { passive: false });
    return () => root.removeEventListener("touchmove", noop);
  }, []);

  // A touch drag lives in document and board listeners, a ghost and a frame loop: all of it goes with the board.
  useEffect(() => () => touchRef.current?.stop(), []);

  // The pressed or dragged card left the board: nothing is left to drag.
  useEffect(() => {
    const touch = touchRef.current;
    if (touch && !columns.some((column) => column.items.some((item) => item.id === touch.item.id)))
      touch.stop();
  }, [columns]);

  // A requested move is waited for until the item shows up in another column (the app may save first, and re-render
  // meanwhile), it disappears, a newer request replaces it, or the budget runs out. It then announces the move and, for
  // a menu move, puts focus back on the card, which has remounted: its move button, else its link, else the card itself.
  // Focus is never taken from a place the person has moved on to outside the board.
  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    if (Date.now() - pending.startedAt > MOVE_BUDGET_MS) {
      pendingRef.current = null;
      return;
    }
    const column = columns.find((candidate) => candidate.items.some((item) => item.id === pending.id));
    if (!column) {
      pendingRef.current = null;
      return;
    }
    if (column.key === pending.from) return;
    pendingRef.current = null;
    const item = column.items.find((candidate) => candidate.id === pending.id)!;
    const root = rootRef.current;
    const active = document.activeElement;
    if (pending.focus && root && (!active || active === document.body || root.contains(active))) {
      const card = Array.from(root.querySelectorAll<HTMLElement>("[data-item]")).find(
        (node) => node.dataset.item === pending.id,
      );
      const target =
        card?.querySelector<HTMLElement>('button[aria-haspopup="menu"]') ??
        card?.querySelector<HTMLElement>(":is(h3, h4, h5, h6) > a") ??
        card;
      target?.focus();
    }
    setStatus(announcementRef.current?.(item, column) ?? "");
  }, [columns]);

  // A card dragged out of the board (removed while the drag runs) leaves no drag to finish.
  useEffect(() => {
    if (dragging && !columns.some((column) => column.items.some((item) => item.id === dragging.item.id))) {
      setDragging(null); // eslint-disable-line react-hooks/set-state-in-effect -- the dragged item is gone
      setOver(null);
    }
  }, [columns, dragging]);

  // The board is a tab stop only while it scrolls sideways, so a keyboard user can scroll it with the arrow keys.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const measure = () => setScrollable(root.scrollWidth > root.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const child of Array.from(root.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [columns]);

  return (
    <div
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable only while it scrolls sideways
      tabIndex={scrollable ? 0 : undefined}
      {...rest}
      ref={setRoot}
      role="region"
      aria-label={label}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-lufia-part="board"
      data-dragging={dragging ? "" : undefined}
    >
      {columns.map((column, index) => {
        const headingId = `${baseId}-column-${index}`;
        const drop =
          dragging && dropAllowed(column.key) ? (over === column.key ? "active" : "allowed") : undefined;
        return (
          <section
            key={column.key}
            role="group"
            className={styles.column}
            aria-labelledby={headingId}
            data-lufia-part="board-column"
            data-column={column.key}
            data-drop={drop}
            onDragOver={(event: DragEvent<HTMLElement>) => {
              if (!dropAllowed(column.key)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setOver(column.key);
            }}
            onDragLeave={(event: DragEvent<HTMLElement>) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
              setOver((current) => (current === column.key ? null : current));
            }}
            onDrop={(event: DragEvent<HTMLElement>) => {
              if (!dragging || !dropAllowed(column.key)) return;
              event.preventDefault();
              const { item } = dragging;
              endDrag();
              requestMove(item, findColumnOf(columns, item.id) ?? column.key, column.key, false);
            }}
          >
            <Heading id={headingId} className={styles.title}>
              <span className={styles.titleText}>{column.title}</span>{" "}
              <Badge>{column.count ?? column.items.length}</Badge>
            </Heading>
            {column.items.length === 0 ? (
              <p className={styles.empty}>{column.emptyLabel}</p>
            ) : (
              // eslint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops list semantics when list-style is none
              <ul role="list" className={styles.list}>
                {column.items.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <BoardCard
                      item={item}
                      fromColumn={column.key}
                      headingLevel={cardHeading}
                      targets={targetsOf(item, column.key)}
                      moveToLabel={moveToLabel}
                      moveMenuLabel={moveMenuLabel}
                      onMove={onMove ? requestMove : undefined}
                      touchPressing={() => touchRef.current !== null}
                      onTouchPress={(event, allowed) => startTouchPress(event, item, column.key, allowed)}
                      dragged={dragging?.touch === true && dragging.item.id === item.id}
                      onDragStart={(allowed) => setDragging({ item, allowed })}
                      onDragEnd={endDrag}
                    />
                  </li>
                ))}
              </ul>
            )}
            {column.footer ? <div className={styles.footer}>{column.footer}</div> : null}
          </section>
        );
      })}
      <VisuallyHidden role="status">{status}</VisuallyHidden>
    </div>
  );
}

function findColumnOf(columns: readonly BoardColumn[], id: string) {
  return columns.find((column) => column.items.some((item) => item.id === id))?.key;
}

type BoardCardProps = {
  item: BoardItem;
  fromColumn: string;
  headingLevel: 3 | 4 | 5 | 6;
  targets: readonly BoardMoveTarget[];
  moveToLabel?: string;
  moveMenuLabel?: (item: BoardItem) => string;
  onMove?: (item: BoardItem, from: string, to: string, focus: boolean) => void;
  onDragStart: (allowed: ReadonlySet<string>) => void;
  onDragEnd: () => void;
  /** A finger or pen went down on the card. */
  onTouchPress: (event: ReactPointerEvent<HTMLElement>, allowed: ReadonlySet<string>) => void;
  /** A touch press is pending or running: the browser's own drag of the card must not start. */
  touchPressing: () => boolean;
  /** The card is being dragged by touch. */
  dragged: boolean;
};

function BoardCard({
  item,
  fromColumn,
  headingLevel,
  targets,
  moveToLabel,
  moveMenuLabel,
  onMove,
  onDragStart,
  onDragEnd,
  onTouchPress,
  touchPressing,
  dragged,
}: BoardCardProps) {
  const { labels } = useLufia();
  const movable = onMove !== undefined && targets.length > 0;
  const hasMeta = item.meta !== undefined && item.meta !== null && item.meta !== false;
  const hasBadges = item.badges !== undefined && item.badges !== null && item.badges !== false;
  return (
    <Card
      padding="sm"
      className={styles.card}
      title={item.title ?? item.label}
      headingLevel={headingLevel}
      href={item.href}
      data-item={item.id}
      tabIndex={-1}
      data-movable={movable || undefined}
      data-dragging={dragged ? "" : undefined}
      draggable={movable || undefined}
      onPointerDown={
        movable ? (event) => onTouchPress(event, new Set(targets.map((target) => target.key))) : undefined
      }
      onDragStart={
        movable
          ? (event) => {
              if (touchPressing()) {
                // Some touch browsers start a native drag on a long press; the pointer drag owns it.
                event.preventDefault();
                return;
              }
              const { dataTransfer } = event;
              // A stretched link is itself draggable: replace its URL payload so the drag carries the card.
              dataTransfer.clearData();
              dataTransfer.setData("text/plain", item.id);
              dataTransfer.effectAllowed = "move";
              dataTransfer.setDragImage(event.currentTarget, 16, 16);
              onDragStart(new Set(targets.map((target) => target.key)));
            }
          : undefined
      }
      onDragEnd={movable ? onDragEnd : undefined}
      headerAction={
        movable ? (
          <MoreActions
            label={moveMenuLabel ? moveMenuLabel(item) : `${labels.moveItem} ${item.label}`}
            size="sm"
            presentation="auto"
            items={targets.map((target) => ({
              key: target.key,
              label: moveToLabel ? `${moveToLabel} ${target.label}` : target.label,
              onSelect: () => onMove(item, fromColumn, target.key, true),
            }))}
          />
        ) : undefined
      }
    >
      {hasMeta || hasBadges ? (
        <>
          {hasMeta ? <div className={styles.meta}>{item.meta}</div> : null}
          {hasBadges ? <div className={styles.badges}>{item.badges}</div> : null}
        </>
      ) : undefined}
    </Card>
  );
}
