import {
  NAVIGATION_TIMEOUT_MS,
  pagePath,
  readTourProgress,
  recordTourOutcome,
  SEEK_TIMEOUT_MS,
  stepOnRoute,
  TourMachine,
  withStepRoute,
  type TourDefinition,
  type TourEnv,
} from "./tourMachine";

type Anchor = { id: string };

function setup(present: string[] = [], location = "/projects", normalizePath = (path: string) => path) {
  const anchors = new Set(present);
  const state = { location, time: 0, navigated: [] as string[], ended: [] as [string, boolean][] };
  const env: TourEnv<Anchor> = {
    findAnchor: (id) => (anchors.has(id) ? { id } : null),
    location: () => state.location,
    normalizePath,
    navigate: (route) => {
      state.navigated.push(route);
    },
    now: () => state.time,
  };
  const machine = new TourMachine(env, (id, completed) => state.ended.push([id, completed]));
  return {
    machine,
    anchors,
    state,
    status: () => machine.getSnapshot()?.status,
    index: () => machine.getSnapshot()?.index,
  };
}

const tour: TourDefinition = {
  id: "t",
  steps: [
    { route: "/projects/board", target: "a", title: "A", body: "a" },
    { target: "b", mode: "do", title: "B", body: "b" },
    { target: "c", mode: "do", until: { kind: "anchor", anchor: "d" }, title: "C", body: "c" },
    { target: "d", mode: "do", until: { kind: "url", pattern: /saved=1/ }, title: "D", body: "d" },
    { title: "Done", body: "centred" },
  ],
};

