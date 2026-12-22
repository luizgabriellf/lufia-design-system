import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { axe } from "../../test/axe";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { FilterLinks, type FilterLinksItem } from "./FilterLinks";

const items: FilterLinksItem[] = [
  { key: "all", label: "All", href: "?status=all", count: 24 },
  { key: "open", label: "Open", href: "?status=open", count: 0 },
  { key: "closed", label: "Closed", href: "?status=closed" },
];

describe("FilterLinks", () => {
  it("renders a labelled nav with one real link per item", () => {
    render(<FilterLinks label="Filter by status" items={items} value="all" />);
    const nav = screen.getByRole("navigation", { name: "Filter by status" });
    expect(nav).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "?status=all",
      "?status=open",
      "?status=closed",
    ]);
  });

  it("marks only the current link with aria-current true", () => {
    render(<FilterLinks label="Filter" items={items} value="open" />);
    const current = screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]!).toHaveTextContent("Open");
    expect(current[0]!).toHaveAttribute("aria-current", "true");
  });

  it("marks none when value matches nothing or is left out", () => {
    const { rerender } = render(<FilterLinks label="Filter" items={items} />);
    expect(document.querySelector("[aria-current]")).toBeNull();
    rerender(<FilterLinks label="Filter" items={items} value="missing" />);
    expect(document.querySelector("[aria-current]")).toBeNull();
  });

  it("shows a count, including zero, and nothing when it is undefined", () => {
    render(<FilterLinks label="Filter" items={items} value="all" />);
    expect(screen.getByRole("link", { name: "All 24" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open 0" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Closed" })).toBeInTheDocument();
  });

  it("renders a native item as a plain anchor and leaves the others on the adapter", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <FilterLinks
          label="Filter"
          value="open"
          items={[
            { key: "all", label: "All", href: "/all", count: 3 },
            { key: "open", label: "Open", href: "/open", native: true, count: 2 },
          ]}
        />
      </LufiaProvider>,
    );
    const native = screen.getByRole("link", { name: "Open 2" });
    expect(native).not.toHaveAttribute("data-custom");
    expect(native).toHaveAttribute("href", "/open");
    expect(native).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "All 3" })).toHaveAttribute("data-custom");
  });

  it("renders through the configured link component", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <FilterLinks label="Filter" items={items} value="all" />
      </LufiaProvider>,
    );
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("data-custom");
  });

  it("forwards ref, className and rest props to the nav", () => {
    const ref = createRef<HTMLElement>();
    render(<FilterLinks ref={ref} label="Filter" items={items} className="mine" data-testid="row" />);
    expect(ref.current).toBe(screen.getByTestId("row"));
    expect(ref.current).toHaveClass("mine");
    expect(ref.current?.tagName).toBe("NAV");
  });

  it("wraps by default and marks the grid layout on the nav", () => {
    const { rerender } = render(<FilterLinks label="Filter" items={items} />);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-layout", "wrap");
    rerender(<FilterLinks label="Filter" items={items} layout="grid" />);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-layout", "grid");
  });

  it("accepts an element as the count and keeps it in the link name", () => {
    render(
      <FilterLinks
        label="Filter"
        items={[{ key: "late", label: "Late", href: "?q=late", count: <b>7</b> }]}
      />,
    );
    expect(screen.getByRole("link", { name: "Late 7" })).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(<FilterLinks label="Filter by status" items={items} value="open" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  describe("scroll layout", () => {
    function narrowRow({ scrollWidth, clientWidth }: { scrollWidth: number; clientWidth: number }) {
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(scrollWidth);
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(clientWidth);
    }

    afterEach(() => vi.restoreAllMocks());

    it("marks the nav, keeps the same links in the same order, and adds nothing visible or announced", () => {
      render(<FilterLinks label="Filter" items={items} value="open" layout="scroll" />);
      const nav = screen.getByRole("navigation", { name: "Filter" });
      expect(nav).toHaveAttribute("data-layout", "scroll");
      expect(screen.getAllByRole("link")).toHaveLength(3);
      const extra = Array.from(nav.children).filter((child) => child.tagName !== "UL");
      expect(extra).toHaveLength(1);
      expect(extra[0]!).toHaveAttribute("hidden");
    });

    it("renders no extra element for the other layouts", () => {
      render(<FilterLinks label="Filter" items={items} />);
      expect(screen.getByRole("navigation").children).toHaveLength(1);
    });

    it("marks the edge that has more links, and neither when everything fits", () => {
      narrowRow({ scrollWidth: 600, clientWidth: 300 });
      const { unmount } = render(<FilterLinks label="Filter" items={items} layout="scroll" />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveAttribute("data-overflow-end");
      expect(nav).not.toHaveAttribute("data-overflow-start");
      nav.scrollLeft = 100;
      nav.dispatchEvent(new Event("scroll"));
      expect(nav).toHaveAttribute("data-overflow-start");
      expect(nav).toHaveAttribute("data-overflow-end");
      unmount();
      vi.restoreAllMocks();
      narrowRow({ scrollWidth: 300, clientWidth: 300 });
      render(<FilterLinks label="Filter" items={items} layout="scroll" />);
      expect(screen.getByRole("navigation")).not.toHaveAttribute("data-overflow-end");
    });

    it("scrolls the row, not the page, to centre the current link", () => {
      narrowRow({ scrollWidth: 900, clientWidth: 300 });
      const pageScroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
      const intoView = vi.fn();
      Element.prototype.scrollIntoView = intoView;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        const rect = (left: number, width: number) =>
          ({ left, width, right: left + width, top: 0, bottom: 0, height: 0, x: left, y: 0 }) as DOMRect;
        return this.tagName === "NAV" ? rect(0, 300) : rect(700, 100);
      });
      render(<FilterLinks label="Filter" items={items} value="open" layout="scroll" />);
      // The chip's centre is at 750 and the row's at 150, so the row scrolls by 600.
      expect(screen.getByRole("navigation").scrollLeft).toBe(600);
      expect(pageScroll).not.toHaveBeenCalled();
      expect(intoView).not.toHaveBeenCalled();
    });

    it("has no axe violations", async () => {
      narrowRow({ scrollWidth: 600, clientWidth: 300 });
      const { container } = render(<FilterLinks label="Filter" items={items} value="open" layout="scroll" />);
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
