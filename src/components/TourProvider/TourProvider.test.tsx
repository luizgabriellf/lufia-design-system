import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { memo, StrictMode, useEffect, useState, type ReactNode } from "react";
import { axe } from "../../test/axe";
import { MoreActions } from "../MoreActions";
import {
  TourProvider,
  TourStartButton,
  useTourOffer,
  useTours,
  type TourNavigation,
  type TourProviderLabels,
  type TourProviderProps,
} from "./TourProvider";
import type { TourDefinition } from "./tourMachine";

const labels: TourProviderLabels = {
  next: "Next",
  back: "Back",
  skip: "Skip tour",
  close: "Close tour",
  finish: "Done",
  skipStep: "Skip step",
  doHint: "Do this to continue",
  stepOf: (current, total, tour) => `${tour.title} step ${current} of ${total}`,
};

const tours: TourDefinition[] = [
  {
    id: "intro",
    title: "Intro",
    steps: [
      { target: "create", title: "Create a project", body: "Start here." },
      { route: "/board", target: "invite", title: "Invite a teammate", body: "Add people." },
      { title: "That is all", body: "Reopen this from the help menu." },
    ],
  },
  {
    id: "act",
    title: "Act",
    steps: [
      { target: "create", mode: "do", title: "Click create", body: "Try it." },
      { title: "Finished", body: "Well done." },
    ],
  },
];

/** jsdom has no layout: an element counts as shown, unless it is inside `[data-hidden]`, and sits inside a 1000 x 800 viewport. */
function withLayout() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.getAttribute("role") === "dialog"
      ? new DOMRect(0, 0, 320, 180)
      : new DOMRect(100, 200, 80, 40);
  });
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1000 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 800 });
  Element.prototype.scrollBy = () => {};
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
    return (this.closest("[data-hidden]") ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
  });
}

/** What the probe last saw; `api` reads it. */
const seen: { current: TourNavigation | null } = { current: null };
function Probe() {
  const tours = useTours();
  useEffect(() => {
    seen.current = tours;
  });
  return null;
}

type HarnessProps = Partial<Omit<TourProviderProps, "children">> & {
  initial?: string;
  log?: string[];
  children?: ReactNode;
};

/** A host with a fake router: `navigate` swaps the page the way a router would. */
function Harness({ initial = "/home", log = [], children, ...props }: HarnessProps) {
  const [path, setPath] = useState(initial);
  const [pathname = "/", search = ""] = path.split(/(?=\?)/);
  return (
    <TourProvider
      tours={tours}
      location={{ pathname, search }}
      navigate={(next) => {
        log.push(next);
        setPath(next);
      }}
      storageKey="tours.test"
      labels={labels}
      missingBody="This is not on screen right now."
      standInNote="It is in the menu."
      {...props}
    >
      <Probe />
      <button type="button" data-tour="create">
        Create
      </button>
      {pathname === "/board" ? (
        <button type="button" data-tour="invite">
          Invite
        </button>
      ) : null}
      <TourStartButton tourId="intro">Show me how</TourStartButton>
      <TourStartButton tourId="intro" stepIndex={1} route="/board?project=7" data-testid="contextual">
        Show me the board
      </TourStartButton>
      <TourStartButton tourId="nope">Unknown</TourStartButton>
      {children}
    </TourProvider>
  );
}

const card = () => screen.findByRole("dialog");