describe("TourMachine", () => {
  it("walks the steps with next and previous and records how the tour ended", () => {
    const { machine, state, status, index } = setup(["a", "b"], "/projects/board");
    machine.start(tour);
    expect(state.navigated).toEqual([]);
    expect(status()).toBe("ready");
    machine.next();
    expect(index()).toBe(1);
    machine.previous();
    expect(index()).toBe(0);
    machine.previous();
    expect(index()).toBe(0);
    machine.exit();
    expect(machine.getSnapshot()).toBeNull();
    expect(state.ended).toEqual([["t", false]]);
  });

  it("clamps the start step and ignores an empty tour", () => {
    const { machine, index } = setup(["a"], "/projects/board");
    machine.start({ id: "empty", steps: [] });
    expect(machine.getSnapshot()).toBeNull();
    machine.start(tour, 99);
    expect(index()).toBe(tour.steps.length - 1);
    machine.start(tour, -3);
    expect(index()).toBe(0);
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const { machine } = setup();
    const calls: number[] = [];
    const off = machine.subscribe(() => calls.push(1));
    machine.start(tour, 4);
    expect(calls.length).toBeGreaterThan(0);
    off();
    const before = calls.length;
    machine.exit();
    expect(calls).toHaveLength(before);
  });

  it("does nothing when next, previous, tick or clicked run with no tour", () => {
    const { machine } = setup();
    machine.next();
    machine.previous();
    machine.tick();
    machine.clicked(["a"]);
    machine.exit();
    expect(machine.getSnapshot()).toBeNull();
    expect(machine.step).toBeNull();
  });

  it("navigates to another page and waits longer for its anchor", () => {
    const { machine, anchors, state, status } = setup([], "/projects");
    machine.start(tour);
    expect(state.navigated).toEqual(["/projects/board"]);
    expect(status()).toBe("seeking");
    state.time = SEEK_TIMEOUT_MS + 1;
    machine.tick();
    expect(status()).toBe("seeking");
    state.location = "/projects/board";
    anchors.add("a");
    machine.tick();
    expect(status()).toBe("ready");
    expect(machine.getSnapshot()?.anchor).toEqual({ id: "a" });
  });

  it("ignores the previous page's anchors until the router arrives", () => {
    const { machine, state, status } = setup(["a"], "/projects");
    machine.start(tour);
    expect(status()).toBe("seeking");
    state.time = NAVIGATION_TIMEOUT_MS;
    machine.tick();
    expect(status()).toBe("missing");
    state.location = "/projects/board";
    machine.tick();
    expect(status()).toBe("ready");
  });

  it("explains a missing anchor instead of hanging, and lets the person skip it", () => {
    const { machine, state, status, index } = setup([], "/projects/board");
    machine.start(tour, 1);
    expect(status()).toBe("seeking");
    machine.next(); // a "do" step does not move on by next while its anchor can still appear
    expect(index()).toBe(1);
    state.time = SEEK_TIMEOUT_MS;
    machine.tick();
    expect(status()).toBe("missing");
    machine.next();
    expect(index()).toBe(2);
    expect(NAVIGATION_TIMEOUT_MS).toBeGreaterThan(SEEK_TIMEOUT_MS);
  });

  it("looks for an anchor again when it disappears", () => {
    const { machine, anchors, state, status } = setup(["a"], "/projects/board");
    machine.start(tour);
    anchors.delete("a");
    machine.tick();
    expect(status()).toBe("seeking");
    state.time = SEEK_TIMEOUT_MS;
    machine.tick();
    expect(status()).toBe("missing");
  });

  it("completes do steps on a click on the target, an anchor appearing and a URL", () => {
    const { machine, anchors, state, index } = setup(["b", "c"], "/projects/board");
    machine.start(tour, 1);
    machine.clicked(["other"]);
    expect(index()).toBe(1);
    machine.clicked(["b", "page"]);
    expect(index()).toBe(2);
    machine.tick();
    expect(index()).toBe(2);
    anchors.add("d");
    machine.tick();
    expect(index()).toBe(3);
    machine.clicked(["d"]); // a URL step ignores clicks
    expect(index()).toBe(3);
    state.location = "/projects/board?saved=1";
    machine.tick();
    expect(index()).toBe(4);
    expect(machine.getSnapshot()?.status).toBe("ready");
    machine.next();
    expect(machine.getSnapshot()).toBeNull();
    expect(state.ended).toEqual([["t", true]]);
  });

  it("ignores clicks on a read step", () => {
    const { machine, index } = setup(["a"], "/projects/board");
    machine.start(tour);
    machine.clicked(["a"]);
    expect(index()).toBe(0);
  });

  it("does not finish a URL step on a query left by an earlier save", () => {
    const { machine, anchors, state, index } = setup(["d"], "/projects/board?saved=1");
    machine.start(tour, 3);
    machine.tick();
    expect(index()).toBe(3); // the URL already matched when the step began
    state.location = "/projects/board?saved=1&x=1";
    machine.tick();
    expect(index()).toBe(4); // the page changed
    machine.start(tour, 3);
    machine.tick();
    expect(index()).toBe(3);
    anchors.delete("d"); // same URL again, but the step's own form is gone: the save went through
    machine.tick();
    expect(index()).toBe(4);
  });

  it("matches routes after normalizePath, without query or trailing slash", () => {
    const strip = (path: string) => path.replace(/^\/[a-z]{2}(?=\/)/, "");
    expect(pagePath("/projects/board/?x=1#top")).toBe("/projects/board");
    expect(pagePath("")).toBe("/");
    expect(pagePath("/en/projects/board", strip)).toBe("/projects/board");
    expect(stepOnRoute({ route: "/projects/board" }, "/en/projects/board/?x=1", strip)).toBe(true);
    expect(stepOnRoute({ route: "/projects/board" }, "/en/projects/board/settings", strip)).toBe(false);
    expect(stepOnRoute({}, "/anywhere")).toBe(true);
    const { machine, state } = setup([], "/en/projects/board", strip);
    machine.start(tour);
    expect(state.navigated).toEqual([]);
  });

  it("navigates again when the same page is open with another query (matchQuery)", () => {
    const step = { route: "/projects/list?q=alpha&view=a", matchQuery: true };
    expect(stepOnRoute(step, "/projects/list?view=a&q=alpha&x=1")).toBe(true);
    expect(stepOnRoute(step, "/projects/list?q=beta&view=a")).toBe(false);
    expect(stepOnRoute(step, "/projects/list")).toBe(false);
    expect(stepOnRoute({ route: step.route }, "/projects/list")).toBe(true);
    const contextual: TourDefinition = { id: "c", steps: [{ ...step, target: "a", title: "A", body: "a" }] };
    const { machine, state } = setup([], "/projects/list?q=beta&view=a");
    machine.start(contextual);
    expect(state.navigated).toEqual([step.route]);
  });

  it("replaces one step's route for a single run with withStepRoute", () => {
    const changed = withStepRoute(tour, 1, "/projects/7");
    expect(changed.steps[1]?.route).toBe("/projects/7");
    expect(changed.steps[0]).toBe(tour.steps[0]);
    expect(tour.steps[1]?.route).toBeUndefined();
    expect(changed.steps[1]?.matchQuery).toBe(true);
  });

  it("holds a step with no target on another page as seeking, with the navigation timeout", () => {
    const centred: TourDefinition = {
      id: "c",
      steps: [{ route: "/projects/board", title: "Hello", body: "Centred" }],
    };
    const { machine, state, status } = setup([], "/projects");
    const seen: (string | undefined)[] = [];
    machine.subscribe(() => seen.push(machine.getSnapshot()?.status));
    machine.start(centred);
    expect(seen).not.toContain("ready"); // never a centred card before the page is there
    expect(state.navigated).toEqual(["/projects/board"]);
    expect(status()).toBe("seeking"); // no centred card before the router arrives
    state.time = SEEK_TIMEOUT_MS + 1;
    machine.tick();
    expect(status()).toBe("seeking");
    state.location = "/projects/board";
    machine.tick();
    expect(status()).toBe("ready");
    state.location = "/projects";
    machine.tick(); // the page changed under it: it waits for the navigation again, not for an anchor
    expect(status()).toBe("seeking");
    state.time += SEEK_TIMEOUT_MS + 1;
    machine.tick();
    expect(status()).toBe("seeking");
    state.time += NAVIGATION_TIMEOUT_MS;
    machine.tick();
    expect(status()).toBe("missing");
  });

  it("matches a global or sticky URL pattern every time", () => {
    const global: TourDefinition = {
      id: "g",
      steps: [
        { target: "d", mode: "do", until: { kind: "url", pattern: /saved=1/g }, title: "D", body: "d" },
        { title: "End", body: "e" },
      ],
    };
    const { machine, state, index } = setup(["d"], "/projects");
    machine.start(global);
    state.location = "/projects?saved=1";
    machine.tick();
    expect(index()).toBe(1);
    machine.start(global);
    state.location = "/projects?saved=1&x=1";
    machine.tick();
    expect(index()).toBe(1);
  });
});

