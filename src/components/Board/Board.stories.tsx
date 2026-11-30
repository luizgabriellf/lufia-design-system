import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type CSSProperties } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { Badge } from "../Badge";
import { LufiaLink } from "../LufiaProvider";
import { Board, type BoardColumn, type BoardItem, type BoardMoveTarget, type BoardProps } from "./Board";

const columnTitles = { todo: "To do", doing: "In progress", done: "Done" } as const;
type ColumnKey = keyof typeof columnTitles;

const targetsOf = (from: string): BoardMoveTarget[] =>
  (Object.keys(columnTitles) as ColumnKey[])
    .filter((key) => key !== from)
    .map((key) => ({ key, label: columnTitles[key] }));

const task = (id: string, label: string, who: string, extra?: Partial<BoardItem>): BoardItem => ({
  id,
  label,
  meta: <span>{who}</span>,
  ...extra,
});

const initial: Record<ColumnKey, BoardItem[]> = {
  todo: [
    task("t1", "Draft brief", "Ada, due Friday", { badges: <Badge tone="warning">High</Badge> }),
    task("t2", "Collect references", "Grace, due next week"),
  ],
  doing: [task("t3", "Review layout", "Linus, today", { badges: <Badge tone="info">Review</Badge> })],
  done: [task("t4", "Set up workspace", "Ada, last week", { badges: <Badge tone="success">Done</Badge> })],
};

const toColumns = (state: Record<ColumnKey, BoardItem[]>, extra?: Partial<BoardColumn>): BoardColumn[] =>
  (Object.keys(columnTitles) as ColumnKey[]).map((key) => ({
    key,
    title: columnTitles[key],
    items: state[key],
    emptyLabel: "Nothing here yet.",
    ...extra,
  }));

/** Holds the cards in state the way an app would, so the stories can move them for real. */
function Playground(args: BoardProps) {
  const [state, setState] = useState(initial);
  const move = (item: BoardItem, to: string) =>
    setState((current) => {
      const next = { ...current };
      for (const key of Object.keys(next) as ColumnKey[])
        next[key] = next[key].filter((x) => x.id !== item.id);
      next[to as ColumnKey] = [...next[to as ColumnKey], item];
      return next;
    });
  return <Board {...args} columns={toColumns(state)} onMove={move} />;
}

const movable = {
  moveTargets: (_item: BoardItem, from: string) => targetsOf(from),
  moveMenuLabel: (item: BoardItem) => `Move ${item.label}`,
  moveToLabel: "Move to",
} satisfies Partial<BoardProps>;

const meta = {
  title: "Components/Data display/Board",
  component: Board,
  parameters: { layout: "padded" },
  args: { label: "Tasks", columns: toColumns(initial), ...movable, onMove: () => {} },
  argTypes: { headingLevel: { control: "inline-radio", options: [2, 3, 4, 5] } },
} satisfies Meta<typeof Board>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Drag a card onto another column, or use the menu on the card. The stories hold the state; the board does not. */
export const Default: Story = { render: (args) => <Playground {...args} /> };

export const EmptyColumn: Story = {
  args: { columns: toColumns({ todo: initial.todo, doing: [], done: [] }) },
};

export const ManyItems: Story = {
  args: {
    columns: toColumns({
      todo: Array.from({ length: 12 }, (_, i) => task(`m${i}`, `Task number ${i + 1}`, "Ada, this week")),
      doing: initial.doing,
      done: initial.done,
    }),
  },
};

/** `count` is the total, larger than the cards rendered, and `footer` leads to the rest. */
export const CountAndFooter: Story = {
  args: {
    columns: toColumns(initial).map((column) =>
      column.key === "done"
        ? {
            ...column,
            count: 48,
            footer: <LufiaLink href="#all-done">Show all 48</LufiaLink>,
          }
        : column,
    ),
  },
};

/** Cards with `href` are one link each, and the move menu stays a separate control. */
export const LinkedCards: Story = {
  args: {
    columns: toColumns({
      todo: initial.todo.map((item) => ({ ...item, href: `#${item.id}` })),
      doing: initial.doing.map((item) => ({ ...item, href: `#${item.id}` })),
      done: initial.done,
    }),
  },
};

/** Without `onMove` the cards cannot move: no drag, no menu. */
export const ReadOnly: Story = {
  args: { columns: toColumns(initial), onMove: undefined, moveMenuLabel: undefined },
};

/** From a column a card may only go to some of the others: here nothing leaves "Done". */
export const RestrictedMoves: Story = {
  args: { moveTargets: (_item, from) => (from === "done" ? [] : targetsOf(from)) },
};

/**
 * On a phone the board is the only thing that scrolls sideways; the next column peeks. Press and hold a card for about half a
 * second, then drag it: near the board's edge the board scrolls to the next column. The move menu works too. Here
 * `--lufia-board-min-block-size` stretches the columns down the screen, so a swipe anywhere below the cards scrolls too.
 */
export const Phone320: Story = {
  render: (args) => (
    <div style={{ "--lufia-board-min-block-size": "70dvh" } as CSSProperties}>
      <Playground {...args} />
    </div>
  ),
  globals: { viewport: { value: "w320", isRotated: false } },
};

export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <Playground {...args} />
    </div>
  ),
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <Board {...args} />
    </ThemeMatrix>
  ),
};