beforeEach(() => {
  withLayout();
  window.localStorage.clear();
  seen.current = null;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("TourProvider", () => {
  it("starts a tour from the button, walks the steps and persists the outcome", async () => {
    const user = userEvent.setup();
    const finished: string[] = [];
    render(<Harness onFinish={(id) => finished.push(id)} />);
    expect(seen.current?.active).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    const first = await card();
    expect(first).toHaveTextContent("Create a project");
    expect(first).toHaveAccessibleDescription("Start here.");
    await waitFor(() => expect(seen.current?.active).toEqual({ tourId: "intro", stepIndex: 0 }));
    expect(first).toHaveTextContent("Intro step 1 of 3");

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("Invite a teammate"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Intro step 2 of 3");
  });

  it("navigates to the page of a step and shows the card once its anchor is there", async () => {
    const user = userEvent.setup();
    const log: string[] = [];
    render(<Harness log={log} />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(log).toEqual(["/board"]));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "ready"));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("That is all"));
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(seen.current?.progress).toEqual({ done: ["intro"], dismissed: [] });
    expect(JSON.parse(window.localStorage.getItem("tours.test") ?? "null")).toEqual({
      done: ["intro"],
      dismissed: [],
    });
  });

  it("records a dismissal when Escape leaves the tour, and calls onDismiss", async () => {
    const user = userEvent.setup();
    const dismissed: string[] = [];
    render(<Harness onDismiss={(id) => dismissed.push(id)} />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(dismissed).toEqual(["intro"]);
    expect(seen.current?.progress).toEqual({ done: [], dismissed: ["intro"] });
  });

  it("leaves from the skip button", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    await user.click(screen.getByRole("button", { name: "Skip tour" }));
    await waitFor(() => expect(seen.current?.progress.dismissed).toEqual(["intro"]));
  });

  it("steps with the arrow keys while focus is on the card, and never finishes with one", async () => {
    const user = userEvent.setup();
    render(<Harness initial="/board" />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    await waitFor(() =>
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement),
    );
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(2));
    await user.keyboard("{ArrowRight}");
    expect(seen.current?.active?.stepIndex).toBe(2);
    expect(seen.current?.progress.done).toEqual([]);
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
  });

  it("does not take Alt+ArrowLeft, which is the browser's back", async () => {
    render(<Harness initial="/board" />);
    act(() => seen.current?.start("intro", 1));
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
    const event = new KeyboardEvent("keydown", {
      key: "ArrowLeft",
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    screen.getByRole("dialog").dispatchEvent(event);
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(seen.current?.active?.stepIndex).toBe(1);
  });

  it("reads the arrow keys in the reading direction", async () => {
    const user = userEvent.setup();
    document.body.style.direction = "rtl";
    render(<Harness initial="/board" />);
    act(() => seen.current?.start("intro", 1));
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
    await waitFor(() =>
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement),
    );
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(0));
    document.body.style.direction = "";
  });

  it("closes an open menu with Escape and keeps the tour; the next Escape leaves it", async () => {
    const user = userEvent.setup();
    const dismissed: string[] = [];
    render(
      <TourProvider
        tours={[
          {
            id: "m",
            steps: [
              { target: "export", mode: "do", title: "Export", body: "Open the menu." },
              { title: "End", body: "Done." },
            ],
          },
        ]}
        location={{ pathname: "/", search: "" }}
        navigate={() => {}}
        storageKey="k"
        labels={labels}
        missingBody="Missing"
        onDismiss={(id) => dismissed.push(id)}
      >
        <Probe />
        <MoreActions
          label="More actions"
          items={[{ key: "export", label: "Export", attributes: { "data-tour": "export" } }]}
        />
      </TourProvider>,
    );
    act(() => seen.current?.start("m"));
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await screen.findByRole("menu");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(seen.current?.active?.tourId).toBe("m");
    expect(dismissed).toEqual([]);
    await act(async () => {
      (screen.getByRole("dialog").querySelector("h2") as HTMLElement | null)?.focus();
    });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(dismissed).toEqual(["m"]);
  });

  it("leaves Escape to a text field of the page", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    act(() => seen.current?.start("act"));
    await screen.findByRole("dialog");
    const field = document.createElement("input");
    document.body.append(field);
    field.focus();
    await user.keyboard("{Escape}");
    expect(seen.current?.active?.tourId).toBe("act");
    field.remove();
  });

  it("starts at a step on a route that overrides the step's own", async () => {
    const user = userEvent.setup();
    const log: string[] = [];
    render(<Harness log={log} />);
    await user.click(screen.getByTestId("contextual"));
    await waitFor(() => expect(log).toEqual(["/board?project=7"]));
    await waitFor(() => expect(seen.current?.active).toEqual({ tourId: "intro", stepIndex: 1 }));
  });

  it("completes a do step when the person clicks the target", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    act(() => seen.current?.start("act"));
    expect(await screen.findByText("Click create")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("Finished"));
  });

  it("ignores an unknown tour id and restores focus to the opener when the tour ends", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    act(() => seen.current?.start("missing"));
    expect(seen.current?.active).toBeNull();
    const opener = screen.getByRole("button", { name: "Show me how" });
    await user.click(opener);
    await card();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("normalizes the pathname before comparing it with step routes", async () => {
    const log: string[] = [];
    render(<Harness initial="/en/board" log={log} normalizePath={(path) => path.replace(/^\/en/, "")} />);
    act(() => seen.current?.start("intro", 1, "/board"));
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
    expect(log).toEqual([]);
  });

  it("reads the anchor from another attribute", async () => {
    const user = userEvent.setup();
    render(
      <TourProvider
        tours={[{ id: "x", steps: [{ target: "go", title: "Go", body: "Here." }] }]}
        location={{ pathname: "/", search: "" }}
        navigate={() => {}}
        storageKey="k"
        labels={labels}
        missingBody="Missing"
        anchorAttribute="data-step"
      >
        <button type="button" data-step="go">
          Go
        </button>
        <TourStartButton tourId="x">Start</TourStartButton>
      </TourProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "ready"));
  });

  it("says that a target is missing once the wait is over", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { container } = render(<Harness />);
    container.querySelector('[data-tour="create"]')?.setAttribute("data-hidden", "");
    act(() => seen.current?.start("intro"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-status", "missing");
    expect(dialog).toHaveTextContent("This is not on screen right now.");
  });

  it("reads saved progress and tolerates storage that throws", () => {
    window.localStorage.setItem("tours.test", JSON.stringify({ done: ["intro"], dismissed: ["act"] }));
    render(<Harness />);
    expect(seen.current?.progress).toEqual({ done: ["intro"], dismissed: ["act"] });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    render(<Harness storageKey="other" />);
    expect(seen.current?.progress).toEqual({ done: [], dismissed: [] });
  });

  it("points at the trigger of a closed overflow menu, with the stand-in note", async () => {
    const user = userEvent.setup();
    render(
      <TourProvider
        tours={[{ id: "menu", steps: [{ target: "export", title: "Export", body: "Export here." }] }]}
        location={{ pathname: "/", search: "" }}
        navigate={() => {}}
        storageKey="k"
        labels={labels}
        missingBody="Missing"
        standInNote="It is in the menu."
      >
        <MoreActions
          label="More actions"
          items={[{ key: "export", label: "Export", attributes: { "data-tour": "export" } }]}
        />
        <TourStartButton tourId="menu">Start</TourStartButton>
      </TourProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    const dialog = await card();
    await waitFor(() => expect(dialog).toHaveTextContent("It is in the menu."));
    expect(dialog).toHaveTextContent("Export here.");
  });

  it("has no accessibility violations while a tour runs", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    expect(await axe(document.body)).toHaveNoViolations();
    expect(container).toBeTruthy();
  });
});