describe("tour progress storage", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    };
  };

  it("remembers done and dismissed tours per key", () => {
    const storage = memory();
    recordTourOutcome(storage, "k1", "a", false);
    expect(readTourProgress(storage, "k1")).toEqual({ done: [], dismissed: ["a"] });
    recordTourOutcome(storage, "k1", "a", true);
    recordTourOutcome(storage, "k1", "a", false); // leaving a finished tour again keeps it done
    expect(readTourProgress(storage, "k1")).toEqual({ done: ["a"], dismissed: [] });
    expect(readTourProgress(storage, "k2")).toEqual({ done: [], dismissed: [] });
  });

  it("survives storage that throws or holds garbage", () => {
    const throwing = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceeded");
      },
    };
    expect(readTourProgress(throwing, "k")).toEqual({ done: [], dismissed: [] });
    expect(recordTourOutcome(throwing, "k", "a", true)).toEqual({ done: ["a"], dismissed: [] });
    expect(readTourProgress(null, "k")).toEqual({ done: [], dismissed: [] });
    expect(readTourProgress({ getItem: () => "{not json" }, "k")).toEqual({ done: [], dismissed: [] });
    expect(readTourProgress({ getItem: () => JSON.stringify({ done: [1, "x"] }) }, "k")).toEqual({
      done: ["x"],
      dismissed: [],
    });
  });
});
