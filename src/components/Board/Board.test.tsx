import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
});
