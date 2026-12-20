import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, useState } from "react";
import { renderToString } from "react-dom/server";
import { axe } from "../../test/axe";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { Tabs, type TabsItem } from "./Tabs";

const items: TabsItem[] = [
  { key: "a", label: "Overview", panel: <p>Overview panel</p> },
  { key: "b", label: "Work", panel: <p>Work panel</p> },
  { key: "c", label: "People", panel: <p>People panel</p>, disabled: true },
  { key: "d", label: "Reports", panel: <p>Reports panel</p> },
];

describe("Tabs", () => {
  it("renders a named tablist, tabs wired to their panels, and only the chosen panel", () => {
    render(<Tabs label="Sections" items={items} />);
    expect(screen.getByRole("tablist", { name: "Sections" })).toHaveAttribute(
      "aria-orientation",
      "horizontal",
    );
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);
    expect(tabs[0]!).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]!).toHaveAttribute("aria-selected", "false");
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveTextContent("Overview panel");
    expect(panel).toHaveAttribute("aria-labelledby", tabs[0]!.id);
    expect(tabs[0]!).toHaveAttribute("aria-controls", panel.id);
    expect(tabs[1]!).not.toHaveAttribute("aria-controls");
    expect(screen.queryByText("Work panel")).not.toBeInTheDocument();
  });

  it("names the list with aria-labelledby", () => {
    render(
      <>
        <h2 id="heading">Sections</h2>
        <Tabs labelledBy="heading" items={items} />
      </>,
    );
    expect(screen.getByRole("tablist", { name: "Sections" })).toBeInTheDocument();
  });

  it("keeps exactly one tab in the tab order, the chosen one", () => {
    render(<Tabs label="Sections" items={items} defaultValue="b" />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1, -1]);
  });

  it("chooses on click and reports it, uncontrolled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs label="Sections" items={items} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("tab", { name: "Work" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Work panel");
  });

  it("is controlled by value: it reports the change but waits for the parent", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs label="Sections" items={items} value="a" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("tab", { name: "Work" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  });

  it("moves focus and choice with the arrow keys, wrapping and skipping disabled tabs", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={items} />);
    await user.tab();
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Work" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Work panel");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Reports" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Reports" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Reports" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Reports panel");
  });

  it("leaves the other axis' arrows alone", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={items} />);
    await user.tab();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
  });

  it("reverses Left and Right in right-to-left layouts", async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <Tabs label="Sections" items={items} />
      </div>,
    );
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Work" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
  });

  it("uses Up and Down when vertical", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={items} orientation="vertical" />);
    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Work" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveFocus();
  });

  it("with manual activation, arrows only move focus and Enter or Space chooses", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs label="Sections" items={items} activation="manual" onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Work" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Overview panel");
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Work panel");
    await user.keyboard("{ArrowRight}{ }");
    expect(onValueChange).toHaveBeenLastCalledWith("d");
  });

  it("returns the tab stop to the chosen tab after focus leaves a manual list", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Tabs label="Sections" items={items} activation="manual" />
        <button type="button">After</button>
      </>,
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    await user.tab();
    // The panel is a tab stop after the list; the one after it is the next control.
    expect(screen.getByRole("tabpanel")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    expect(screen.getAllByRole("tab").map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1]);
  });

  it("does not choose a disabled tab", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs label="Sections" items={items} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("tab", { name: "People" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("keeps hidden panels mounted with keepMounted", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={items} keepMounted />);
    const work = screen.getByText("Work panel").closest('[role="tabpanel"]')!;
    expect(work).toHaveAttribute("hidden");
    expect(screen.getByRole("tab", { name: "Work" })).toHaveAttribute("aria-controls", work.id);
    await user.click(screen.getByRole("tab", { name: "Work" }));
    expect(work).not.toHaveAttribute("hidden");
  });

  it("forwards ref, className and rest props to the root", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<Tabs label="Sections" items={items} ref={ref} className="extra" data-testid="root" />);
    expect(ref.current).toBe(screen.getByTestId("root"));
    expect(ref.current).toHaveClass("extra");
  });

  it("works controlled from state", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState("a");
      return <Tabs label="Sections" items={items} value={value} onValueChange={setValue} />;
    }
    render(<Controlled />);
    await user.click(screen.getByRole("tab", { name: "Reports" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Reports panel");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Tabs label="Sections" items={items} keepMounted />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no axe violations when vertical and manual", async () => {
    const { container } = render(
      <Tabs label="Sections" items={items} orientation="vertical" activation="manual" />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Tabs as links", () => {
  const links: TabsItem[] = items.map((item) => ({ ...item, href: `/${item.key}` }));

  it("renders a labelled nav of links with aria-current on the current one and no tablist", () => {
    render(<Tabs label="Sections" items={links} value="b" />);
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByRole("tabpanel")).not.toBeInTheDocument();
    const current = screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]!).toHaveTextContent("Work");
    expect(current[0]!).toHaveAttribute("aria-current", "page");
  });

  it("renders through the configured link component", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <Tabs label="Sections" items={links} value="a" />
      </LufiaProvider>,
    );
    expect(screen.getAllByRole("link")[0]!).toHaveAttribute("data-custom");
    expect(screen.getAllByRole("link")[1]!).toHaveAttribute("href", "/b");
  });

  it("keeps every link a normal tab stop, with no arrow-key roving", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={links} value="a" />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Work" })).toHaveFocus();
  });

  it("makes a disabled link inert", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Sections" items={links} value="a" />);
    const people = screen.getByRole("link", { name: "People" });
    expect(people).toHaveAttribute("aria-disabled", "true");
    expect(people).toHaveAttribute("tabindex", "-1");
    const clicked = vi.fn((event: Event) => event.defaultPrevented);
    document.addEventListener("click", clicked);
    await user.click(people);
    document.removeEventListener("click", clicked);
    expect(clicked).toHaveReturnedWith(true);
  });

  it("server-renders real anchors with their hrefs, so it works without JavaScript", () => {
    const html = renderToString(<Tabs label="Sections" items={links} value="b" />);
    const host = document.createElement("div");
    host.innerHTML = html;
    const anchors = Array.from(host.querySelectorAll("nav a"));
    expect(anchors.map((a) => a.getAttribute("href"))).toEqual(links.map((l) => l.href));
    expect(anchors[1]).toHaveAttribute("aria-current", "page");
    expect(host.querySelector("[role=tablist], button")).toBeNull();
  });

  it("snaps the strip in links mode only, with padding that clears the fade on every strip", () => {
    const css = readFileSync(resolve(__dirname, "Tabs.module.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/\.root\[data-mode="links"\] > \.list \{[^}]*scroll-snap-type: x proximity/);
    expect(css).toMatch(/\.list \{[^}]*scroll-padding-inline: var\(--lufia-tabs-fade-size, 2rem\)/);
    expect(css).toMatch(/\.root\[data-mode="links"\] > \.list > \.tab \{[^}]*scroll-snap-align: start/);
    expect(css.replace(/\.root\[data-mode="links"\][^{]*\{[^}]*\}/g, "")).not.toContain("scroll-snap-type");
  });

  it("becomes a tablist when one item has no href", () => {
    render(<Tabs label="Sections" items={[links[0]!, { key: "x", label: "No link" }]} />);
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  describe("press feedback", () => {
    const stopNavigation = (event: Event) => event.preventDefault();
    beforeEach(() => document.addEventListener("click", stopNavigation));
    afterEach(() => {
      document.removeEventListener("click", stopNavigation);
      vi.unstubAllGlobals();
    });

    it("marks a link pending on click, before the route changes, and never prevents navigation", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      const work = screen.getByRole("link", { name: "Work" });
      const seen = vi.fn((event: Event) => event.defaultPrevented);
      screen.getByRole("navigation").addEventListener("click", seen, { once: true });
      fireEvent.click(work);
      expect(work).toHaveAttribute("data-pending");
      expect(seen).toHaveReturnedWith(false);
      expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    });

    it("marks a mouse press on pointerdown, so the answer comes before the click", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      const work = screen.getByRole("link", { name: "Work" });
      fireEvent.pointerDown(work, { button: 0, pointerType: "mouse" });
      expect(work).toHaveAttribute("data-pending");
    });

    it("lets a touch that may become a scroll wait for its click", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      const work = screen.getByRole("link", { name: "Work" });
      fireEvent.pointerDown(work, { button: 0, pointerType: "touch" });
      expect(work).not.toHaveAttribute("data-pending");
      fireEvent.click(work);
      expect(work).toHaveAttribute("data-pending");
    });

    it("keeps one pending link at a time", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      fireEvent.click(screen.getByRole("link", { name: "Work" }));
      fireEvent.click(screen.getByRole("link", { name: "Reports" }));
      expect(document.querySelectorAll("[data-pending]")).toHaveLength(1);
      expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute("data-pending");
    });

    it("drops a press left over from before the strip was hidden (Back to a cached route)", () => {
      const { rerender } = render(
        <Activity mode="visible">
          <Tabs label="Sections" items={links} value="a" />
        </Activity>,
      );
      const work = screen.getByRole("link", { name: "Work" });
      fireEvent.click(work);
      expect(work).toHaveAttribute("data-pending");
      rerender(
        <Activity mode="hidden">
          <Tabs label="Sections" items={links} value="a" />
        </Activity>,
      );
      rerender(
        <Activity mode="visible">
          <Tabs label="Sections" items={links} value="a" />
        </Activity>,
      );
      expect(screen.getByRole("link", { name: "Work" })).not.toHaveAttribute("data-pending");
    });

    it("ignores modified clicks, other buttons, the current link and disabled links", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      const work = screen.getByRole("link", { name: "Work" });
      for (const init of [
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
        { altKey: true },
        { button: 1 },
      ]) {
        fireEvent.click(work, init);
        fireEvent.pointerDown(work, { pointerType: "mouse", ...init });
        expect(work).not.toHaveAttribute("data-pending");
      }
      fireEvent.click(screen.getByRole("link", { name: "Overview" }));
      fireEvent.click(screen.getByRole("link", { name: "People" }));
      expect(document.querySelector("[data-pending]")).toBeNull();
    });

    it("clears pending when aria-current changes", () => {
      const { rerender } = render(<Tabs label="Sections" items={links} value="a" />);
      fireEvent.click(screen.getByRole("link", { name: "Work" }));
      rerender(<Tabs label="Sections" items={links} value="b" />);
      expect(document.querySelector("[data-pending]")).toBeNull();
      expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("aria-current", "page");
    });

    it("clears pending on pageshow and on popstate", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      for (const type of ["pageshow", "popstate"]) {
        fireEvent.click(screen.getByRole("link", { name: "Work" }));
        expect(document.querySelector("[data-pending]")).not.toBeNull();
        fireEvent(window, new Event(type));
        expect(document.querySelector("[data-pending]")).toBeNull();
      }
    });

    it("gives the press back when the pointer is released away from the link", () => {
      render(<Tabs label="Sections" items={links} value="a" />);
      fireEvent.pointerDown(screen.getByRole("link", { name: "Work" }), { pointerType: "mouse" });
      fireEvent.pointerUp(document.body);
      expect(document.querySelector("[data-pending]")).toBeNull();
    });

    it("moves the single indicator to the pressed link, animated, and settles it when the route arrives", () => {
      const { rerender } = render(<Tabs label="Sections" items={links} value="a" />);
      const nav = screen.getByRole("navigation");
      expect(nav.querySelectorAll("[aria-hidden]")).toHaveLength(1);
      expect(nav).toHaveAttribute("data-indicator", "ready");
      fireEvent.click(screen.getByRole("link", { name: "Work" }));
      expect(nav).toHaveAttribute("data-indicator", "animate");
      rerender(<Tabs label="Sections" items={links} value="b" />);
      expect(nav).toHaveAttribute("data-indicator", "animate");
      expect(nav.querySelectorAll("[aria-hidden]")).toHaveLength(1);
    });

    it("jumps the indicator under reduced motion", () => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      render(<Tabs label="Sections" items={links} value="a" />);
      fireEvent.click(screen.getByRole("link", { name: "Work" }));
      expect(screen.getByRole("navigation")).toHaveAttribute("data-indicator", "ready");
    });

    it("works the same in a vertical strip", () => {
      render(<Tabs label="Sections" items={links} value="a" orientation="vertical" />);
      fireEvent.click(screen.getByRole("link", { name: "Work" }));
      expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("data-pending");
      expect(screen.getByRole("navigation")).toHaveAttribute("data-indicator", "animate");
    });

    it("does not touch tabs mode", () => {
      render(<Tabs label="Sections" items={items} />);
      fireEvent.click(screen.getByRole("tab", { name: "Work" }));
      expect(document.querySelector("[data-pending], [data-indicator]")).toBeNull();
    });

    it("renders no pending state or placed indicator on the server", () => {
      const html = renderToString(<Tabs label="Sections" items={links} value="a" />);
      expect(html).not.toContain("data-pending");
      expect(html).not.toContain("data-indicator");
    });

    it("animates the indicator with transform only, from motion tokens, and switches it off for reduced motion", () => {
      const css = readFileSync(resolve(__dirname, "Tabs.module.css"), "utf8").replace(/\s+/g, " ");
      expect(css).toMatch(
        /\.list\[data-indicator="animate"\] > \.indicator \{ transition: transform var\(--lufia-motion-duration-fast\) var\(--lufia-motion-easing-in-out\); \}/,
      );
      expect(css).toMatch(
        /prefers-reduced-motion: reduce\) \{[^@]*\.list\[data-indicator="animate"\] > \.indicator \{ transition: none/,
      );
      expect(css).toMatch(/\.tab\[data-selected\], \.tab\[data-pending\] \{ color/);
    });
  });

  it("has no axe violations", async () => {
    const { container } = render(<Tabs label="Sections" items={links} value="a" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  describe("panel switch motion", () => {
    it("marks no panel on the first render", () => {
      render(<Tabs label="Sections" items={items} keepMounted />);
      for (const panel of screen.getAllByRole("tabpanel", { hidden: true })) {
        expect(panel).not.toHaveAttribute("data-switched");
      }
    });

    it("marks the panel that appears after a click", async () => {
      const user = userEvent.setup();
      render(<Tabs label="Sections" items={items} />);
      await user.click(screen.getByRole("tab", { name: "Work" }));
      expect(screen.getByRole("tabpanel")).toHaveTextContent("Work panel");
      expect(screen.getByRole("tabpanel")).toHaveAttribute("data-switched", "");
    });

    it("marks the panel that appears after an arrow key", async () => {
      const user = userEvent.setup();
      render(<Tabs label="Sections" items={items} />);
      await user.tab();
      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tabpanel")).toHaveTextContent("Work panel");
      expect(screen.getByRole("tabpanel")).toHaveAttribute("data-switched", "");
    });

    it("marks kept-mounted panels once the chosen tab changes", async () => {
      const user = userEvent.setup();
      render(<Tabs label="Sections" items={items} keepMounted />);
      await user.click(screen.getByRole("tab", { name: "Work" }));
      const shown = screen.getByRole("tabpanel");
      expect(shown).toHaveTextContent("Work panel");
      expect(shown).toHaveAttribute("data-switched", "");
      expect(shown).not.toHaveAttribute("hidden");
    });

    it("fades the shown panel in with opacity only, from only, filled backwards", () => {
      const css = readFileSync(resolve(__dirname, "Tabs.module.css"), "utf8");
      const rule = /\.panel\[data-switched\]:not\(\[hidden\]\)\s*\{([^}]*)\}/s.exec(css)?.[1] ?? "";
      expect(rule).toMatch(
        /animation:\s*tabs-panel-in var\(--lufia-motion-duration-fast\) var\(--lufia-motion-easing-out\) backwards/,
      );
      const frames = /@keyframes tabs-panel-in\s*\{([\s\S]*?\n\})/.exec(css)?.[1] ?? "";
      expect(frames).toMatch(/from\s*\{\s*opacity:\s*0;\s*\}/);
      expect(frames).not.toMatch(/transform/);
    });
  });

  describe("overflow", () => {
    const many: TabsItem[] = Array.from({ length: 9 }, (_, index) => ({
      key: `t${index}`,
      label: `Tab ${index}`,
      panel: <p>Panel {index}</p>,
    }));
    const linkItems: TabsItem[] = many.map((item) => ({ ...item, panel: undefined, href: `#${item.key}` }));

    // jsdom has no layout: give the strip a 300px window onto 9 tabs of 100px, laid out from the scroll position.
    function layout(reduced = false) {
      const scrollBy = vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
        this.scrollLeft = Math.min(600, Math.max(0, this.scrollLeft + (options.left ?? 0)));
      });
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduced && query.includes("reduce"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      // jsdom does not implement Element.scrollBy.
      Object.defineProperty(HTMLElement.prototype, "scrollBy", {
        configurable: true,
        writable: true,
        value: scrollBy,
      });
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("role") === "tablist" || this.tagName === "NAV" ? 300 : 0;
      });
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("role") === "tablist" || this.tagName === "NAV" ? 900 : 0;
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        const scroller = this.getAttribute("role") === "tablist" || this.tagName === "NAV";
        if (scroller) return { left: 0, right: 300, top: 0, bottom: 40, width: 300, height: 40 } as DOMRect;
        const index = Number(/(\d+)$/.exec(this.dataset.tabKey ?? this.getAttribute("href") ?? "")?.[1] ?? 0);
        const list = this.closest<HTMLElement>('[role="tablist"], nav')!;
        const left = index * 100 - list.scrollLeft;
        return { left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40 } as DOMRect;
      });
      return scrollBy;
    }

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      Reflect.deleteProperty(HTMLElement.prototype, "scrollBy");
    });

    it("brings a late chosen tab into view on mount, instantly, on a tab boundary, and fades both edges", () => {
      const scrollBy = layout();
      render(<Tabs label="Sections" items={many} defaultValue="t5" />);
      // Tab 5 spans 500-600 and centres at 400; the nearest boundary puts tab 4 at the 32px fade edge: 400 - 32.
      expect(scrollBy).toHaveBeenCalledWith({ left: 368, behavior: "auto" });
      expect(screen.getByRole("tablist")).toHaveAttribute("data-more", "both");
    });

    it("does the same for the current link in links mode", () => {
      const scrollBy = layout();
      render(<Tabs label="Pages" items={linkItems} value="t5" />);
      expect(scrollBy).toHaveBeenCalledWith({ left: 368, behavior: "auto" });
      expect(screen.getByRole("navigation")).toHaveAttribute("data-more", "both");
    });

    it("stays at the start when the chosen tab fits there, so the first tab is not cut", () => {
      const scrollBy = layout();
      render(<Tabs label="Pages" items={linkItems} value="t1" />);
      // Tab 1 spans 100-200, clear of the end fade (268) without scrolling.
      expect(scrollBy).not.toHaveBeenCalled();
      expect(screen.getByRole("navigation").scrollLeft).toBe(0);
    });

    it("scrolls toward the start edge in right-to-left", () => {
      const scrollBy = layout();
      vi.spyOn(window, "getComputedStyle").mockImplementation(
        () => ({ direction: "rtl", getPropertyValue: () => "" }) as unknown as CSSStyleDeclaration,
      );
      // Mirror the layout: tab n spans (300 - (n + 1) * 100 - scrollLeft) to (300 - n * 100 - scrollLeft), scrollLeft <= 0.
      vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
        const scroller = this.tagName === "NAV";
        if (scroller) return { left: 0, right: 300, top: 0, bottom: 40, width: 300, height: 40 } as DOMRect;
        const index = Number(/(\d+)$/.exec(this.getAttribute("href") ?? "")?.[1] ?? 0);
        const list = this.closest<HTMLElement>("nav")!;
        const right = 300 - index * 100 - list.scrollLeft;
        return { left: right - 100, right, top: 0, bottom: 40, width: 100, height: 40 } as DOMRect;
      });
      render(<Tabs label="Pages" items={linkItems} value="t5" />);
      expect(scrollBy).toHaveBeenCalledWith({ left: -368, behavior: "auto" });
    });

    it("fades only the end when the first tab is chosen", () => {
      layout();
      render(<Tabs label="Sections" items={many} />);
      expect(screen.getByRole("tablist").scrollLeft).toBe(0);
      expect(screen.getByRole("tablist")).toHaveAttribute("data-more", "end");
    });

    it("has no fade when everything fits", () => {
      render(<Tabs label="Sections" items={items} />);
      expect(screen.getByRole("tablist")).not.toHaveAttribute("data-more");
    });

    it("scrolls smoothly when the chosen tab changes, and instantly under reduced motion", async () => {
      const user = userEvent.setup();
      const scrollBy = layout();
      const { unmount } = render(<Tabs label="Sections" items={many} />);
      await user.click(screen.getByRole("tab", { name: "Tab 2" }));
      expect(scrollBy).toHaveBeenLastCalledWith({ left: 68, behavior: "smooth" });
      unmount();
      vi.restoreAllMocks();
      const instant = layout(true);
      render(<Tabs label="Sections" items={many} />);
      await user.click(screen.getByRole("tab", { name: "Tab 2" }));
      expect(instant).toHaveBeenLastCalledWith({ left: 68, behavior: "auto" });
    });

    it("keeps a tab reached by the arrow keys in view", async () => {
      const user = userEvent.setup();
      const scrollBy = layout();
      render(<Tabs label="Sections" items={many} activation="manual" />);
      screen.getByRole("tab", { name: "Tab 0" }).focus();
      scrollBy.mockClear();
      await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
      // Tab 3 spans 300-400 in a 300px strip, past the edge.
      expect(scrollBy).toHaveBeenCalled();
      expect(scrollBy.mock.calls.at(-1)![0].left).toBeGreaterThan(0);
    });

    it("updates the cue when the strip is scrolled", () => {
      layout();
      render(<Tabs label="Sections" items={many} />);
      const list = screen.getByRole("tablist");
      list.scrollLeft = 600;
      fireEvent.scroll(list);
      expect(list).toHaveAttribute("data-more", "start");
    });

    it("has no axe violations while scrolling", async () => {
      layout();
      const { container } = render(<Tabs label="Sections" items={many} defaultValue="t5" />);
      expect(await axe(container)).toHaveNoViolations();
    });

    it("themes the fade through a token and mirrors it in right-to-left", () => {
      const css = readFileSync(resolve(__dirname, "Tabs.module.css"), "utf8");
      expect(css).toMatch(/\.list\[data-more="both"\]/);
      expect(css).toMatch(/\.list\[data-more\]:dir\(rtl\)\s*\{\s*--tabs-direction:\s*to left/);
      expect(css).toMatch(/--lufia-tabs-fade-size/);
    });
  });
});
