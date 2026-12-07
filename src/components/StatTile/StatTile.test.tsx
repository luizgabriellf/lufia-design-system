import { readFileSync } from "node:fs";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { AnimatedNumber } from "../../motion";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { Sparkline } from "../Sparkline";
import { StatTile } from "./StatTile";
import { computeStatDelta } from "./statDelta";

const css = readFileSync("src/components/StatTile/StatTile.module.css", "utf8");

describe("StatTile compact layout", () => {
  it("marks the root and keeps label and figure", () => {
    const { container } = render(<StatTile layout="compact" label="Open items" value="12" hint="3 due" />);
    expect(container.firstElementChild).toHaveAttribute("data-layout", "compact");
    expect(screen.getByText("Open items")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("sizes to its content and drops the dash, sparkline and hint in CSS", () => {
    expect(css).toMatch(/\[data-layout="compact"\]\s*{[^}]*inline-size:\s*auto/);
    expect(css).toMatch(/\[data-layout="compact"\] \.hint\s*{[^}]*display:\s*none/);
  });

  it("wraps the label only between words and keeps the full text in the title", () => {
    const label = css.match(/\[data-layout="compact"\] \.label\s*{[^}]*}/)![0];
    expect(label).toMatch(/overflow-wrap:\s*normal/);
    expect(label).toMatch(/text-overflow:\s*ellipsis/);
    expect(label).not.toMatch(/anywhere|break-all|break-word/);
    render(<StatTile layout="compact" label="Employees" value="12" />);
    expect(screen.getByText("Employees")).toHaveAttribute("title", "Employees");
  });

  it("sets no title outside the compact layout", () => {
    render(<StatTile label="Employees" value="12" />);
    expect(screen.getByText("Employees")).not.toHaveAttribute("title");
  });

  it("has no axe violations as a link", async () => {
    const { container } = render(<StatTile layout="compact" label="Open" value="12" href="#x" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("StatTile", () => {
  it("renders the label, the figure and the hint", () => {
    render(<StatTile label="Open items" value="12" hint="3 due today" />);
    expect(screen.getByText("Open items")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("3 due today")).toBeInTheDocument();
  });

  it("is neither a link nor a button by default", () => {
    const { container } = render(<StatTile label="Open items" value="12" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveAttribute("data-interactive");
  });

  it("works with AnimatedNumber as the value", () => {
    render(<StatTile label="Open items" value={<AnimatedNumber value={42} />} />);
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("says the direction of the change in words, and hides the arrow", () => {
    const { container } = render(
      <StatTile
        label="Open items"
        value="12"
        delta="3 since yesterday"
        trend="up"
        trendLabel="Up"
        deltaTone="danger"
      />,
    );
    const delta = screen.getByText(/3 since yesterday/);
    expect(delta).toHaveTextContent("Up 3 since yesterday");
    expect(delta).toHaveAttribute("data-tone", "danger");
    expect(delta).toHaveAttribute("data-trend", "up");
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("exposes the tone and renders the sparkline slot", () => {
    const { container } = render(
      <StatTile
        label="Late"
        value="4"
        tone="danger"
        sparkline={<Sparkline values={[1, 2, 3]} label={null} />}
      />,
    );
    expect(container.firstElementChild).toHaveAttribute("data-tone", "danger");
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("href: one link, named by the label, described by the figure and the lines under it", () => {
    render(<StatTile label="Open items" value="12" delta="+3" hint="3 due today" href="/items" />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]!).toHaveAccessibleName("Open items");
    expect(links[0]!).toHaveAttribute("href", "/items");
    expect(links[0]!).toHaveAccessibleDescription("12 +3 3 due today");
  });

  it("href: navigates through the configured link component", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <StatTile label="Open items" value="12" href="/items" />
      </LufiaProvider>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("data-custom");
  });

  it("onClick alone: one button, named by the label, that calls back", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<StatTile label="Open items" value="12" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Open items" });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  describe("pressed", () => {
    it("a button tile exposes aria-pressed, true and false", () => {
      const { container, rerender } = render(<StatTile label="Open" value="1" onClick={() => {}} pressed />);
      expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true");
      expect(container.firstElementChild).toHaveAttribute("data-pressed");
      rerender(<StatTile label="Open" value="1" onClick={() => {}} pressed={false} />);
      expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "false");
      expect(container.firstElementChild).not.toHaveAttribute("data-pressed");
    });

    it("has no aria-pressed when pressed is not given", () => {
      render(<StatTile label="Open" value="1" onClick={() => {}} />);
      expect(screen.getByRole("button")).not.toHaveAttribute("aria-pressed");
    });

    it("is ignored by link, plain and loading tiles", () => {
      const { container } = render(
        <div>
          <StatTile label="Link" value="1" href="/a" pressed />
          <StatTile label="Plain" value="2" pressed />
          <StatTile label="Busy" value="3" onClick={() => {}} pressed loading />
        </div>,
      );
      expect(container.querySelector("[aria-pressed]")).toBeNull();
      expect(container.querySelector("[data-pressed]")).toBeNull();
      expect(container.querySelector("svg[class*=check]")).toBeNull();
    });

    it("toggles when the consumer flips it on click", async () => {
      const user = userEvent.setup();
      function Filters() {
        const [active, setActive] = useState("a");
        return (
          <div>
            {["a", "b"].map((key) => (
              <StatTile
                key={key}
                label={`Tile ${key}`}
                value="1"
                pressed={active === key}
                onClick={() => setActive(key)}
              />
            ))}
          </div>
        );
      }
      render(<Filters />);
      const a = screen.getByRole("button", { name: "Tile a" });
      const b = screen.getByRole("button", { name: "Tile b" });
      expect(a).toHaveAttribute("aria-pressed", "true");
      expect(b).toHaveAttribute("aria-pressed", "false");
      await user.click(b);
      expect(a).toHaveAttribute("aria-pressed", "false");
      expect(b).toHaveAttribute("aria-pressed", "true");
    });

    it("has no axe violations, pressed and unpressed", async () => {
      const { container } = render(
        <div>
          <StatTile label="One" value="1" onClick={() => {}} pressed />
          <StatTile label="Two" value="2" onClick={() => {}} pressed={false} tone="warning" />
        </div>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });

    it("uses tokens, a non-colour cue, motion tokens and no transition under reduced motion", () => {
      const rule = css.match(/\.root\[data-pressed\] \{([^}]*)\}/)![1]!;
      expect(rule).toMatch(/accent-default/);
      expect(rule).toMatch(/accent-subtle/);
      expect(rule).toMatch(/box-shadow:\s*inset/);
      expect(css).toMatch(/\.check \{[^}]*var\(--lufia-motion-duration-instant\)/);
      const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
      expect(reduced?.[1]).toMatch(/\.check[\s\S]*transition:\s*none/);
    });
  });

  it("button label: grows to the 24px target on coarse pointers and phone widths without moving the layout", () => {
    const touch = css.match(/@media \(pointer: coarse\), \(width < 40rem\) \{([\s\S]*?)\n\}/)![1]!;
    const rule = touch.match(/button\.link \{([^}]*)\}/)![1]!;
    expect(rule).toMatch(/--stat-tile-target:\s*1\.5rem/);
    expect(rule).toMatch(/min-inline-size:\s*var\(--stat-tile-target\)/);
    // The growth is padding and the same amount comes back as a negative margin.
    expect(rule).toMatch(/padding-block:\s*var\(--stat-tile-grow\)/);
    expect(rule).toMatch(/margin-block:\s*calc\(-1 \* var\(--stat-tile-grow\)\)/);
    // Nothing outside the media query resizes the button, so desktop keeps its density.
    expect(css.replace(touch, "")).not.toMatch(/--stat-tile-target/);
  });

  it("button label: stays a plain button, one tab stop, with no axe violations", async () => {
    const { container } = render(
      <StatTile label="Open items" value="12" onClick={() => {}} pressed={false} />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("href together with onClick runs the callback on the link", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    render(<StatTile label="Open items" value="12" href="/items" onClick={onClick} />);
    await user.click(screen.getByRole("link"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("loading: skeletons instead of the figure, busy, and no link or button", () => {
    const { container } = render(
      <StatTile
        label="Open items"
        value="12"
        hint="3 due"
        href="/items"
        loading
        loadingLabel="Loading open items"
      />,
    );
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading open items");
    expect(screen.queryByText("12")).not.toBeInTheDocument();
    expect(screen.queryByText("3 due")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Open items")).toBeInTheDocument();
  });

  it("loading: holds one skeleton per line the loaded tile has, each one line box tall", () => {
    const { container, rerender } = render(<StatTile label="Open items" value="12" loading />);
    const skeletons = () => [...container.querySelectorAll<HTMLElement>("[data-variant]")];
    expect(skeletons()).toHaveLength(1);
    expect(skeletons()[0]!.className).toMatch(/skeletonValue/);
    rerender(<StatTile label="Open items" value="12" delta="+3" loading />);
    expect(skeletons()).toHaveLength(2);
    rerender(<StatTile label="Open items" value="12" delta="+3" hint="3 due" loading />);
    expect(skeletons()).toHaveLength(3);
    expect(
      skeletons()
        .slice(1)
        .map((el) => /skeletonLine/.test(el.className)),
    ).toEqual([true, true]);
    rerender(<StatTile label="Open items" value="12" hint="3 due" sparkline={<span />} loading />);
    expect(skeletons().map((el) => el.dataset.variant)).toEqual(["text", "rect", "text"]);
  });

  it("loading: the loaded and loading tiles have the same lines in the same order", () => {
    const props = { label: "Open items", value: "12", delta: "+3", hint: "3 due" } as const;
    const { container, rerender } = render(<StatTile {...props} sparkline={<span data-spark />} />);
    const loaded = () => container.querySelector("[class*=body]")!.children.length;
    const loadedLines = loaded();
    const valueRow = () => container.querySelector("[class*=valueRow]")!.children.length;
    const loadedRow = valueRow();
    rerender(<StatTile {...props} sparkline={<span data-spark />} loading />);
    expect(loaded()).toBe(loadedLines);
    expect(valueRow()).toBe(loadedRow);
  });

  it("loading: heights are 1lh with a rem fallback for engines without lh", () => {
    expect(css).toMatch(/\.skeletonValue \{\s*--skeleton-height: 1\.75rem;/);
    expect(css).toMatch(/\.skeletonLine \{\s*--skeleton-height: 1\.125rem;/);
    expect(css).toMatch(/@supports \(block-size: 1lh\) \{[^}]*\{\s*--skeleton-height: 1lh;/);
  });

  it("loading: skeleton lines use the typography of the lines they replace", () => {
    const rule = (selector: string) =>
      css.match(new RegExp(`${selector.replace(".", "\\.")} \\{([^}]*)\\}`))![1]!;
    const decl = (block: string, prop: string) => block.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1];
    for (const line of [".delta", ".hint"]) {
      expect(decl(rule(".skeletonLine"), "font-size")).toBe(decl(rule(line), "font-size"));
      expect(decl(rule(".skeletonLine"), "line-height")).toBe(decl(rule(line), "line-height"));
    }
    expect(decl(rule(".skeletonSpark"), "aspect-ratio")).toBe("5 / 1");
  });

  it("passes className and rest props to the root", () => {
    render(<StatTile label="Open items" value="12" className="extra" data-testid="t" />);
    expect(screen.getByTestId("t")).toHaveClass("extra");
  });

  it("has no axe violations, plain, interactive, with a delta and loading", async () => {
    const { container } = render(
      <div>
        <StatTile label="One" value="1" delta="+1" trend="up" trendLabel="Up" hint="Hint" />
        <StatTile label="Two" value="2" href="/two" tone="warning" />
        <StatTile label="Three" value="3" onClick={() => {}} />
        <StatTile label="Four" value="4" loading loadingLabel="Loading four" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("keeps its width in a flex row: the root is not a size container and fills its track", () => {
    const root = css.match(/\.root \{([^}]*)\}/)![1]!;
    expect(root).not.toMatch(/container-type/);
    expect(root).toMatch(/inline-size:\s*100%/);
    expect(css.match(/\.body \{([^}]*)\}/)![1]).toMatch(/container-type:\s*inline-size/);
  });

  it("hover and press use motion tokens and are switched off under reduced motion", () => {
    const rule = css.match(/\.root\[data-interactive\] \{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/var\(--lufia-motion-duration-instant\)/);
    expect(rule?.[1]).toMatch(/var\(--lufia-motion-easing-out\)/);
    expect(css).toMatch(/\[data-interactive\]:hover \{[^}]*var\(--lufia-motion-distance-nudge\)/);
    expect(css).toMatch(/\[data-interactive\]:active \{[^}]*scale\(/);
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
    expect(reduced?.[1]).toMatch(/:hover[\s\S]*:active[\s\S]*transform:\s*none/);
  });

  describe("with computeStatDelta", () => {
    const labels = { up: "Up", down: "Down", flat: "No change", comparison: "vs previous 30 days" };
    const stat = (previous: number | null) =>
      computeStatDelta({ current: 112, previous, goodDirection: "down", labels, locale: "en" });

    it("renders the computed change: direction word, text, arrow and tone", () => {
      render(<StatTile label="Open tickets" value="112" {...stat(100)} />);
      const delta = screen.getByText(/vs previous 30 days/);
      expect(delta).toHaveTextContent("Up +12% vs previous 30 days");
      expect(delta).toHaveAttribute("data-trend", "up");
      expect(delta).toHaveAttribute("data-tone", "warning");
    });

    it("shows no change line until there is history", () => {
      const { container } = render(<StatTile label="Open tickets" value="112" {...stat(null)} />);
      expect(container.querySelector("[data-trend]")).toBeNull();
    });

    it("keeps explicit props that come after the spread", () => {
      render(
        <StatTile label="Open tickets" value="112" {...stat(100)} deltaTone="danger" trendLabel="Rose" />,
      );
      const delta = screen.getByText(/vs previous 30 days/);
      expect(delta).toHaveAttribute("data-tone", "danger");
      expect(delta).toHaveTextContent("Rose +12% vs previous 30 days");
    });

    it("has no axe violations", async () => {
      const { container } = render(<StatTile label="Open tickets" value="112" {...stat(100)} />);
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("row layout", () => {
    it("exposes the layout and adds a chevron to an interactive row only", () => {
      const { container, rerender } = render(<StatTile layout="row" label="Queue" value="3" href="/q" />);
      expect(container.firstElementChild).toHaveAttribute("data-layout", "row");
      expect(container.querySelector("svg")).not.toBeNull();
      rerender(<StatTile layout="row" label="Queue" value="3" />);
      expect(container.querySelector("svg")).toBeNull();
    });

    it("leaves the default tile without the attribute", () => {
      const { container } = render(<StatTile label="Queue" value="3" />);
      expect(container.firstElementChild).not.toHaveAttribute("data-layout");
    });

    it("has no axe violations", async () => {
      const { container } = render(
        <StatTile layout="row" tone="warning" label="Queue" value="3" hint="Waiting" href="/q" />,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });
  describe("refinements", () => {
    it("toneSurface none: keeps the tone attribute and marks the plain surface", () => {
      const { container, rerender } = render(
        <StatTile label="Late" value="4" tone="warning" toneSurface="none" />,
      );
      const root = container.firstElementChild!;
      expect(root).toHaveAttribute("data-tone", "warning");
      expect(root).toHaveAttribute("data-tone-surface", "none");
      rerender(<StatTile label="Late" value="4" tone="warning" />);
      expect(container.firstElementChild).not.toHaveAttribute("data-tone-surface");
      const rule = css.match(/\.root\[data-tone-surface="none"\]\[data-tone="danger"\] \{([^}]*)\}/)![1]!;
      expect(rule).toMatch(/background:\s*var\(--lufia-color-bg-surface\)/);
      expect(rule).toMatch(/border-color:\s*var\(--lufia-color-border-subtle\)/);
    });

    it("labelLines: holds the label height through a custom property, and keeps other styles", () => {
      const { container } = render(
        <StatTile label="Open" value="4" labelLines={2} style={{ color: "red" }} />,
      );
      const root = container.firstElementChild as HTMLElement;
      expect(root.style.getPropertyValue("--lufia-stat-tile-label-lines")).toBe("2");
      expect(root.style.color).toBe("red");
      expect(css).toMatch(/min-block-size: calc\(\s*var\(--lufia-stat-tile-label-lines, 0\)/);
    });

    it("quiet: marks the tile and mutes the figure", () => {
      const { container } = render(<StatTile label="Open" value="0" quiet />);
      expect(container.firstElementChild).toHaveAttribute("data-quiet");
      expect(css).toMatch(/\.root\[data-quiet\] \{\s*--tile-value: var\(--lufia-color-text-muted\);/);
    });

    it("hover effects only apply where the pointer can hover", () => {
      const hover = css.match(/@media \(hover: hover\) \{([\s\S]*?)\n\}/)![1]!;
      expect(hover).toMatch(
        /:hover \.link \{\s*text-decoration: var\(--lufia-stat-tile-link-hover-decoration, underline\);/,
      );
      const outside = css.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}/g, "");
      expect(outside).not.toMatch(/:hover \.link/);
    });

    it("label wraps between words and is never hyphenated by the browser", () => {
      const label = css.match(/\n\.label \{([^}]*)\}/)![1]!;
      expect(label).toMatch(/hyphens: manual/);
      expect(label).toMatch(/overflow-wrap: break-word/);
      expect(label).not.toMatch(/anywhere/);
      expect(css).not.toMatch(/hyphens: auto/);
    });

    it("has no axe violations with the new options", async () => {
      const { container } = render(
        <div>
          <StatTile label="Late" value="4" tone="danger" toneSurface="none" href="/late" labelLines={2} />
          <StatTile label="Clear" value="0" quiet href="/clear" labelLines={2} />
        </div>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});

describe("StatTile row alignment and narrow labels (stylesheet)", () => {
  const flat = css.replace(/\s+/g, " ");

  it("stretches a tile to the height of its row by default, with the content at the top", () => {
    expect(flat).toContain("align-self: var(--lufia-stat-tile-align-self, stretch);");
    expect(flat).toMatch(/\.body \{[^}]*justify-content: flex-start;/);
    expect(flat).toMatch(/\.root\[data-layout="row"\] \{ display: flex; align-self: stretch;/);
  });

  it("balances the label and holds a narrow tile's label to three lines with tighter tracking", () => {
    expect(flat).toMatch(/\.label \{[^}]*text-wrap: balance;/);
    const narrow = flat.slice(flat.indexOf("@container (inline-size < 12rem)"));
    expect(narrow).toContain(
      "letter-spacing: var(--lufia-stat-tile-label-tracking-narrow, var(--lufia-letter-spacing-caps));",
    );
    expect(narrow).toContain("-webkit-line-clamp: 3;");
  });

  it("has no axe violations in a row where one tile has a hint", async () => {
    const { container } = render(
      <div>
        <StatTile label="Workers without a medical record on file" value="12" hint="3 due this week" />
        <StatTile label="Accidents" value="0" quiet />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
