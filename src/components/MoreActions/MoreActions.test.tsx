import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { configureAxe } from "vitest-axe";
import { axe } from "../../test/axe";
import { mockDialog } from "../../test/dialog";
import { endAnimation, mockReducedMotion, stubExitAnimation } from "../../test/motion";
import { pushLayer, removeLayer } from "../useFocusTrap/layerStack";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { useState } from "react";
import { Modal } from "../Modal";
import { MoreActions, type MoreActionItem } from "./MoreActions";

/** jsdom has no layout. Every element gets a box, except those inside a CSS-hidden (`narrowOnly`) entry on a wide page. */
const withLayout = ({ narrow = false }: { narrow?: boolean } = {}) =>
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
    const hidden = !narrow && this.closest("[data-narrow-only]");
    return (hidden ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
  });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const onSelect = vi.fn();
const items: MoreActionItem[] = [
  { key: "dup", label: "Duplicate", onSelect },
  { key: "exp", label: "Export", description: "As CSV", onSelect },
  { key: "arc", label: "Archive", disabled: true, onSelect },
  { key: "del", label: "Delete", tone: "danger", onSelect },
];

function setup(list: readonly MoreActionItem[] = items) {
  withLayout();
  const user = userEvent.setup();
  const { container } = render(
    <>
      <button type="button">Before</button>
      <MoreActions label="More actions" items={list} />
      <button type="button">After</button>
    </>,
  );
  return { user, container, trigger: screen.getByRole("button", { name: "More actions" }) };
}

