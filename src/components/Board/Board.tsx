"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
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
};

type Dragging = { item: BoardItem; allowed: ReadonlySet<string> };
type PendingMove = { id: string; from: string; focus: boolean; startedAt: number };

/** How long a requested move may take to show up in `columns` before the board stops waiting for it. */
const MOVE_BUDGET_MS = 10_000;

/**
 * A board of cards in columns, where a card can move to another column. Wide screens show the columns side by side; narrow
 * ones scroll them sideways inside the board, one column at a time.
 *
 * A card moves by dragging it onto a column (mouse) or through its move menu (keyboard and touch: HTML5 drag and drop does
 * not work on touch screens). The board holds no order of its own: `onMove` reports the intent and the app re-renders.
 */
export function Board({
  label,
  columns,
  moveTargets,
  onMove,
  moveMenuLabel,
  moveToLabel,
  announcement,
  headingLevel = 3,
  className,
  ref,
  ...rest
}: BoardProps) {
  const baseId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pendingRef = useRef<PendingMove | null>(null);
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
  });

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
      draggable={movable || undefined}
      onDragStart={
        movable
          ? (event) => {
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
