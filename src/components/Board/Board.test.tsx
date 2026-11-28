import { act, createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { useState } from "react";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { Board, type BoardColumn, type BoardItem } from "./Board";

const columns: BoardColumn[] = [
  {
    key: "todo",
    title: "To do",
    emptyLabel: "Nothing here",
    items: [
      { id: "a", label: "Draft brief", meta: "Ada", badges: <span>High</span> },
      { id: "b", label: "Locked task", title: <em>Locked title</em> },
    ],
  },
  { key: "doing", title: "In progress", emptyLabel: "Nothing here", items: [] },
  { key: "done", title: "Done", emptyLabel: "Nothing done", items: [{ id: "c", label: "Set up" }], count: 9 },
];

const moveTargets = (item: BoardItem, from: string) =>
  item.id === "b"
    ? []
    : [
        { key: "todo", label: "To do" },
        { key: "doing", label: "In progress" },
        { key: "done", label: "Done" },
      ].filter((target) => target.key !== from && !(item.id === "c" && target.key === "done"));

function setup(props: Partial<React.ComponentProps<typeof Board>> = {}) {
  const onMove = vi.fn();
  const view = render(
    <Board
      label="Tasks"
      columns={columns}
      moveTargets={moveTargets}
      onMove={onMove}
      moveMenuLabel={(item) => `Move ${item.label}`}
      moveToLabel="Move to"
      {...props}
    />,
  );
  return { onMove, ...view };
}

const column = (name: string) => screen.getByRole("group", { name: new RegExp(`^${name}( \\d+)?$`) });
/** A minimal DataTransfer, which jsdom does not provide. */
const transfer = () => ({
  data: {} as Record<string, string>,
  effectAllowed: "",
  dropEffect: "",
  clearData() {
    this.data = {};
  },
  setData(type: string, value: string) {
    this.data[type] = value;
  },
  setDragImage: vi.fn(),
});

describe("Board", () => {
  it("renders a named board with a section, heading, count and list per column", () => {
    setup();
    const board = screen.getByRole("region", { name: "Tasks" });
    expect(board).toHaveAttribute("data-lufia-part", "board");
    const todo = column("To do");
    expect(within(todo).getByRole("heading", { level: 3, name: "To do 2" })).toBeInTheDocument();
    expect(within(todo).getAllByRole("listitem")).toHaveLength(2);
    expect(within(todo).getByText("2")).toBeInTheDocument();
    expect(within(todo).getByRole("heading", { level: 4, name: "Draft brief" })).toBeInTheDocument();
    expect(within(todo).getByText("Ada")).toBeInTheDocument();
    expect(within(todo).getByText("High")).toBeInTheDocument();
    expect(within(todo).getByText("Locked title")).toBeInTheDocument();
  });

  it("shows the empty label, the count override and the footer", () => {
    render(
      <Board
        label="Tasks"
        columns={[{ ...columns[1]! }, { ...columns[2]!, footer: <a href="#all">Show all</a> }]}
      />,
    );
    expect(within(column("In progress")).getByText("Nothing here")).toBeInTheDocument();
    expect(within(column("In progress")).getByText("0")).toBeInTheDocument();
    expect(within(column("Done")).getByText("9")).toBeInTheDocument();
    expect(within(column("Done")).getByRole("link", { name: "Show all" })).toBeInTheDocument();
  });

  it("forwards className, rest props and the ref to the board", () => {
    const ref = vi.fn();
    setup({ className: "extra", id: "board-1", ref });
    const board = screen.getByRole("region", { name: "Tasks" });
    expect(board).toHaveClass("extra");
    expect(board).toHaveAttribute("id", "board-1");
    expect(ref).toHaveBeenCalledWith(board);
  });

  it("has no accessibility violations", async () => {
    const { container } = setup();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("offers only the allowed targets in the move menu and calls onMove with the column", async () => {
    const user = userEvent.setup();
    const { onMove } = setup();
    await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Move to In progress", "Move to Done"]);
    await user.click(screen.getByRole("menuitem", { name: "Move to Done" }));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith(columns[0]!.items[0], "done");
  });

  it("uses the plain target label when there is no moveToLabel", async () => {
    const user = userEvent.setup();
    setup({ moveToLabel: undefined });
    await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
    expect(screen.getByRole("menuitem", { name: "In progress" })).toBeInTheDocument();
  });

  it("gives no move button and no drag to a card without targets", () => {
    setup();
    expect(screen.queryByRole("button", { name: "Move Locked task" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Locked title" }).closest("[data-item]")).not.toHaveAttribute(
      "draggable",
    );
  });

  it("is read-only without onMove: no buttons, no draggable cards", () => {
    const { container } = render(<Board label="Tasks" columns={columns} moveTargets={moveTargets} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelector("[draggable]")).toBeNull();
  });

  describe("drag and drop", () => {
    const start = (label: string) => {
      const card = screen.getByRole("heading", { name: label }).closest("[data-item]")!;
      const dataTransfer = transfer();
      fireEvent.dragStart(card, { dataTransfer });
      return { card, dataTransfer };
    };

    it("makes a movable card draggable", () => {
      setup();
      const card = screen.getByRole("heading", { name: "Draft brief" }).closest("[data-item]")!;
      expect(card).toHaveAttribute("draggable", "true");
    });

    it("marks the allowed columns while dragging, the hovered one as active, and leaves the source alone", () => {
      setup();
      const { dataTransfer } = start("Draft brief");
      expect(dataTransfer.data["text/plain"]).toBe("a");
      expect(column("To do")).not.toHaveAttribute("data-drop");
      expect(column("In progress")).toHaveAttribute("data-drop", "allowed");
      expect(column("Done")).toHaveAttribute("data-drop", "allowed");
      fireEvent.dragOver(column("Done"), { dataTransfer });
      expect(column("Done")).toHaveAttribute("data-drop", "active");
      expect(column("In progress")).toHaveAttribute("data-drop", "allowed");
    });

    it("calls onMove when dropped on an allowed column and clears the markers", () => {
      const { onMove } = setup();
      const { dataTransfer } = start("Draft brief");
      fireEvent.dragOver(column("In progress"), { dataTransfer });
      fireEvent.drop(column("In progress"), { dataTransfer });
      expect(onMove).toHaveBeenCalledTimes(1);
      expect(onMove).toHaveBeenCalledWith(columns[0]!.items[0], "doing");
      expect(column("Done")).not.toHaveAttribute("data-drop");
    });

    it("refuses a drop on a disallowed column", () => {
      const { onMove } = setup();
      const { dataTransfer } = start("Set up");
      // "Set up" may not go to Done, its own column, and the dragover must not be cancelled.
      expect(column("Done")).not.toHaveAttribute("data-drop");
      expect(fireEvent.dragOver(column("Done"), { dataTransfer })).toBe(true);
      fireEvent.drop(column("Done"), { dataTransfer });
      expect(onMove).not.toHaveBeenCalled();
    });

    it("accepts the dragover of an allowed column by cancelling it", () => {
      setup();
      const { dataTransfer } = start("Set up");
      expect(fireEvent.dragOver(column("To do"), { dataTransfer })).toBe(false);
    });

    it("clears the markers when the drag ends without a drop", () => {
      const { onMove } = setup();
      const { card, dataTransfer } = start("Draft brief");
      fireEvent.dragEnd(card, { dataTransfer });
      expect(column("Done")).not.toHaveAttribute("data-drop");
      expect(onMove).not.toHaveBeenCalled();
    });

    it("ignores a drop that did not start from a card", () => {
      const { onMove } = setup();
      fireEvent.drop(column("Done"), { dataTransfer: transfer() });
      expect(onMove).not.toHaveBeenCalled();
    });
  });

  it("renders a plain card as a heading without a link", () => {
    setup();
    expect(screen.queryByRole("link", { name: "Draft brief" })).not.toBeInTheDocument();
  });

  it("makes a card with href one link through the adapter, with the move button outside it", () => {
    const Adapter: LinkComponent = ({ href, children, ...props }) => (
      <a data-adapter="" href={href} {...props}>
        {children}
      </a>
    );
    const linked: BoardColumn[] = [
      { ...columns[0]!, items: [{ id: "a", label: "Draft brief", href: "/tasks/a" }] },
    ];
    render(
      <LufiaProvider linkComponent={Adapter}>
        <Board
          label="Tasks"
          columns={linked}
          moveTargets={moveTargets}
          onMove={() => {}}
          moveMenuLabel={(item) => `Move ${item.label}`}
        />
      </LufiaProvider>,
    );
    const link = screen.getByRole("link", { name: "Draft brief" });
    expect(link).toHaveAttribute("href", "/tasks/a");
    expect(link).toHaveAttribute("data-adapter");
    const button = screen.getByRole("button", { name: "Move Draft brief" });
    expect(link.contains(button)).toBe(false);
  });

  it("keeps generated ids valid when a column key has spaces", () => {
    render(
      <Board
        label="Tasks"
        columns={[{ key: "in progress", title: "In progress", emptyLabel: "Empty", items: [] }]}
      />,
    );
    const group = screen.getByRole("group", { name: "In progress 0" });
    const id = group.getAttribute("aria-labelledby")!;
    expect(id).not.toMatch(/\s/);
    expect(document.getElementById(id)).toHaveTextContent("In progress");
  });

  it("uses list and group semantics", () => {
    setup();
    expect(within(column("To do")).getByRole("list")).toHaveAttribute("role", "list");
  });

  describe("tab stop", () => {
    let sizes = { scrollWidth: 100, clientWidth: 100 };
    beforeEach(() => {
      sizes = { scrollWidth: 100, clientWidth: 100 };
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        },
      );
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => sizes.scrollWidth);
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => sizes.clientWidth);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("is absent when nothing scrolls", () => {
      setup();
      expect(screen.getByRole("region", { name: "Tasks" })).not.toHaveAttribute("tabindex");
    });

    it("is 0 while the columns overflow sideways", () => {
      sizes = { scrollWidth: 400, clientWidth: 100 };
      setup();
      expect(screen.getByRole("region", { name: "Tasks" })).toHaveAttribute("tabindex", "0");
    });
  });

  it("names the move button from the provider label when there is no moveMenuLabel", async () => {
    const user = userEvent.setup();
    const { onMove } = setup({ moveMenuLabel: undefined });
    await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
    await user.click(screen.getByRole("menuitem", { name: "Move to Done" }));
    expect(onMove).toHaveBeenCalledWith(columns[0]!.items[0], "done");
  });

  it("reads the default move name from LufiaProvider labels", () => {
    render(
      <LufiaProvider labels={{ moveItem: "Mover" }}>
        <Board label="Tasks" columns={columns} moveTargets={moveTargets} onMove={() => {}} />
      </LufiaProvider>,
    );
    expect(screen.getByRole("button", { name: "Mover Draft brief" })).toBeInTheDocument();
  });

  describe("after a move", () => {
    /** An app that really moves the item when `onMove` is called, which remounts the card in the other column. */
    function Stateful({
      refuse = false,
      initial = columns,
      targets = moveTargets,
    }: {
      refuse?: boolean;
      initial?: BoardColumn[];
      targets?: typeof moveTargets;
    }) {
      const [cols, setCols] = useState(initial);
      return (
        <Board
          label="Tasks"
          columns={cols}
          moveTargets={targets}
          moveMenuLabel={(item) => `Move ${item.label}`}
          announcement={(item, to) => `${item.label} moved to ${to.title}`}
          onMove={(item, to) => {
            if (refuse) {
              setCols((current) => [...current]);
              return;
            }
            setCols((current) =>
              current.map((col) => ({
                ...col,
                items:
                  col.key === to
                    ? [...col.items, item]
                    : col.items.filter((candidate) => candidate.id !== item.id),
              })),
            );
          }}
        />
      );
    }

    it("focuses the card's move button in the new column and announces the move", async () => {
      const user = userEvent.setup();
      render(<Stateful />);
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      await waitFor(() => {
        const button = within(column("Done")).getByRole("button", { name: "Move Draft brief" });
        expect(document.activeElement).toBe(button);
      });
      expect(screen.getByRole("status")).toHaveTextContent("Draft brief moved to Done");
    });

    it("announces a drag move without moving focus", () => {
      render(<Stateful />);
      const card = screen.getByRole("heading", { name: "Draft brief" }).closest("[data-item]")!;
      const dataTransfer = transfer();
      fireEvent.dragStart(card, { dataTransfer });
      fireEvent.drop(column("In progress"), { dataTransfer });
      expect(within(column("In progress")).getByRole("heading", { name: "Draft brief" })).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Draft brief moved to In progress");
      expect(document.body).toHaveFocus();
    });

    it("says nothing and keeps focus when the app refuses the move", async () => {
      const user = userEvent.setup();
      render(<Stateful refuse />);
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(within(column("To do")).getByRole("button", { name: "Move Draft brief" })).toHaveFocus();
    });

    it("focuses the card itself when it lands where it has no menu and no link", async () => {
      const user = userEvent.setup();
      render(<Stateful targets={(item, from) => (from === "done" ? [] : moveTargets(item, from))} />);
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      await waitFor(() => {
        const card = within(column("Done"))
          .getByRole("heading", { name: "Draft brief" })
          .closest("[data-item]");
        expect(card).toHaveFocus();
      });
    });

    it("focuses the link of a linked card that lands where it has no menu", async () => {
      const user = userEvent.setup();
      const linked = [
        { ...columns[0]!, items: [{ id: "a", label: "Draft brief", href: "/tasks/a" }] },
        columns[1]!,
        { ...columns[2]!, items: [] },
      ];
      render(
        <Stateful
          initial={linked}
          targets={(item, from) => (from === "done" ? [] : moveTargets(item, from))}
        />,
      );
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      await waitFor(() =>
        expect(within(column("Done")).getByRole("link", { name: "Draft brief" })).toHaveFocus(),
      );
    });

    let api!: { saved: () => void; land: () => void };
    function Async() {
      const [cols, setCols] = useState(columns);
      const [, setSaving] = useState(false);
      api = {
        saved: () => setSaving(false),
        land: () =>
          setCols((current) =>
            current.map((col) => ({
              ...col,
              items:
                col.key === "done"
                  ? [...col.items, columns[0]!.items[0]!]
                  : col.items.filter((candidate) => candidate.id !== "a"),
            })),
          ),
      };
      return (
        <Board
          label="Tasks"
          columns={cols.map((col) => ({ ...col }))}
          moveTargets={moveTargets}
          moveMenuLabel={(item) => `Move ${item.label}`}
          announcement={(item, to) => `${item.label} moved to ${to.title}`}
          onMove={() => setSaving(true)}
        />
      );
    }

    it("waits through re-renders that do not move the item yet, then focuses and announces", async () => {
      const user = userEvent.setup();
      render(<Async />);
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      act(() => api.saved());
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      act(() => api.land());
      await waitFor(() =>
        expect(within(column("Done")).getByRole("button", { name: "Move Draft brief" })).toHaveFocus(),
      );
      expect(screen.getByRole("status")).toHaveTextContent("Draft brief moved to Done");
    });

    it("does not steal focus the person moved elsewhere, but still announces", async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="Elsewhere" />
          <Async />
        </>,
      );
      await user.click(screen.getByRole("button", { name: "Move Draft brief" }));
      await user.click(screen.getByRole("menuitem", { name: "Done" }));
      screen.getByLabelText("Elsewhere").focus();
      act(() => api.land());
      expect(screen.getByRole("status")).toHaveTextContent("Draft brief moved to Done");
      expect(screen.getByLabelText("Elsewhere")).toHaveFocus();
    });
  });

  it("ends a drag whose item disappears from the columns", () => {
    const { rerender } = setup();
    const card = screen.getByRole("heading", { name: "Draft brief" }).closest("[data-item]")!;
    fireEvent.dragStart(card, { dataTransfer: transfer() });
    expect(column("Done")).toHaveAttribute("data-drop", "allowed");
    rerender(<Board label="Tasks" columns={[{ ...columns[0]!, items: [] }, columns[1]!, columns[2]!]} />);
    expect(column("Done")).not.toHaveAttribute("data-drop");
  });
  describe("touch and pen drag", () => {
    const touch = { pointerType: "touch", pointerId: 1 };
    let hit: Element | null = null;
    let touchMoves: { target: EventTarget; listener: unknown; options: unknown }[];
    const boardTouchMoves = () => touchMoves.filter((entry) => entry.target === board());

    beforeEach(() => {
      vi.useFakeTimers();
      hit = null;
      document.elementFromPoint = vi.fn(() => hit);
      touchMoves = [];
      const add = EventTarget.prototype.addEventListener;
      const remove = EventTarget.prototype.removeEventListener;
      vi.spyOn(EventTarget.prototype, "addEventListener").mockImplementation(function (
        this: EventTarget,
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) {
        if (type === "touchmove") touchMoves.push({ target: this, listener, options });
        add.call(this, type, listener, options);
      });
      vi.spyOn(EventTarget.prototype, "removeEventListener").mockImplementation(function (
        this: EventTarget,
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | EventListenerOptions,
      ) {
        if (type === "touchmove") touchMoves = touchMoves.filter((entry) => entry.listener !== listener);
        remove.call(this, type, listener, options);
      });
    });
    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    const cardOf = (name: string) =>
      screen.getByRole("heading", { name }).closest<HTMLElement>("[data-item]")!;
    const press = (card: HTMLElement, extra: Record<string, unknown> = {}) =>
      fireEvent.pointerDown(card, { ...touch, clientX: 10, clientY: 10, ...extra });
    const longPress = (card: HTMLElement) => {
      press(card);
      act(() => {
        vi.advanceTimersByTime(450);
      });
    };
    const board = () => screen.getByRole("region", { name: "Tasks" });

    it("picks a card up after the long press and drops it on an allowed column", () => {
      const { onMove } = setup();
      const card = cardOf("Draft brief");
      longPress(card);
      expect(board()).toHaveAttribute("data-dragging");
      expect(card).toHaveAttribute("data-dragging");
      expect(column("Done")).toHaveAttribute("data-drop", "allowed");
      expect(document.body.querySelectorAll("[data-lufia-part='card'][aria-hidden='true']")).toHaveLength(1);
      hit = column("Done");
      fireEvent.pointerMove(document, { ...touch, clientX: 200, clientY: 20 });
      expect(column("Done")).toHaveAttribute("data-drop", "active");
      fireEvent.pointerUp(document, { ...touch, clientX: 200, clientY: 20 });
      expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }), "done");
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(card).not.toHaveAttribute("data-dragging");
      expect(document.body.querySelector("[aria-hidden='true'][inert]")).toBeNull();
    });

    it("starts no drag when the finger moves before the delay", () => {
      const { onMove } = setup();
      const card = cardOf("Draft brief");
      press(card);
      fireEvent.pointerMove(document, { ...touch, clientX: 10, clientY: 40 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
      hit = column("Done");
      fireEvent.pointerUp(document, { ...touch, clientX: 200, clientY: 20 });
      expect(onMove).not.toHaveBeenCalled();
    });

    it("treats a quick tap as no drag", () => {
      const { onMove } = setup();
      press(cardOf("Draft brief"));
      fireEvent.pointerUp(document, { ...touch, clientX: 10, clientY: 10 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(onMove).not.toHaveBeenCalled();
    });

    it("refuses a drop on a column that does not accept the card", () => {
      const { onMove } = setup();
      longPress(cardOf("Set up"));
      expect(column("Done")).not.toHaveAttribute("data-drop");
      hit = column("Done");
      fireEvent.pointerMove(document, { ...touch, clientX: 200, clientY: 20 });
      expect(column("Done")).not.toHaveAttribute("data-drop");
      fireEvent.pointerUp(document, { ...touch, clientX: 200, clientY: 20 });
      expect(onMove).not.toHaveBeenCalled();
      expect(board()).not.toHaveAttribute("data-dragging");
    });

    it("cleans up on pointercancel", () => {
      const { onMove } = setup();
      longPress(cardOf("Draft brief"));
      fireEvent.pointerCancel(document, touch);
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(column("Done")).not.toHaveAttribute("data-drop");
      expect(document.body.querySelector("[aria-hidden='true'][inert]")).toBeNull();
      expect(onMove).not.toHaveBeenCalled();
    });

    it("cancels on Escape", () => {
      const { onMove } = setup();
      longPress(cardOf("Draft brief"));
      hit = column("Done");
      fireEvent.keyDown(document, { key: "Escape" });
      fireEvent.pointerUp(document, { ...touch, clientX: 200, clientY: 20 });
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(onMove).not.toHaveBeenCalled();
    });

    it("is cancelled by a second pointer", () => {
      setup();
      press(cardOf("Draft brief"));
      fireEvent.pointerDown(document, { ...touch, pointerId: 2 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
    });

    it("leaves the mouse to the native drag", () => {
      const { onMove } = setup();
      press(cardOf("Draft brief"), { pointerType: "mouse" });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(onMove).not.toHaveBeenCalled();
    });

    it("does not start from the move menu button", () => {
      setup();
      fireEvent.pointerDown(screen.getByRole("button", { name: "Move Draft brief" }), {
        ...touch,
        clientX: 1,
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
    });

    it("works with a pen and honours longPressDelay", () => {
      const { onMove } = setup({ longPressDelay: 100 });
      press(cardOf("Draft brief"), { pointerType: "pen" });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(board()).toHaveAttribute("data-dragging");
      hit = column("In progress");
      fireEvent.pointerUp(document, { pointerType: "pen", pointerId: 1, clientX: 5, clientY: 5 });
      expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }), "doing");
    });

    it("has a non-passive touchmove listener on the board before any touch, for WebKit", () => {
      setup();
      const before = boardTouchMoves();
      expect(before).toHaveLength(1);
      expect(before[0]!.options).toEqual({ passive: false });
    });

    it("holds the page still only while a drag is active, and removes its listener after", () => {
      setup();
      const card = cardOf("Draft brief");
      press(card);
      expect(boardTouchMoves()).toHaveLength(2);
      const early = new Event("touchmove", { cancelable: true, bubbles: true });
      card.dispatchEvent(early);
      expect(early.defaultPrevented).toBe(false);
      act(() => {
        vi.advanceTimersByTime(450);
      });
      const late = new Event("touchmove", { cancelable: true, bubbles: true });
      card.dispatchEvent(late);
      expect(late.defaultPrevented).toBe(true);
      fireEvent.pointerUp(document, { ...touch, clientX: 10, clientY: 10 });
      expect(boardTouchMoves()).toHaveLength(1);
    });

    it("sets data-dragging on the board for the whole touch drag, which switches scroll snapping off", () => {
      setup();
      longPress(cardOf("Draft brief"));
      expect(board()).toHaveAttribute("data-dragging");
      fireEvent.pointerCancel(document, touch);
      expect(board()).not.toHaveAttribute("data-dragging");
    });

    it("prevents the native drag of the card while a press is running", () => {
      setup();
      const card = cardOf("Draft brief");
      press(card);
      const during = createEvent.dragStart(card, { dataTransfer: transfer() });
      fireEvent(card, during);
      expect(during.defaultPrevented).toBe(true);
      expect(board()).not.toHaveAttribute("data-dragging");
      fireEvent.pointerUp(document, { ...touch, clientX: 10, clientY: 10 });
      const after = createEvent.dragStart(card, { dataTransfer: transfer() });
      fireEvent(card, after);
      expect(after.defaultPrevented).toBe(false);
      expect(board()).toHaveAttribute("data-dragging");
    });

    it("swallows the click that follows a drop, but not a tap", () => {
      setup();
      const card = cardOf("Draft brief");
      longPress(card);
      fireEvent.pointerUp(document, { ...touch, clientX: 10, clientY: 10 });
      const afterDrop = createEvent.click(card);
      fireEvent(card, afterDrop);
      expect(afterDrop.defaultPrevented).toBe(true);
      act(() => {
        vi.advanceTimersByTime(200);
      });
      press(card);
      fireEvent.pointerUp(document, { ...touch, clientX: 10, clientY: 10 });
      const afterTap = createEvent.click(card);
      fireEvent(card, afterTap);
      expect(afterTap.defaultPrevented).toBe(false);
    });

    it("gives the ghost no ids, hides it from assistive technology and lets pointers through it", () => {
      setup();
      longPress(cardOf("Draft brief"));
      const ghost = document.body.querySelector<HTMLElement>("[aria-hidden='true'][inert]")!;
      expect(ghost.querySelectorAll("[id]")).toHaveLength(0);
      expect(ghost).not.toHaveAttribute("data-item");
      expect(ghost.style.left).toBe("0px");
      expect(ghost.className).toMatch(/ghost/);
    });

    it("ignores a press that bubbles from a portal (the open move menu)", () => {
      setup();
      fireEvent.click(screen.getByRole("button", { name: "Move Draft brief" }));
      const menu = screen.getByRole("menu");
      expect(board().contains(menu)).toBe(false);
      fireEvent.pointerDown(menu, { ...touch, clientX: 1 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(board()).not.toHaveAttribute("data-dragging");
    });

    it("resolves the source column at drop time, not at press time", () => {
      const announce = vi.fn(() => "moved");
      const moved: BoardColumn[] = [
        { ...columns[0]!, items: [columns[0]!.items[1]!] },
        { ...columns[1]!, items: [columns[0]!.items[0]!] },
        columns[2]!,
      ];
      const view = (cols: BoardColumn[]) => (
        <Board
          label="Tasks"
          columns={cols}
          moveTargets={moveTargets}
          onMove={vi.fn()}
          announcement={announce}
        />
      );
      const { rerender } = render(view(columns));
      longPress(cardOf("Draft brief"));
      // A live update moves the card to another column mid-drag; the app then refuses the drop.
      rerender(view(moved));
      hit = column("Done");
      fireEvent.pointerUp(document, { ...touch, clientX: 200, clientY: 20 });
      rerender(view(moved.map((c) => ({ ...c }))));
      expect(announce).not.toHaveBeenCalled();
    });

    it("scrolls the board near its edge and stops when the drag ends", () => {
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
      vi.stubGlobal("cancelAnimationFrame", vi.fn());
      setup();
      const root = board();
      root.getBoundingClientRect = () =>
        ({ left: 0, right: 300, top: 0, bottom: 400, width: 300, height: 400 }) as DOMRect;
      press(cardOf("Draft brief"), { clientX: 290 });
      act(() => {
        vi.advanceTimersByTime(450);
      });
      fireEvent.pointerMove(document, { ...touch, clientX: 295, clientY: 10 });
      act(() => frames.shift()?.(0));
      expect(root.scrollLeft).toBeGreaterThan(0);
      fireEvent.pointerUp(document, { ...touch, clientX: 295, clientY: 10 });
      expect(cancelAnimationFrame).toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it("tears the drag down when the card leaves the board and on unmount", () => {
      const { rerender, unmount } = setup();
      longPress(cardOf("Draft brief"));
      rerender(<Board label="Tasks" columns={[{ ...columns[0]!, items: [] }, columns[1]!, columns[2]!]} />);
      expect(board()).not.toHaveAttribute("data-dragging");
      expect(document.body.querySelector("[aria-hidden='true'][inert]")).toBeNull();
      rerender(<Board label="Tasks" columns={columns} moveTargets={moveTargets} onMove={vi.fn()} />);
      longPress(cardOf("Draft brief"));
      const root = board();
      unmount();
      expect(document.body.querySelector("[aria-hidden='true'][inert]")).toBeNull();
      expect(touchMoves.filter((entry) => entry.target === root)).toHaveLength(0);
    });
  });
});