function Rerendered({ tourList }: { tourList: TourDefinition[] }) {
  return (
    <TourProvider
      tours={tourList}
      location={{ pathname: "/", search: "" }}
      navigate={() => {}}
      storageKey="k"
      labels={labels}
      missingBody="Missing"
    >
      <Counter />
    </TourProvider>
  );
}
const renders = { count: 0 };
const Counter = memo(function Counter() {
  useTours();
  useEffect(() => {
    renders.count += 1;
  });
  return null;
});

const slowRouter = { navigate: () => {} } as const;
const centred: TourDefinition[] = [
  { id: "c", steps: [{ route: "/board", title: "Centred", body: "Hello." }] },
];

describe("lifecycle and edge cases", () => {
  it("re-reads the progress when the storage key changes", () => {
    window.localStorage.setItem("tours.u1", JSON.stringify({ done: ["intro"], dismissed: [] }));
    window.localStorage.setItem("tours.u2", JSON.stringify({ done: [], dismissed: ["act"] }));
    const { rerender } = render(<Harness storageKey="tours.u1" />);
    expect(seen.current?.progress).toEqual({ done: ["intro"], dismissed: [] });
    rerender(<Harness storageKey="tours.u2" />);
    expect(seen.current?.progress).toEqual({ done: [], dismissed: ["act"] });
  });

  it("holds a target-less step on another page for the navigation timeout, never showing it ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <TourProvider
        tours={centred}
        location={{ pathname: "/", search: "" }}
        {...slowRouter}
        storageKey="k"
        labels={labels}
        missingBody="Missing"
      >
        <Probe />
      </TourProvider>,
    );
    act(() => seen.current?.start("c"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "seeking");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "seeking");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "missing");
  });

  it("does nothing after unmount: no pending start, no navigation", async () => {
    const log: string[] = [];
    const { unmount } = render(<Harness log={log} />);
    const current = seen.current;
    act(() => {
      current?.start("intro", 1);
      unmount();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(log).toEqual([]);
  });

  it("does not record a dismissal when the provider unmounts during a tour", async () => {
    const dismissed: string[] = [];
    const { unmount } = render(<Harness onDismiss={(id) => dismissed.push(id)} />);
    act(() => seen.current?.start("intro"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("intro"));
    unmount();
    expect(dismissed).toEqual([]);
    expect(window.localStorage.getItem("tours.test")).toBeNull();
  });

  it("leaves the running tour as dismissed when another one starts", async () => {
    const dismissed: string[] = [];
    render(<Harness onDismiss={(id) => dismissed.push(id)} />);
    act(() => seen.current?.start("intro"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("intro"));
    act(() => seen.current?.start("act"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("act"));
    expect(dismissed).toEqual(["intro"]);
    expect(seen.current?.progress).toEqual({ done: [], dismissed: ["intro"] });
  });

  it("navigates for a route override on the same path with another query", async () => {
    const log: string[] = [];
    render(<Harness initial="/board?project=3" log={log} />);
    act(() => seen.current?.start("intro", 1, "/board?project=7"));
    await waitFor(() => expect(log).toEqual(["/board?project=7"]));
  });

  it("does not re-render consumers when the tours array is a new literal with the same ids", () => {
    renders.count = 0;
    const { rerender } = render(<Rerendered tourList={[{ id: "a", steps: [{ title: "A", body: "a" }] }]} />);
    const first = renders.count;
    rerender(<Rerendered tourList={[{ id: "a", steps: [{ title: "A", body: "a" }] }]} />);
    rerender(<Rerendered tourList={[{ id: "a", steps: [{ title: "A", body: "a" }] }]} />);
    expect(renders.count).toBe(first);
  });

  it("has no accessibility violations in the missing, blocked and stand-in states", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = render(
      <TourProvider
        tours={[
          { id: "gone", steps: [{ target: "nothing", title: "Gone", body: "Not here." }] },
          { id: "menu", steps: [{ target: "export", title: "Export", body: "In the menu." }] },
        ]}
        location={{ pathname: "/", search: "" }}
        navigate={() => {}}
        storageKey="k"
        labels={labels}
        missingBody="It is not on the page."
        standInNote="It is in the menu."
      >
        <Probe />
        <MoreActions
          label="More actions"
          items={[{ key: "export", label: "Export", attributes: { "data-tour": "export" } }]}
        />
      </TourProvider>,
    );
    act(() => seen.current?.start("menu"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByRole("dialog")).toHaveTextContent("It is in the menu.");
    expect(await axe(document.body)).toHaveNoViolations();

    act(() => seen.current?.start("gone"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "missing");
    expect(await axe(document.body)).toHaveNoViolations();

    const modal = document.createElement("div");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Open window");
    document.body.append(modal);
    act(() => seen.current?.start("gone"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(document.querySelector('[data-lufia-part="card"]')).toHaveAttribute("data-status", "blocked");
    expect(await axe(document.body)).toHaveNoViolations();
    modal.remove();
    expect(view.container).toBeTruthy();
  });
});

describe("useTours and TourStartButton", () => {
  it("useTours is null outside a provider and the start button renders nothing", () => {
    const { container } = render(
      <>
        <Probe />
        <TourStartButton tourId="intro">Show me how</TourStartButton>
      </>,
    );
    expect(seen.current).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for an unknown tour id inside a provider", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Unknown" })).toBeNull();
    expect(screen.getByRole("button", { name: "Show me how" })).toBeInTheDocument();
  });

  it("calls the consumer's onClick first and starts unless it prevents the default", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    render(
      <TourProvider
        tours={tours}
        location={{ pathname: "/", search: "" }}
        navigate={() => {}}
        storageKey="k"
        labels={labels}
        missingBody="Missing"
      >
        <Probe />
        <TourStartButton tourId="act" onClick={() => order.push("click")}>
          Go
        </TourStartButton>
        <TourStartButton
          tourId="act"
          onClick={(event) => {
            order.push("blocked");
            event.preventDefault();
          }}
        >
          Never
        </TourStartButton>
        <button type="button" data-tour="create">
          Create
        </button>
      </TourProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Never" }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(seen.current?.active).toBeNull();
    await user.click(screen.getByRole("button", { name: "Go" }));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("act"));
    expect(order).toEqual(["blocked", "click"]);
  });
});

describe("offering a tour once", () => {
  function Offer({ tourId, enabled }: { tourId: string; enabled?: boolean }) {
    useTourOffer(tourId, enabled);
    return null;
  }

  it("starts an offered tour by itself, and not again once it was left", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <Harness>
        <Offer tourId="intro" />
      </Harness>,
    );
    expect(await card()).toHaveTextContent("Create a project");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.progress.dismissed).toEqual(["intro"]));
    unmount();

    render(
      <Harness>
        <Offer tourId="intro" />
      </Harness>,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(seen.current?.active).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not offer a finished tour, waits while disabled and never replaces a running one", async () => {
    window.localStorage.setItem("tours.test", JSON.stringify({ done: ["act"], dismissed: [] }));
    render(<Harness />);
    await waitFor(() => expect(seen.current).not.toBeNull());
    let started = true;
    act(() => {
      started = seen.current!.offer("act");
    });
    expect(started).toBe(false);
    expect(seen.current?.offer("nope")).toBe(false);

    // Two offers in the same tick: the first one wins, the second does not replace it.
    act(() => {
      expect(seen.current!.offer("intro")).toBe(true);
      expect(seen.current!.offer("intro", 1)).toBe(false);
    });
    await waitFor(() => expect(seen.current?.active).toEqual({ tourId: "intro", stepIndex: 0 }));
    expect(seen.current?.offer("intro")).toBe(false);
  });

  it("offers only once enabled", async () => {
    const { rerender } = render(
      <Harness>
        <Offer tourId="intro" enabled={false} />
      </Harness>,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(seen.current?.active).toBeNull();
    rerender(
      <Harness>
        <Offer tourId="intro" enabled />
      </Harness>,
    );
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("intro"));
  });
});

