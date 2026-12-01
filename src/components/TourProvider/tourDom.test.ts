import { anchorsOnPath, browserStorage, findTourAnchor, isMenuStandIn, topModal } from "./tourDom";

/** jsdom lays nothing out: an element is "rendered" here when the test says so. */
function add<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string>,
  parent: HTMLElement = document.body,
  shown = true,
) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.getClientRects = () => (shown ? [new DOMRect(0, 0, 10, 10)] : []) as unknown as DOMRectList;
  parent.append(element);
  return element;
}

afterEach(() => document.body.replaceChildren());

describe("topModal", () => {
  it("is null with no modal open", () => {
    expect(topModal()).toBeNull();
  });

  it("is the open modal that is not a native dialog", () => {
    const panel = add("div", { role: "dialog", "aria-modal": "true" });
    expect(topModal()).toBe(panel);
  });

  it("ignores a closed modal that stays mounted", () => {
    add("div", { role: "dialog", "aria-modal": "true" }, document.body, false);
    expect(topModal()).toBeNull();
  });

  it("prefers the native modal dialog, which is in the top layer", () => {
    add("div", { role: "dialog", "aria-modal": "true" });
    const dialog = add("dialog", { open: "" });
    vi.spyOn(dialog, "matches").mockReturnValue(true);
    add("div", { role: "dialog", "aria-modal": "true" });
    expect(topModal()).toBe(dialog);
  });

  it("skips an open dialog that is not modal, and counts one that cannot say", () => {
    const plain = add("dialog", { open: "" });
    vi.spyOn(plain, "matches").mockReturnValue(false);
    expect(topModal()).toBeNull();
    const broken = add("dialog", { open: "" });
    vi.spyOn(broken, "matches").mockImplementation(() => {
      throw new Error("unsupported selector");
    });
    expect(topModal()).toBe(broken);
  });
});

describe("findTourAnchor", () => {
  it("finds the first visible anchor and skips a hidden one", () => {
    add("button", { "data-tour": "edit" }, document.body, false);
    const shown = add("button", { "data-tour": "edit" });
    expect(findTourAnchor("edit", "data-tour")).toBe(shown);
    expect(findTourAnchor("other", "data-tour")).toBeNull();
  });

  it("reads another anchor attribute and quotes the id", () => {
    const element = add("button", { "data-step": 'say "hi"' });
    expect(findTourAnchor('say "hi"', "data-step")).toBe(element);
    expect(findTourAnchor('say "hi"', "data-tour")).toBeNull();
  });

  it("does not point at an anchor behind an open modal", () => {
    add("button", { "data-tour": "edit" });
    expect(findTourAnchor("edit", "data-tour")).not.toBeNull();
    add("div", { role: "dialog", "aria-modal": "true" });
    expect(findTourAnchor("edit", "data-tour")).toBeNull();
  });

  it("points at an anchor inside the open modal", () => {
    add("button", { "data-tour": "field" });
    const panel = add("div", { role: "dialog", "aria-modal": "true" });
    const inside = add("input", { "data-tour": "field" }, panel);
    expect(findTourAnchor("field", "data-tour")).toBe(inside);
  });
});

describe("overflow menu stand-in", () => {
  function menu(expanded: boolean, targets = "export archive") {
    const root = add("div", { "data-tour-menu-targets": targets });
    const trigger = add("button", { "aria-haspopup": "menu", "aria-expanded": String(expanded) }, root);
    return { root, trigger };
  }

  it("stands in with the trigger of a closed menu that holds the anchor", () => {
    const { trigger } = menu(false);
    expect(findTourAnchor("archive", "data-tour")).toBe(trigger);
    expect(findTourAnchor("rename", "data-tour")).toBeNull();
    expect(isMenuStandIn(trigger, "archive", "data-tour")).toBe(true);
  });

  it("finds the item itself once the menu is open, never the trigger", () => {
    const { root } = menu(true);
    expect(findTourAnchor("archive", "data-tour")).toBeNull();
    const item = add("button", { role: "menuitem", "data-tour": "archive" }, root);
    expect(findTourAnchor("archive", "data-tour")).toBe(item);
  });

  it("is not a stand-in for a trigger that carries the anchor, an open menu or another element", () => {
    const { trigger } = menu(false);
    expect(isMenuStandIn(trigger, undefined, "data-tour")).toBe(false);
    trigger.setAttribute("data-tour", "archive");
    expect(isMenuStandIn(trigger, "archive", "data-tour")).toBe(false);
    trigger.setAttribute("aria-expanded", "true");
    expect(isMenuStandIn(trigger, "other", "data-tour")).toBe(false);
    expect(isMenuStandIn(add("input", {}), "other", "data-tour")).toBe(false);
  });

  it("does not stand in when the trigger is behind a modal", () => {
    const { trigger } = menu(false);
    add("div", { role: "dialog", "aria-modal": "true" });
    expect(findTourAnchor("archive", "data-tour")).toBeNull();
    expect(trigger.isConnected).toBe(true);
  });

  it("ignores a menu root with no trigger", () => {
    add("div", { "data-tour-menu-targets": "archive" });
    expect(findTourAnchor("archive", "data-tour")).toBeNull();
  });
});

describe("anchorsOnPath and browserStorage", () => {
  it("lists the anchors from the target up, innermost first", () => {
    const outer = add("div", { "data-tour": "outer" });
    const plain = add("div", {}, outer);
    const inner = add("button", { "data-tour": "inner" }, plain);
    expect(anchorsOnPath(inner, "data-tour")).toEqual(["inner", "outer"]);
    expect(anchorsOnPath(inner, "data-step")).toEqual([]);
    expect(anchorsOnPath(null, "data-tour")).toEqual([]);
  });

  it("returns the storage, or null when reading it throws", () => {
    expect(browserStorage()).toBe(window.localStorage);
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(browserStorage()).toBeNull();
    vi.restoreAllMocks();
  });
});
