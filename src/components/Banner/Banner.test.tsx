import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { axe } from "../../test/axe";
import { endAnimation, mockReducedMotion, stubExitAnimation } from "../../test/motion";
import { BANNER_VARIANTS, Banner, type BannerVariant } from "./Banner";

describe("Banner ref and focusOnMount", () => {
  it("forwards a ref object and a callback ref to the root element", () => {
    const ref = createRef<HTMLDivElement>();
    const callback = vi.fn();
    const { unmount } = render(
      <>
        <Banner ref={ref}>One</Banner>
        <Banner ref={callback}>Two</Banner>
      </>,
    );
    expect(ref.current).toBe(screen.getAllByRole("status")[0]);
    expect(callback).toHaveBeenCalledWith(screen.getAllByRole("status")[1]);
    unmount();
    expect(callback).toHaveBeenLastCalledWith(null);
  });

  it("does not take focus or become focusable by default", () => {
    render(<Banner>Message</Banner>);
    expect(screen.getByRole("status")).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("status")).not.toHaveFocus();
  });

  it("takes focus once on mount with tabIndex -1, and keeps its live role", () => {
    render(
      <Banner focusOnMount variant="danger">
        Failed
      </Banner>,
    );
    const banner = screen.getByRole("alert");
    expect(banner).toHaveAttribute("tabindex", "-1");
    expect(banner).toHaveFocus();
  });

  it("does not steal focus back on re-render or when the prop changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <Banner focusOnMount>Message</Banner>
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
    rerender(
      <>
        <Banner focusOnMount title="Updated">
          Message
        </Banner>
        <button type="button">Elsewhere</button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
    rerender(
      <>
        <Banner focusOnMount={false}>Message</Banner>
        <button type="button">Elsewhere</button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("does not take focus when focusOnMount turns on after mount", () => {
    const { rerender } = render(<Banner>Message</Banner>);
    rerender(<Banner focusOnMount>Message</Banner>);
    expect(screen.getByRole("status")).not.toHaveFocus();
  });

  it("has no axe violations when it takes focus", async () => {
    const { container } = render(
      <Banner focusOnMount variant="warning" title="Check the form">
        Two fields need attention.
      </Banner>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Banner", () => {
  it("renders title, description and action", () => {
    render(
      <Banner title="Access expires" action={<a href="/renew">Renew</a>}>
        Your access ends on Friday.
      </Banner>,
    );
    const region = screen.getByRole("status");
    expect(region).toHaveTextContent("Access expires");
    expect(region).toHaveTextContent("Your access ends on Friday.");
    expect(screen.getByRole("link", { name: "Renew" })).toBeInTheDocument();
  });

  it("omits the optional parts", () => {
    const { container } = render(<Banner>Only text</Banner>);
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toBe("Only text");
  });

  it.each([
    ["info", "status"],
    ["success", "status"],
    ["neutral", "status"],
    ["warning", "alert"],
    ["danger", "alert"],
  ] as [BannerVariant, string][])("announces %s as %s", (variant, role) => {
    render(<Banner variant={variant}>Message</Banner>);
    expect(screen.getByRole(role)).toHaveAttribute("data-variant", variant);
  });

  it("lets the consumer override the announcement with `live`", () => {
    const { rerender } = render(
      <Banner variant="danger" live="polite">
        Message
      </Banner>,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    rerender(
      <Banner variant="info" live="assertive">
        Message
      </Banner>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    rerender(
      <Banner variant="danger" live="off">
        Message
      </Banner>,
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it('renders `live="off"` as a static note, not a live region', () => {
    render(
      <Banner size="inline" variant="warning" live="off">
        Message
      </Banner>,
    );
    expect(screen.getByRole("note")).toHaveTextContent("Message");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps the default announcement for the inline size", () => {
    const { rerender } = render(<Banner size="inline">Message</Banner>);
    expect(screen.getByRole("status")).toHaveAttribute("data-size", "inline");
    rerender(
      <Banner size="inline" variant="danger">
        Message
      </Banner>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("renders `lead` in bold in the same paragraph, before the text, without a title row", () => {
    render(<Banner lead="Note:">Check the dates.</Banner>);
    const lead = screen.getByText("Note:");
    expect(lead.tagName).toBe("STRONG");
    expect(lead.parentElement).toHaveTextContent("Note: Check the dates.");
    expect(lead.nextSibling?.textContent).toBe(" ");
    // Nothing but the lead-in and the text: no separate title row.
    expect(screen.getByRole("status")).toHaveTextContent(/^Note: Check the dates\.$/);
  });

  it("renders `lead` alone, and nothing extra without it", () => {
    const { container, rerender } = render(<Banner lead="Note">{null}</Banner>);
    expect(container.textContent).toBe("Note");
    rerender(<Banner>Only text</Banner>);
    expect(container.querySelector("strong")).toBeNull();
  });

  it("lets long unbroken text shrink and break inside the inline size", () => {
    const css = readFileSync(resolve(__dirname, "Banner.module.css"), "utf8");
    expect(css).toMatch(/\.description\s*\{[^}]*overflow-wrap:\s*anywhere/s);
    const inline = /\.root\[data-size="inline"\]\s*\{([^}]*)\}/s.exec(css)?.[1] ?? "";
    expect(inline).toMatch(/border-inline-start:[^;]*var\(--lufia-border-width-thick\)/);
    expect(inline).toMatch(/--lufia-banner-padding-inline-start/);
    expect(inline).toMatch(/--lufia-banner-padding-inline-end/);
    expect(inline).not.toMatch(/min-block-size|block-size/);
    expect(css).toMatch(/\.root\[data-size="inline"\] \.text\s*\{[^}]*flex-basis:\s*0/s);
  });

  it("sizes the icon box from the text line, not from the icon, so the glyph centres on the first line at every size", () => {
    const css = readFileSync(resolve(__dirname, "Banner.module.css"), "utf8");
    // The body of the rule whose selector is exactly `selector`, found by position: no pattern is built from the selector.
    const rule = (selector: string) => {
      const start = `\n${css}`.indexOf(`\n${selector} {`);
      if (start < 0) return "";
      const open = start + selector.length + 1;
      return css.slice(open, css.indexOf("}", open));
    };
    expect(rule(".root")).toMatch(/--banner-font-size:\s*var\(--lufia-font-size-md\)/);
    expect(rule(".root")).toMatch(/font-size:\s*var\(--banner-font-size\)/);
    for (const size of ["compact", "inline"]) {
      const sized = rule(`.root[data-size="${size}"]`);
      expect(sized).toMatch(/--banner-font-size:\s*var\(--lufia-font-size-sm\)/);
      expect(sized).not.toMatch(/(^|[^-])font-size:/);
    }
    expect(rule(".icon")).toMatch(
      /block-size:\s*calc\(var\(--banner-font-size\) \* var\(--lufia-font-line-height-normal\)\)/,
    );
    expect(rule(".icon")).not.toMatch(/block-size:\s*calc\(1em/);
  });

  it("draws a default icon per variant, each a distinct shape, hidden from assistive technology", () => {
    const shapes = BANNER_VARIANTS.map((variant) => {
      const { container, unmount } = render(<Banner variant={variant}>Message</Banner>);
      const icon = container.querySelector("[aria-hidden='true'] [data-lufia-icon]");
      expect(icon).not.toBeNull();
      const shape = icon!.getAttribute("data-lufia-icon");
      unmount();
      return shape;
    });
    expect(new Set(shapes).size).toBe(BANNER_VARIANTS.length);
  });

  it("replaces the icon, or removes it with null", () => {
    const { container, rerender } = render(<Banner icon={<i data-testid="own" />}>Message</Banner>);
    expect(screen.getByTestId("own").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("[data-lufia-icon]")).toBeNull();
    rerender(<Banner icon={null}>Message</Banner>);
    expect(container.querySelector("[aria-hidden='true']")).toBeNull();
  });

  it("shows a dismiss button only with onDismiss, named by dismissLabel", () => {
    const { rerender } = render(<Banner>Message</Banner>);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(
      <Banner onDismiss={() => {}} dismissLabel="Dispensar">
        Message
      </Banner>,
    );
    expect(screen.getByRole("button", { name: "Dispensar" })).toBeInTheDocument();
  });

  it("dismisses with the keyboard (Enter and Space) and the pointer", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Banner onDismiss={onDismiss} dismissLabel="Dismiss">
        Message
      </Banner>,
    );
    await user.tab();
    const button = screen.getByRole("button", { name: "Dismiss" });
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onDismiss).toHaveBeenCalledTimes(2);
    await user.click(button);
    expect(onDismiss).toHaveBeenCalledTimes(3);
  });

  it("puts className and rest props on the root and exposes state as data attributes", () => {
    render(
      <Banner className="mine" id="b" size="compact" animateIn data-testid="root">
        Message
      </Banner>,
    );
    const root = screen.getByTestId("root");
    expect(root).toHaveClass("mine");
    expect(root).toHaveAttribute("id", "b");
    expect(root).toHaveAttribute("data-size", "compact");
    expect(root).toHaveAttribute("data-animate-in", "true");
  });

  it("has no axe violations in any variant, with every part", async () => {
    for (const variant of BANNER_VARIANTS) {
      const { container, unmount } = render(
        <Banner
          variant={variant}
          title="Title"
          action={<button type="button">Act</button>}
          onDismiss={() => {}}
          dismissLabel="Dismiss"
        >
          Description
        </Banner>,
      );
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it("has no axe violations in the inline size, with a lead, in every variant and as a note", async () => {
    for (const variant of BANNER_VARIANTS) {
      for (const live of [undefined, "off"] as const) {
        const { container, unmount } = render(
          <Banner variant={variant} size="inline" lead="Note:" live={live}>
            Description
          </Banner>,
        );
        expect(await axe(container)).toHaveNoViolations();
        unmount();
      }
    }
  });
});

describe("Banner open", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("is shown by default", () => {
    render(<Banner>Message</Banner>);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("status")).not.toHaveAttribute("inert");
  });

  it("renders nothing when it mounts with open false", () => {
    const { container } = render(<Banner open={false}>Message</Banner>);
    expect(container).toBeEmptyDOMElement();
  });

  it("stays mounted, inert and marked closed while it fades out, and unmounts on animationend", () => {
    mockReducedMotion(false);
    stubExitAnimation("banner-out");
    const { rerender } = render(<Banner open>Message</Banner>);
    rerender(<Banner open={false}>Message</Banner>);
    const banner = screen.getByRole("status", { hidden: true });
    expect(banner).toHaveAttribute("data-state", "closed");
    expect(banner).toHaveAttribute("inert");
    // An animation that bubbles up from a child does not end the exit.
    act(() => endAnimation(banner.querySelector("div")!));
    expect(banner).toBeInTheDocument();
    act(() => endAnimation(banner));
    expect(screen.queryByRole("status", { hidden: true })).toBeNull();
  });

  it("unmounts at once under reduced motion", () => {
    mockReducedMotion(true);
    stubExitAnimation("banner-out");
    const { container, rerender } = render(<Banner open>Message</Banner>);
    rerender(<Banner open={false}>Message</Banner>);
    expect(container).toBeEmptyDOMElement();
  });

  it("goes back to open when asked for again during the exit", () => {
    mockReducedMotion(false);
    stubExitAnimation("banner-out");
    const { rerender } = render(<Banner open>Message</Banner>);
    rerender(<Banner open={false}>Message</Banner>);
    rerender(<Banner open>Message</Banner>);
    const banner = screen.getByRole("status");
    expect(banner).toHaveAttribute("data-state", "open");
    expect(banner).not.toHaveAttribute("inert");
  });

  it("dismisses through onDismiss with a controlled open", async () => {
    mockReducedMotion(true);
    const user = userEvent.setup();
    function Controlled() {
      const [open, setOpen] = useState(true);
      return (
        <Banner open={open} onDismiss={() => setOpen(false)} dismissLabel="Dismiss">
          Message
        </Banner>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("focuses when it is first shown, not while it mounts closed", () => {
    mockReducedMotion(true);
    const { rerender } = render(
      <Banner open={false} focusOnMount>
        Message
      </Banner>,
    );
    rerender(
      <Banner open focusOnMount>
        Message
      </Banner>,
    );
    expect(screen.getByRole("status")).toHaveFocus();
  });

  it("keeps the ref working across a reopen and has no axe violations while open", async () => {
    mockReducedMotion(true);
    const ref = createRef<HTMLDivElement>();
    const { container, rerender } = render(<Banner ref={ref}>Message</Banner>);
    expect(await axe(container)).toHaveNoViolations();
    rerender(
      <Banner ref={ref} open={false}>
        Message
      </Banner>,
    );
    expect(ref.current).toBeNull();
    rerender(<Banner ref={ref}>Message</Banner>);
    expect(ref.current).toBe(screen.getByRole("status"));
  });

  it("animates out with the exit tokens, without a pointer, mirroring the enter", () => {
    const css = readFileSync(resolve(__dirname, "Banner.module.css"), "utf8");
    const closed = /\.root\[data-state="closed"\]\s*\{([^}]*)\}/s.exec(css)?.[1] ?? "";
    expect(closed).toMatch(/banner-out var\(--lufia-motion-duration-exit\) var\(--lufia-motion-easing-in\)/);
    expect(closed).toMatch(/pointer-events:\s*none/);
    expect(css).toMatch(/@keyframes banner-out\s*\{\s*to\s*\{[^}]*opacity:\s*0/s);
  });

  it("makes the dismiss button the 44px target on phones and touch screens, without growing the banner", () => {
    const css = readFileSync(resolve(__dirname, "Banner.module.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{ \.dismiss \{ inline-size: var\(--lufia-target-touch, 2\.75rem\); min-block-size: var\(--lufia-target-touch, 2\.75rem\); margin-block: calc\(\(1\.75rem - var\(--lufia-target-touch, 2\.75rem\)\) \/ 2\);/,
    );
  });
});