describe("MoreActions", () => {
  beforeEach(() => onSelect.mockClear());

  it("renders a closed menu button with the menu-button ARIA", () => {
    const { trigger } = setup();
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).not.toHaveAttribute("aria-controls");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("is icon-only by default, with no visible label text", () => {
    const { trigger } = setup();
    expect(trigger).toHaveAttribute("aria-label", "More actions");
    expect(trigger).toHaveTextContent("");
  });

  it("shows the label next to the icon with showLabel, named once, and still opens the menu", async () => {
    withLayout();
    const user = userEvent.setup();
    const { container } = render(<MoreActions label="More actions" items={items} showLabel />);
    const trigger = screen.getByRole("button", { name: "More actions" });
    expect(trigger).toHaveTextContent("More actions");
    expect(trigger).not.toHaveAttribute("aria-label");
    expect(trigger.querySelector("svg")?.closest("[aria-hidden='true']")).not.toBeNull();
    expect(screen.getAllByText("More actions")).toHaveLength(1);
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "More actions" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("opens on click, names the menu, focuses the first item and links trigger to menu", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    const menu = screen.getByRole("menu", { name: "More actions" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", menu.id);
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
  });

  it("opens with Enter, Space and ArrowDown on the first item, ArrowUp on the last", async () => {
    const { user, trigger } = setup();
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await user.keyboard(" ");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("moves with arrows (wrapping, disabled items included), Home and End", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: /Export/ })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Archive" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("typeahead jumps to the item starting with the typed letter after the pause, including disabled ones", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("e");
    expect(screen.getByRole("menuitem", { name: /Export/ })).toHaveFocus();
    await act(async () => vi.advanceTimersByTime(600));
    await user.keyboard("d");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await act(async () => vi.advanceTimersByTime(600));
    await user.keyboard("a"); // Archive is disabled but focusable
    expect(screen.getByRole("menuitem", { name: "Archive" })).toHaveFocus();
    vi.useRealTimers();
  });

  it("typeahead builds a prefix within the pause", async () => {
    const { user, trigger } = setup([
      { key: "1", label: "Download" },
      { key: "2", label: "Duplicate" },
      { key: "3", label: "Delete" },
    ]);
    await user.click(trigger);
    await user.keyboard("de");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("Escape closes through the layer stack and returns focus to the trigger", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on a press outside", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "After" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("Tab returns focus to the button first, so the next stop follows from it", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.tab();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    await user.click(trigger);
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
  });

  it("toggles closed when the trigger is pressed again", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.click(trigger);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("selecting an item closes the menu, returns focus to the trigger and calls onSelect", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("Enter on a focused item selects it", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("keeps a disabled item focusable but does not activate it", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    const archive = screen.getByRole("menuitem", { name: "Archive" });
    expect(archive).toHaveAttribute("aria-disabled", "true");
    archive.focus();
    expect(archive).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.click(archive);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("renders href items as links through the configured link component", async () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    withLayout();
    const user = userEvent.setup();
    render(
      <LufiaProvider linkComponent={Custom}>
        <MoreActions label="More" items={[{ key: "a", label: "Open", href: "/open" }]} />
      </LufiaProvider>,
    );
    await user.click(screen.getByRole("button", { name: "More" }));
    const item = screen.getByRole("menuitem", { name: "Open" });
    expect(item).toHaveAttribute("href", "/open");
    expect(item).toHaveAttribute("data-custom");
  });

  it("skips narrowOnly items on a wide page and includes them on a narrow one", async () => {
    vi.restoreAllMocks();
    const list: MoreActionItem[] = [
      { key: "n", label: "Narrow item", narrowOnly: true },
      { key: "a", label: "Always" },
    ];
    const user = userEvent.setup();
    withLayout({ narrow: false });
    const { unmount } = render(<MoreActions label="More" items={list} />);
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menuitem", { name: "Always" })).toHaveFocus();
    unmount();
    vi.restoreAllMocks();
    withLayout({ narrow: true });
    render(<MoreActions label="More" items={list} />);
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menuitem", { name: "Narrow item" })).toHaveFocus();
  });

  it("Escape closes only the menu when a higher layer is on top of it, then the menu once it is back on top", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    const above = pushLayer();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    removeLayer(above);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("returns focus to the button after a link item is chosen", async () => {
    withLayout();
    const user = userEvent.setup();
    render(<MoreActions label="More" items={[{ key: "a", label: "Open", href: "#open" }]} />);
    const trigger = screen.getByRole("button", { name: "More" });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("renders no menu button when there are no items", () => {
    render(<MoreActions label="More" items={[]} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  describe("placement", () => {
    // One placement per frame in the component; the tests run the frame at once.
    beforeEach(() => {
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
        callback(0);
        return 0; // a real id is never 0; the component reads 0 as "nothing scheduled", which suits a frame that ran at once
      });
      vi.stubGlobal("cancelAnimationFrame", () => {});
    });
    afterEach(() => vi.unstubAllGlobals());

    const box = (left: number, top: number, width: number, height: number) =>
      ({
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        x: left,
        y: top,
      }) as DOMRect;

    /** The trigger is a 40x30 box at (triggerLeft, triggerTop) and the menu is menuWidth x menuHeight; the viewport is 300x300. */
    function measure({
      triggerLeft = 100,
      triggerTop = 20,
      menuWidth = 200,
      menuHeight = 100,
      boxOf,
    }: {
      triggerLeft?: number;
      triggerTop?: number;
      menuWidth?: number;
      menuHeight?: number;
      /** A box for an element the test cares about, such as a container; the rest get the trigger's. */
      boxOf?: (element: HTMLElement) => DOMRect | undefined;
    } = {}) {
      withLayout();
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        return (
          boxOf?.(this) ??
          (this.getAttribute("role") === "menu"
            ? box(0, 0, menuWidth, menuHeight)
            : box(triggerLeft, triggerTop, 40, 30))
        );
      });
      Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 300 });
      Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 300 });
    }

    async function open(align: "start" | "end" = "end") {
      const user = userEvent.setup();
      const view = render(<MoreActions label="More" items={items} align={align} />);
      await user.click(screen.getByRole("button", { name: "More" }));
      return { user, view, menu: screen.getByRole("menu", { name: "More" }) };
    }

    it("portals the open menu to the body, outside the component, with fixed coordinates below the trigger", async () => {
      measure({ triggerLeft: 200 });
      const { view, menu } = await open();
      expect(menu.parentElement).toBe(document.body);
      expect(view.container.contains(menu)).toBe(false);
      expect(menu).toHaveAttribute("data-side", "bottom");
      // End-aligned: the menu's right edge is the trigger's (240), half a rem below its bottom edge (50).
      expect(menu.style.left).toBe("40px");
      expect(menu.style.top).toBe("58px");
    });

    it("renders in place until mounted, then moves to the body", () => {
      withLayout();
      const html = renderToString(<MoreActions label="More" items={items} defaultOpen />);
      expect(html).toContain('role="menu"');
      expect(html.indexOf("<ul")).toBeGreaterThan(html.indexOf("<button"));
      expect(html.indexOf("</div>")).toBeGreaterThan(html.indexOf("<ul"));
    });

    it("opens upward when there is no room below and more above", async () => {
      measure({ triggerTop: 250, menuHeight: 100 }); // 20px below the trigger, 234px above
      const { menu } = await open();
      expect(menu).toHaveAttribute("data-side", "top");
      expect(menu.style.top).toBe("142px"); // 250 - 8 - 100
    });

    it("stays below, capped to the room, when neither side fits the whole menu but below is larger", async () => {
      measure({ triggerTop: 20, menuHeight: 400 });
      const { menu } = await open();
      expect(menu).toHaveAttribute("data-side", "bottom");
      expect(menu.style.maxBlockSize).toBe("234px"); // 300 - 50 - 16
    });

    it("flips to the other edge when the menu would run past the viewport and the other edge fits", async () => {
      measure({ triggerLeft: 20 }); // end-aligned left edge would be -140; start-aligned (20..220) fits
      const { menu } = await open("end");
      expect(menu).toHaveAttribute("data-align", "start");
      expect(menu.style.left).toBe("20px");
    });

    it("keeps the alignment when it fits, or when the other edge would not fit either", async () => {
      measure({ triggerLeft: 200 }); // end-aligned: 40..240
      const first = await open("end");
      expect(first.menu).toHaveAttribute("data-align", "end");
      first.view.unmount();
      vi.restoreAllMocks();
      measure({ triggerLeft: 150 }); // end-aligned -50, start-aligned 150..350: neither fits
      const second = await open("end");
      expect(second.menu).toHaveAttribute("data-align", "end");
      expect(second.menu.style.left).toBe("0px");
    });

    it("repositions on scroll and resize while open", async () => {
      measure({ triggerLeft: 200 });
      const { menu } = await open("end");
      expect(menu.style.top).toBe("58px");
      measure({ triggerLeft: 200, triggerTop: 60 });
      act(() => {
        document.dispatchEvent(new Event("scroll", { bubbles: false }));
        window.dispatchEvent(new Event("scroll"));
      });
      expect(menu.style.top).toBe("98px");
      measure({ triggerLeft: 200, triggerTop: 80 });
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(menu.style.top).toBe("118px");
    });

    it("counts the portalled menu as inside for a press, and closes on a press outside", async () => {
      measure({ triggerLeft: 200 });
      const { user, menu } = await open();
      await user.pointer({ keys: "[MouseLeft]", target: menu });
      expect(screen.getByRole("menu")).toBeInTheDocument();
      await user.click(document.body);
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("returns focus to the trigger on Escape and after a selection", async () => {
      measure({ triggerLeft: 200 });
      const { user } = await open();
      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "More" })).toHaveFocus();
      await user.click(screen.getByRole("button", { name: "More" }));
      await user.click(screen.getByRole("menuitem", { name: /Export/ }));
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "More" })).toHaveFocus();
    });

    it("portals into the open modal it sits in, where the page behind is inert", async () => {
      measure({ triggerLeft: 200 });
      const user = userEvent.setup();
      render(
        <Modal open title="Row" onClose={() => {}}>
          <MoreActions label="More" items={items} />
        </Modal>,
      );
      await user.click(screen.getByRole("button", { name: "More" }));
      const menu = screen.getByRole("menu", { name: "More" });
      expect(menu.closest('[aria-modal="true"]')).not.toBeNull();
      await user.click(screen.getByRole("menuitem", { name: "Duplicate" }));
      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    describe("narrow-only items in container scope", () => {
      const list: MoreActionItem[] = [
        { key: "n", label: "Narrow item", narrowOnly: true },
        { key: "a", label: "Always" },
      ];

      /** A host that declares `container-type: inline-size` and is `width` px wide with 16px of padding on each side. */
      function containerHost(width: number | null) {
        const host = document.createElement("div");
        document.body.append(host);
        if (width !== null) {
          const real = window.getComputedStyle.bind(window);
          vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
            element === host
              ? ({
                  containerType: "inline-size",
                  paddingLeft: "16px",
                  paddingRight: "16px",
                } as CSSStyleDeclaration)
              : real(element, pseudo),
          );
        }
        measure({
          triggerLeft: 200,
          boxOf: (element) => (element === host && width !== null ? box(0, 0, width, 100) : undefined),
        });
        return host;
      }

      /** Layout as CSS decides it: a container-scope entry is hidden unless the menu carries `data-container-narrow`. */
      function cssLayout() {
        vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
          const hidden = this.closest("li[data-narrow-only]") && !this.closest("[data-container-narrow]");
          return (hidden ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
        });
      }

      async function inContainer(width: number | null) {
        const host = containerHost(width);
        const user = userEvent.setup();
        const view = render(<MoreActions label="More" items={list} narrowOnlyScope="container" />, {
          container: host,
        });
        await user.click(screen.getByRole("button", { name: "More" }));
        const menu = screen.getByRole("menu", { name: "More" });
        view.unmount();
        host.remove();
        return menu;
      }

      it("marks the menu narrow when the container content box is below 50rem", async () => {
        // 831.5 wide less 32 of padding is a content box of 799.5: fractional pixels count.
        expect(await inContainer(831.5)).toHaveAttribute("data-container-narrow");
      });

      it("leaves the menu unmarked in a wide container and with no container at all", async () => {
        expect(await inContainer(832)).not.toHaveAttribute("data-container-narrow"); // exactly 800
        expect(await inContainer(null)).not.toHaveAttribute("data-container-narrow");
      });

      it("counts the revealed narrow-only item on the first open, so focus lands on it", async () => {
        const host = containerHost(700);
        cssLayout();
        const user = userEvent.setup();
        render(<MoreActions label="More" items={list} narrowOnlyScope="container" />, { container: host });
        screen.getByRole("button", { name: "More" }).focus();
        await user.keyboard("{ArrowDown}");
        expect(screen.getByRole("menuitem", { name: "Narrow item" })).toHaveFocus();
      });

      it("moves focus into a menu whose items are all narrow-only", async () => {
        const host = containerHost(700);
        cssLayout();
        const user = userEvent.setup();
        render(
          <MoreActions
            label="More"
            items={[
              { key: "a", label: "First narrow", narrowOnly: true },
              { key: "b", label: "Second narrow", narrowOnly: true },
            ]}
            narrowOnlyScope="container"
          />,
          { container: host },
        );
        await user.click(screen.getByRole("button", { name: "More" }));
        expect(screen.getByRole("menuitem", { name: "First narrow" })).toHaveFocus();
      });
    });

    it("closes, leaving focus alone, when the trigger is hidden while open", async () => {
      measure({ triggerLeft: 200 });
      const { menu } = await open();
      expect(menu).toBeInTheDocument();
      vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([] as unknown as DOMRectList);
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "More" })).not.toHaveFocus();
    });

    it("closes when the trigger scrolls out of the viewport", async () => {
      measure({ triggerLeft: 200 });
      await open();
      measure({ triggerLeft: 200, triggerTop: -200 });
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    it("closes when the trigger is clipped out by a scroll container", async () => {
      measure({ triggerLeft: 200 });
      const scroller = document.createElement("div");
      document.body.append(scroller);
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
        element === scroller
          ? ({ overflowX: "visible", overflowY: "auto" } as CSSStyleDeclaration)
          : real(element, pseudo),
      );
      const user = userEvent.setup();
      render(<MoreActions label="More" items={items} />, { container: scroller });
      await user.click(screen.getByRole("button", { name: "More" }));
      expect(screen.getByRole("menu")).toBeInTheDocument();
      // The scroller's box is 0..100 tall; the trigger now sits at 120.
      measure({
        triggerLeft: 200,
        triggerTop: 120,
        boxOf: (element) => (element === scroller ? box(0, 0, 300, 100) : undefined),
      });
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      scroller.remove();
    });

    it("writes the list's scroll position back after it re-measures", async () => {
      measure({ triggerLeft: 200 });
      const { menu } = await open();
      // A height cap that is cleared and set again resets a real list's scroll; the saved value must be written back.
      let top = 30;
      const writes: number[] = [];
      Object.defineProperty(menu, "scrollTop", {
        configurable: true,
        get: () => top,
        set: (value: number) => {
          writes.push(value);
          top = value;
        },
      });
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(writes).toEqual([30]);
      expect(menu.scrollTop).toBe(30);
    });

    it("coalesces several scroll events into one placement per frame", async () => {
      measure({ triggerLeft: 200 });
      const { menu } = await open();
      expect(menu).toBeInTheDocument();
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
      let placements = 0;
      measure({
        triggerLeft: 200,
        boxOf: (element) => {
          if (element.hasAttribute("aria-haspopup")) placements += 1;
          return undefined;
        },
      });
      // `open()` ran under the synchronous stub; scroll again under the queued one.
      act(() => {
        for (let i = 0; i < 3; i += 1) window.dispatchEvent(new Event("scroll"));
      });
      expect(frames).toHaveLength(1);
      expect(placements).toBe(0);
      act(() => frames.forEach((frame) => frame(0)));
      expect(placements).toBe(1);
    });

    it("keeps a fixed-position trigger open when an overflow ancestor it escapes is scrolled away", async () => {
      measure({ triggerLeft: 200 });
      const scroller = document.createElement("div");
      document.body.append(scroller);
      let rootElement: HTMLElement | null = null;
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
        if (element === scroller) return { overflowX: "visible", overflowY: "auto" } as CSSStyleDeclaration;
        if (element === rootElement) return { position: "fixed" } as CSSStyleDeclaration;
        return real(element, pseudo);
      });
      const user = userEvent.setup();
      render(<MoreActions label="More" items={items} />, { container: scroller });
      rootElement = scroller.firstElementChild as HTMLElement;
      await user.click(screen.getByRole("button", { name: "More" }));
      expect(screen.getByRole("menu")).toBeInTheDocument();
      // The scroller's box is 0..100 tall, the trigger sits at 120: a static trigger would be clipped, a fixed one is not.
      measure({
        triggerLeft: 200,
        triggerTop: 120,
        boxOf: (element) => (element === scroller ? box(0, 0, 300, 100) : undefined),
      });
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.getByRole("menu")).toBeInTheDocument();
      scroller.remove();
    });

    it("measures the clip as the ancestor's padding box, inside its border", async () => {
      measure({ triggerLeft: 200 });
      const scroller = document.createElement("div");
      document.body.append(scroller);
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
        element === scroller
          ? ({ overflowX: "visible", overflowY: "auto", borderBottomWidth: "10px" } as CSSStyleDeclaration)
          : real(element, pseudo),
      );
      const user = userEvent.setup();
      render(<MoreActions label="More" items={items} />, { container: scroller });
      await user.click(screen.getByRole("button", { name: "More" }));
      // The trigger (top 95) is below the padding box (bottom 100 - 10 = 90) but inside the border box.
      measure({
        triggerLeft: 200,
        triggerTop: 95,
        boxOf: (element) => (element === scroller ? box(0, 0, 300, 100) : undefined),
      });
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      scroller.remove();
    });

    it("copies the theme scope, direction and the root's custom properties onto the portalled menu", async () => {
      measure({ triggerLeft: 200 });
      const scope = document.createElement("section");
      scope.setAttribute("data-lufia-theme", "scoped");
      scope.setAttribute("data-lufia-mode", "dark");
      scope.setAttribute("dir", "rtl");
      scope.setAttribute("lang", "ar");
      document.body.append(scope);
      const user = userEvent.setup();
      render(<MoreActions label="More" items={items} style={{ "--lufia-color-accent": "red" } as never} />, {
        container: scope,
      });
      await user.click(screen.getByRole("button", { name: "More" }));
      const menu = screen.getByRole("menu");
      expect(menu).toHaveAttribute("data-lufia-theme", "scoped");
      expect(menu).toHaveAttribute("data-lufia-mode", "dark");
      expect(menu).toHaveAttribute("dir", "rtl");
      expect(menu).toHaveAttribute("lang", "ar");
      expect(menu.style.getPropertyValue("--lufia-color-accent")).toBe("red");
      scope.remove();
    });

    it("copies a nested theme with its own mode only, never an unrelated outer mode", async () => {
      measure({ triggerLeft: 200 });
      const outer = document.createElement("section");
      outer.setAttribute("data-lufia-mode", "dark");
      const inner = document.createElement("div");
      inner.setAttribute("data-lufia-theme", "b");
      outer.append(inner);
      document.body.append(outer);
      const user = userEvent.setup();
      const view = render(<MoreActions label="More" items={items} />, { container: inner });
      await user.click(screen.getByRole("button", { name: "More" }));
      // Theme CSS ignores a mode above the theme element: theme b here follows the OS scheme, so the menu gets no mode.
      expect(screen.getByRole("menu")).toHaveAttribute("data-lufia-theme", "b");
      expect(screen.getByRole("menu")).not.toHaveAttribute("data-lufia-mode");
      view.unmount();
      // A theme element that declares its own mode passes that mode on.
      const own = document.createElement("div");
      own.setAttribute("data-lufia-theme", "b");
      own.setAttribute("data-lufia-mode", "dark");
      outer.append(own);
      render(<MoreActions label="More" items={items} />, { container: own });
      await user.click(screen.getByRole("button", { name: "More" }));
      expect(screen.getByRole("menu")).toHaveAttribute("data-lufia-mode", "dark");
      outer.remove();
    });
  });

  it("has no axe violations, closed and open", async () => {
    const { user, trigger, container } = setup();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(trigger);
    expect(await axe(container)).toHaveNoViolations();
  });

  describe("sheet presentation", () => {
    function setupSheet(presentation: "sheet" | "auto" = "sheet", list: readonly MoreActionItem[] = items) {
      withLayout();
      const user = userEvent.setup();
      const view = render(
        <>
          <button type="button">Before</button>
          <MoreActions label="More actions" items={list} presentation={presentation} />
        </>,
      );
      return { user, view, trigger: screen.getByRole("button", { name: "More actions" }) };
    }

    it("portals the menu to the body, over a backdrop, and makes the page behind inert", async () => {
      const { user, view, trigger } = setupSheet();
      await user.click(trigger);
      const menu = screen.getByRole("menu", { name: "More actions" });
      expect(view.container.contains(menu)).toBe(false);
      expect(document.body.contains(menu)).toBe(true);
      expect(view.container).toHaveAttribute("inert");
      expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    });

    it("closes on Escape and returns focus to the trigger, leaving the page live", async () => {
      const { user, view, trigger } = setupSheet();
      await user.click(trigger);
      await user.keyboard("{Escape}");
      // Focus and the page are back at once; the sheet itself is gone on the next frame (no stylesheet, so no exit to wait for).
      expect(trigger).toHaveFocus();
      expect(view.container).not.toHaveAttribute("inert");
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    });

    describe.each([
      ["Enter", "{Enter}"],
      ["Space", " "],
    ])("opened with %s from a dialog footer", (_name, key) => {
      it("opens, keeps the sheet open, focuses the first item and Escape returns focus to the trigger", async () => {
        withLayout();
        const dialogMock = mockDialog();
        const select = vi.fn();
        const user = userEvent.setup();
        const view = render(
          <Modal
            open
            renderAs="dialog"
            onClose={() => {}}
            title="Edit"
            footer={
              <MoreActions
                label="More actions"
                presentation="sheet"
                items={[
                  { key: "dup", label: "Duplicate", onSelect: select },
                  { key: "exp", label: "Export" },
                ]}
              />
            }
          >
            <p>Body</p>
          </Modal>,
        );
        const trigger = screen.getByRole("button", { name: "More actions" });
        trigger.focus();
        await user.keyboard(key);
        const menu = screen.getByRole("menu", { name: "More actions" });
        expect(menu).toBeVisible();
        // A native dialog makes everything outside it inert, so the sheet must live inside it.
        expect(menu.closest("dialog")).not.toBeNull();
        expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
        // The key that opened the sheet must not also activate the item that took focus.
        expect(select).not.toHaveBeenCalled();
        await user.keyboard("{Escape}");
        expect(trigger).toHaveFocus();
        await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
        view.unmount();
        dialogMock.restore();
      });
    });

    it("closes on a tap on the backdrop but not on a press on the sheet", async () => {
      const { user, trigger } = setupSheet();
      await user.click(trigger);
      await user.click(screen.getByRole("menuitem", { name: "Archive" }));
      expect(screen.getByRole("menu")).toBeInTheDocument();
      const backdrop = document.body.querySelector<HTMLElement>('[aria-hidden="true"][class*="backdrop"]')!;
      await user.click(backdrop);
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(trigger).toHaveFocus();
    });

    describe("swipe to dismiss", () => {
      const zone = () => document.body.querySelector<HTMLElement>('[data-lufia-part="sheet"] [data-swipe]')!;
      const sheet = () => document.body.querySelector<HTMLElement>('[data-lufia-part="sheet"]');
      const drag = (to: number) => {
        fireEvent.pointerDown(zone(), { pointerId: 1, clientY: 100, button: 0, pointerType: "touch" });
        fireEvent.pointerMove(zone(), { pointerId: 1, clientY: 100 + to, pointerType: "touch" });
        return () => fireEvent.pointerUp(zone(), { pointerId: 1, clientY: 100 + to, pointerType: "touch" });
      };

      it("marks the sheet as the drag panel and puts the heading in the drag zone", async () => {
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        expect(sheet()).toHaveAttribute("data-sheet-panel");
        expect(zone()).toHaveTextContent("More actions");
        expect(zone().contains(screen.getByRole("menu"))).toBe(false);
      });

      it("closes like a backdrop tap, with focus back on the trigger, after a long drag", async () => {
        mockReducedMotion(true);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        const release = drag(200);
        expect(sheet()).toHaveAttribute("data-dragging", "true");
        expect(sheet()!.style.getPropertyValue("--lufia-sheet-drag")).toBe("200px");
        act(() => release());
        expect(trigger).toHaveFocus();
        await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      });

      it("springs back after a short drag and ignores a tap", async () => {
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        act(() => drag(20)());
        expect(screen.getByRole("menu")).toBeInTheDocument();
        expect(sheet()).not.toHaveAttribute("data-dragging");
        expect(sheet()!.style.getPropertyValue("--lufia-sheet-drag")).toBe("0px");
        fireEvent.pointerDown(zone(), { pointerId: 2, clientY: 100, button: 0, pointerType: "touch" });
        fireEvent.pointerUp(zone(), { pointerId: 2, clientY: 100, pointerType: "touch" });
        expect(screen.getByRole("menu")).toBeInTheDocument();
      });
    });

    it("keeps Tab inside the sheet", async () => {
      const { user, trigger } = setupSheet();
      await user.click(trigger);
      await user.keyboard("{Tab}");
      expect(screen.getByRole("menuitem", { name: /Export/ })).toHaveFocus();
      await user.keyboard("{Shift>}{Tab}{/Shift}{Shift>}{Tab}{/Shift}");
      expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
      expect(screen.getByRole("menu")).toBeInTheDocument();
    });

    it("runs the chosen action after the sheet has closed and focus is back on the trigger", async () => {
      const { user, trigger } = setupSheet();
      let focusedAtCall: Element | null = null;
      onSelect.mockImplementation(() => {
        focusedAtCall = document.activeElement;
      });
      await user.click(trigger);
      await user.click(screen.getByRole("menuitem", { name: "Duplicate" }));
      expect(onSelect).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(focusedAtCall).toBe(trigger);
      onSelect.mockReset();
    });

    describe("exit", () => {
      afterEach(() => vi.unstubAllGlobals());

      const withExitAnimation = () => stubExitAnimation("sheet-out");
      const layer = () => document.body.querySelector<HTMLElement>('[data-lufia-part="layer"]');
      const sheetElement = () => document.body.querySelector<HTMLElement>('[data-lufia-part="sheet"]');

      it("keeps the sheet mounted, inert and click-through while it animates out, with focus and the page already back", async () => {
        mockReducedMotion(false);
        const { user, view, trigger } = setupSheet();
        await user.click(trigger);
        const sheet = sheetElement()!;
        withExitAnimation();
        await user.keyboard("{Escape}");
        expect(layer()).toBe(sheet.parentElement);
        expect(layer()).toHaveAttribute("data-state", "closed");
        expect(layer()).toHaveAttribute("inert");
        expect(trigger).toHaveFocus();
        expect(view.container).not.toHaveAttribute("inert");
        act(() => endAnimation(sheet));
        expect(layer()).toBeNull();
        expect(sheet).not.toBeInTheDocument();
      });

      it("ignores an animationend that bubbles from inside the sheet", async () => {
        mockReducedMotion(false);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        withExitAnimation();
        await user.keyboard("{Escape}");
        act(() => endAnimation(screen.getByRole("menu", { hidden: true })));
        expect(layer()).not.toBeNull();
      });

      it("removes the sheet by a timeout when animationend never arrives", async () => {
        mockReducedMotion(false);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        withExitAnimation();
        await user.keyboard("{Escape}");
        expect(layer()).not.toBeNull();
        await waitFor(() => expect(layer()).toBeNull(), { timeout: 1000 });
      });

      it("goes straight back to open when it is opened again during the exit", async () => {
        mockReducedMotion(false);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        const sheet = sheetElement()!;
        withExitAnimation();
        await user.keyboard("{Escape}");
        await user.click(trigger);
        expect(layer()).toHaveAttribute("data-state", "open");
        expect(layer()).not.toHaveAttribute("inert");
        expect(sheetElement()).toBe(sheet);
        act(() => endAnimation(sheet));
        expect(layer()).not.toBeNull();
        expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
      });

      it("still closes on Escape and on the backdrop that the open sheet had, and never leaves a layer behind", async () => {
        mockReducedMotion(false);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        withExitAnimation();
        await user.click(
          document.body.querySelector<HTMLElement>('[aria-hidden="true"][class*="backdrop"]')!,
        );
        expect(layer()).toHaveAttribute("data-state", "closed");
        act(() => endAnimation(sheetElement()!));
        expect(layer()).toBeNull();
        expect(trigger).toHaveFocus();
      });

      it("is removed at once under reduced motion", async () => {
        mockReducedMotion(true);
        const { user, trigger } = setupSheet();
        await user.click(trigger);
        await user.keyboard("{Escape}");
        expect(layer()).toBeNull();
        expect(trigger).toHaveFocus();
      });

      it("leaves with the exit duration and easing, the reverse of its entrance, and takes no pointer", () => {
        const css = readFileSync("src/components/MoreActions/MoreActions.module.css", "utf8");
        expect(css).toMatch(/\.layer\[data-state="closed"\] \{\s*pointer-events: none;/);
        for (const part of ["backdrop", "sheet"]) {
          expect(css).toMatch(
            new RegExp(
              `\\.layer\\[data-state="closed"\\] \\.${part} \\{\\s*animation: [\\w-]+ var\\(--lufia-motion-duration-exit\\) var\\(--lufia-motion-easing-in\\) both;`,
            ),
          );
        }
        expect(css).toMatch(/@keyframes sheet-out \{\s*to \{\s*transform: translateY\(100%\);/);
        expect(css).toMatch(/@keyframes sheet-fade-out \{\s*to \{\s*opacity: 0;/);
      });
    });

    it("keeps the case of the sheet title: an identifier is not upper-cased", async () => {
      const css = readFileSync("src/components/MoreActions/MoreActions.module.css", "utf8");
      const rule = css.match(/\n\.heading \{([^}]*)\}/)![1]!;
      expect(rule).not.toMatch(/text-transform: uppercase/);
      expect(rule).toContain("text-transform: none;");
      const { user, trigger } = setupSheet();
      await user.click(trigger);
      expect(document.querySelector('[data-lufia-part="sheet"]')!.textContent).toContain("More actions");
    });

    it("gives every item a leading slot when only some have an icon", async () => {
      const { user, trigger } = setupSheet("sheet", [
        { key: "a", label: "With", icon: <svg /> },
        { key: "b", label: "Without" },
      ]);
      await user.click(trigger);
      expect(
        screen.getByRole("menuitem", { name: "Without" }).querySelectorAll('[aria-hidden="true"]'),
      ).toHaveLength(1);
    });

    it("adds no leading slot when no item has an icon", async () => {
      const { user, trigger } = setupSheet("sheet", [{ key: "a", label: "Plain" }]);
      await user.click(trigger);
      expect(
        screen.getByRole("menuitem", { name: "Plain" }).querySelectorAll('[aria-hidden="true"]'),
      ).toHaveLength(0);
    });

    it('"auto" is a popover on a wide page and a sheet on a narrow one', async () => {
      const match = (matches: boolean) =>
        vi.stubGlobal("matchMedia", (query: string) => ({
          matches,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }));
      match(false);
      const wide = setupSheet("auto");
      await wide.user.click(wide.trigger);
      expect(screen.getByRole("menu").closest('[data-lufia-part="layer"]')).toBeNull();
      wide.view.unmount();
      match(true);
      const narrow = setupSheet("auto");
      await narrow.user.click(narrow.trigger);
      expect(narrow.view.container.contains(screen.getByRole("menu"))).toBe(false);
      vi.unstubAllGlobals();
    });

    it("moves focus to the first item with defaultOpen, so the keys work", async () => {
      withLayout();
      render(<MoreActions label="More actions" items={items} presentation="sheet" defaultOpen />);
      expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      expect(screen.getByRole("menuitem", { name: /Export/ })).toHaveFocus();
    });

    it("renders on the server without touching the document", () => {
      const html = renderToString(
        <MoreActions label="More actions" items={items} presentation="sheet" defaultOpen />,
      );
      expect(html).toContain("More actions");
    });

    it("moves focus into the new presentation when the breakpoint is crossed while open", async () => {
      withLayout();
      let narrow = true;
      const listeners = new Set<() => void>();
      vi.stubGlobal("matchMedia", (query: string) => ({
        get matches() {
          return narrow;
        },
        media: query,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      }));
      const user = userEvent.setup();
      const view = render(<MoreActions label="More actions" items={items} presentation="auto" />);
      await user.click(screen.getByRole("button", { name: "More actions" }));
      expect(view.container.contains(screen.getByRole("menu"))).toBe(false);
      await user.keyboard("{ArrowDown}");
      narrow = false;
      act(() => listeners.forEach((fn) => fn()));
      expect(screen.getByRole("menu").closest('[data-lufia-part="layer"]')).toBeNull();
      expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
      vi.unstubAllGlobals();
    });

    it("has no axe violations while open", async () => {
      const { user, trigger } = setupSheet();
      await user.click(trigger);
      // The sheet is a body-level overlay, outside any landmark by design: the page-level `region` rule does not apply to it.
      const noRegion = configureAxe({
        rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
      });
      expect(await noRegion(document.body)).toHaveNoViolations();
    });
  });

  describe("hydration with defaultOpen", () => {
    async function hydrate(presentation: "popover" | "sheet") {
      withLayout();
      const element = (
        <MoreActions label="More actions" items={items} presentation={presentation} defaultOpen />
      );
      const host = document.createElement("div");
      document.body.append(host);
      host.innerHTML = renderToString(element);
      let root!: ReturnType<typeof hydrateRoot>;
      await act(async () => {
        root = hydrateRoot(host, element);
      });
      return () => {
        act(() => root.unmount());
        host.remove();
      };
    }

    it("leaves focus alone for a popover", async () => {
      const cleanup = await hydrate("popover");
      expect(screen.getByRole("menu")).toBeInTheDocument();
      expect(document.activeElement?.getAttribute("role")).not.toBe("menuitem");
      cleanup();
    });

    it("moves focus to the first item for a sheet", async () => {
      const cleanup = await hydrate("sheet");
      expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
      cleanup();
    });
  });

  describe("opening a dialog from an item", () => {
    /** The dialog is owned by the caller, outside the menu, so it stays mounted after the menu closes. */
    function WithDialog({ presentation }: { presentation: "popover" | "sheet" }) {
      const [open, setOpen] = useState(false);
      return (
        <>
          <MoreActions
            label="More actions"
            presentation={presentation}
            items={[{ key: "rename", label: "Rename", onSelect: () => setOpen(true) }]}
          />
          <Modal open={open} onClose={() => setOpen(false)} title="Rename record">
            <p>Pick a new name.</p>
          </Modal>
        </>
      );
    }

    it.each(["popover", "sheet"] as const)(
      "moves focus into the dialog and back to the trigger when it closes (%s)",
      async (presentation) => {
        withLayout();
        const user = userEvent.setup();
        render(<WithDialog presentation={presentation} />);
        const trigger = screen.getByRole("button", { name: "More actions" });

        await user.click(trigger);
        await user.click(screen.getByRole("menuitem", { name: "Rename" }));
        const dialog = await screen.findByRole("dialog", { name: "Rename record" });
        await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
        expect(dialog).toContainElement(document.activeElement as HTMLElement);

        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(trigger).toHaveFocus();
      },
    );
  });

  it("renders item data attributes on the menuitem, button or link, without overriding its role", async () => {
    const { user, trigger } = setup([
      { key: "a", label: "Export", attributes: { "data-tour": "export" } },
      { key: "b", label: "Docs", href: "/docs", attributes: { "data-tour": "docs", "data-x": "1" } },
    ]);
    await user.click(trigger);
    expect(screen.getByRole("menuitem", { name: "Export" })).toHaveAttribute("data-tour", "export");
    const link = screen.getByRole("menuitem", { name: "Docs" });
    expect(link).toHaveAttribute("data-tour", "docs");
    expect(link).toHaveAttribute("data-x", "1");
  });

  it("lists the tour anchors of its items on the root while closed, and lets the host replace the list", () => {
    const items: MoreActionItem[] = [
      { key: "a", label: "Export", attributes: { "data-tour": "export" } },
      { key: "b", label: "Docs", attributes: { "data-x": "1" } },
      { key: "c", label: "Archive", attributes: { "data-tour": "archive" } },
    ];
    const { container, rerender } = render(<MoreActions label="More" items={items} />);
    expect(container.firstElementChild).toHaveAttribute("data-tour-menu-targets", "export archive");
    rerender(<MoreActions label="More" items={[{ key: "b", label: "Docs" }]} />);
    expect(container.firstElementChild).not.toHaveAttribute("data-tour-menu-targets");
    rerender(<MoreActions label="More" items={items} data-tour-menu-targets="own" />);
    expect(container.firstElementChild).toHaveAttribute("data-tour-menu-targets", "own");
  });

  it("marks the narrow-only scope on the root and entries, viewport by default", async () => {
    // Narrow, so the all-narrow-only root is laid out (a hidden root cannot be opened).
    vi.restoreAllMocks();
    withLayout({ narrow: true });
    const user = userEvent.setup();
    const { container } = render(
      <MoreActions label="More actions" items={[{ key: "a", label: "Export", narrowOnly: true }]} />,
    );
    const trigger = screen.getByRole("button", { name: "More actions" });
    expect(container.querySelector("[data-narrow-scope]")).toHaveAttribute("data-narrow-scope", "viewport");
    await user.click(trigger);
    expect(screen.getByRole("menuitem", { name: "Export" }).closest("li")).toHaveAttribute(
      "data-narrow-scope",
      "viewport",
    );
  });
});

describe("MoreActions without a layout engine", () => {
  // A test DOM has no layout: every getClientRects() is empty. The menu must still open and stay open, with no mocks.
  const list: MoreActionItem[] = [
    { key: "a", label: "Alpha", onSelect },
    { key: "b", label: "Beta" },
  ];

  beforeEach(() => onSelect.mockClear());

  it("opens by click and stays open, with its items reachable by role", async () => {
    const user = userEvent.setup();
    render(<MoreActions label="More" items={list} />);
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menu", { name: "More" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Alpha" })).toBeInTheDocument();
  });

  it("opens by keyboard", async () => {
    const user = userEvent.setup();
    render(<MoreActions label="More" items={list} />);
    screen.getByRole("button", { name: "More" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu", { name: "More" })).toBeInTheDocument();
  });

  it("selects an item: onSelect runs, the menu closes and focus is back on the trigger", async () => {
    const user = userEvent.setup();
    render(<MoreActions label="More" items={list} />);
    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("menuitem", { name: "Alpha" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More" })).toHaveFocus();
  });

  // Escape and a press outside need layout even before this change: `useDismiss` ignores a copy with no boxes.
});
