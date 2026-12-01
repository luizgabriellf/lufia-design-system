import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { axe } from "../../test/axe";
import { MoreActions } from "../MoreActions";
import {
  TourProvider,
  TourStartButton,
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

type HarnessProps = Partial<Omit<TourProviderProps, "children">> & { initial?: string; log?: string[] };

/** A host with a fake router: `navigate` swaps the page the way a router would. */
function Harness({ initial = "/home", log = [], ...props }: HarnessProps) {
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

  it("steps with the arrow keys from the page and from the card", async () => {
    const user = userEvent.setup();
    render(<Harness initial="/board" />);
    await user.click(screen.getByRole("button", { name: "Show me how" }));
    await card();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(1));
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(seen.current?.active?.stepIndex).toBe(0));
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
    const user = userEvent.setup();
    const log: string[] = [];
    render(<Harness initial="/en/board" log={log} normalizePath={(path) => path.replace(/^\/en/, "")} />);
    await user.click(screen.getByRole("button", { name: "Show me the board" }));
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
