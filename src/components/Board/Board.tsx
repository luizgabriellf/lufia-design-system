"use client";

import { useId, useState, type DragEvent, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { Badge } from "../Badge";
import { Card } from "../Card";
import { MoreActions } from "../MoreActions";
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
   * Accessible name of an item's move menu button, such as "Move" followed by the item label. Required when `onMove`
   * is given: without it the cards can be dragged but have no menu, which leaves keyboard and touch with no way to move.
   */
  moveMenuLabel?: (item: BoardItem) => string;
};

type Dragging = { item: BoardItem; allowed: ReadonlySet<string> };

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
  headingLevel = 3,
  className,
  ref,
  ...rest
}: BoardProps) {
  const baseId = useId();
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const cardHeading = Math.min(6, headingLevel + 1) as 3 | 4 | 5 | 6;
  const Heading = `h${headingLevel}` as const;

  const targetsOf = (item: BoardItem, from: string) => (onMove ? (moveTargets?.(item, from) ?? []) : []);

  const endDrag = () => {
    setDragging(null);
    setOver(null);
  };

  const dropAllowed = (key: string) => dragging?.allowed.has(key) === true;

  return (
    <div
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the board scrolls sideways, so it must be focusable
      tabIndex={0}
      {...rest}
      ref={ref}
      role="region"
      aria-label={label}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-lufia-part="board"
      data-dragging={dragging ? "" : undefined}
    >
      {columns.map((column) => {
        const headingId = `${baseId}-${column.key}`;
        const drop =
          dragging && dropAllowed(column.key) ? (over === column.key ? "active" : "allowed") : undefined;
        return (
          <section
            key={column.key}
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
              onMove?.(item, column.key);
            }}
          >
            <div className={styles.header}>
              <Heading id={headingId} className={styles.title}>
                {column.title}
              </Heading>
              <Badge>{column.count ?? column.items.length}</Badge>
            </div>
            {column.items.length === 0 ? (
              <p className={styles.empty}>{column.emptyLabel}</p>
            ) : (
              <ul className={styles.list}>
                {column.items.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <BoardCard
                      item={item}
                      headingLevel={cardHeading}
                      targets={targetsOf(item, column.key)}
                      moveToLabel={moveToLabel}
                      moveMenuLabel={moveMenuLabel}
                      onMove={onMove}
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
    </div>
  );
}

type BoardCardProps = {
  item: BoardItem;
  headingLevel: 3 | 4 | 5 | 6;
  targets: readonly BoardMoveTarget[];
  moveToLabel?: string;
  moveMenuLabel?: (item: BoardItem) => string;
  onMove?: (item: BoardItem, toColumn: string) => void;
  onDragStart: (allowed: ReadonlySet<string>) => void;
  onDragEnd: () => void;
};

function BoardCard({
  item,
  headingLevel,
  targets,
  moveToLabel,
  moveMenuLabel,
  onMove,
  onDragStart,
  onDragEnd,
}: BoardCardProps) {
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
        movable && moveMenuLabel ? (
          <MoreActions
            label={moveMenuLabel(item)}
            size="sm"
            presentation="auto"
            items={targets.map((target) => ({
              key: target.key,
              label: moveToLabel ? `${moveToLabel} ${target.label}` : target.label,
              onSelect: () => onMove(item, target.key),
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