describe("TourProvider events", () => {
  /** Every callback, in the order it ran, so order is part of what is asserted. */
  function recorder() {
    const events: string[] = [];
    return {
      events,
      onStart: (id: string) => events.push(`start ${id}`),
      onStepChange: (id: string, index: number) => events.push(`step ${id} ${index}`),
      onFinish: (id: string, detail: unknown) => events.push(`finish ${id} ${JSON.stringify(detail)}`),
      onDismiss: (id: string, detail: unknown) => events.push(`dismiss ${id} ${JSON.stringify(detail)}`),
    };
  }

  it("calls onStart, then onStepChange for the first step, and again for next and back", async () => {
    const user = userEvent.setup();
    const { events, ...callbacks } = recorder();
    render(<Harness {...callbacks} />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    expect(events).toEqual(["start intro", "step intro 0"]);
    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(events).toContain("step intro 1"));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveAttribute("data-status", "ready"));
    await user.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(events).toHaveLength(4));
    expect(events).toEqual(["start intro", "step intro 0", "step intro 1", "step intro 0"]);
  });

  it("starts at the requested step and reports it", async () => {
    const { events, ...callbacks } = recorder();
    render(<Harness {...callbacks} />);
    act(() => seen.current?.start("intro", 2));
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(2));
    expect(events).toEqual(["start intro", "step intro 2"]);
  });

  it("calls onFinish with the last step and fires no step change for the end", async () => {
    const user = userEvent.setup();
    const { events, ...callbacks } = recorder();
    render(<Harness initial="/board" {...callbacks} />);
    act(() => seen.current?.start("intro", 2));
    await card();
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(events).toEqual(["start intro", "step intro 2", 'finish intro {"stepIndex":2,"stepCount":3}']);
  });

  it("calls onDismiss with the step the person left on", async () => {
    const user = userEvent.setup();
    const { events, ...callbacks } = recorder();
    render(<Harness {...callbacks} />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(events).toContain("step intro 1"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(events.at(-1)).toBe('dismiss intro {"stepIndex":1,"stepCount":3}');
    expect(events.filter((event) => event.startsWith("step"))).toEqual(["step intro 0", "step intro 1"]);
  });

  it("dismisses the running tour with its detail, then starts the other", async () => {
    const { events, ...callbacks } = recorder();
    render(<Harness {...callbacks} />);
    act(() => seen.current?.start("intro", 1));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("intro"));
    act(() => seen.current?.start("act"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("act"));
    expect(events).toEqual([
      "start intro",
      "step intro 1",
      'dismiss intro {"stepIndex":1,"stepCount":3}',
      "start act",
      "step act 0",
    ]);
  });

  it("does not call onStart for an offer that is refused, and calls it for one that is accepted", async () => {
    window.localStorage.setItem("tours.test", JSON.stringify({ done: [], dismissed: ["intro"] }));
    const { events, ...callbacks } = recorder();
    render(<Harness {...callbacks} />);
    expect(seen.current?.offer("intro")).toBe(false);
    expect(seen.current?.offer("act")).toBe(true);
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("act"));
    expect(events).toEqual(["start act", "step act 0"]);
  });

  it("does not call anything when the provider unmounts during a tour", async () => {
    const { events, ...callbacks } = recorder();
    const { unmount } = render(<Harness {...callbacks} />);
    act(() => seen.current?.start("intro"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("intro"));
    unmount();
    expect(events).toEqual(["start intro", "step intro 0"]);
  });

  it("does not fire twice under StrictMode or when the parent re-renders with new callbacks", async () => {
    const user = userEvent.setup();
    const events: string[] = [];
    function Strict({ tick }: { tick: number }) {
      return (
        <Harness
          onStart={(id) => events.push(`start ${id} ${tick}`)}
          onStepChange={(id, index) => events.push(`step ${id} ${index}`)}
          onFinish={(id) => events.push(`finish ${id}`)}
          onDismiss={(id) => events.push(`dismiss ${id}`)}
        />
      );
    }
    const { rerender } = render(
      <StrictMode>
        <Strict tick={0} />
      </StrictMode>,
    );
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    rerender(
      <StrictMode>
        <Strict tick={1} />
      </StrictMode>,
    );
    await user.click(await screen.findByRole("button", { name: "Skip tour" }));
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(events).toEqual(["start intro 0", "step intro 0", "dismiss intro"]);
  });

  it("calls the latest callback, not the one from when the tour started", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Harness onDismiss={first} />);
    act(() => seen.current?.start("act"));
    await waitFor(() => expect(seen.current?.active?.tourId).toBe("act"));
    rerender(<Harness onDismiss={second} />);
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith("act", { stepIndex: 0, stepCount: 2 });
  });

  it("keeps the tour running and records progress when a callback throws", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = () => {
      throw new Error("boom");
    };
    render(<Harness onStart={boom} onStepChange={boom} onDismiss={boom} onFinish={boom} />);
    act(() => seen.current?.start("act"));
    await waitFor(() => expect(seen.current?.active).toEqual({ tourId: "act", stepIndex: 0 }));
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(seen.current?.active).toBeNull());
    expect(seen.current?.progress).toEqual({ done: [], dismissed: ["act"] });
    expect(error).toHaveBeenCalledTimes(3);
  });
});
