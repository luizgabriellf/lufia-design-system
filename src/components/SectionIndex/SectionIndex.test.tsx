import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { axe } from "../../test/axe";
import { SectionIndex, type SectionIndexItem } from "./SectionIndex";

const items: SectionIndexItem[] = [
  { id: "summary", label: "Summary" },
  { id: "details", label: "Details" },
  { id: "missing", label: "Not on the page" },
];

function Page() {
  return (
    <>
      <SectionIndex label="On this page" title="On this page" items={items} />
      <h2 id="summary">Summary</h2>
      {/* A target that is focusable already: the component must leave its tabindex alone. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <h2 id="details" tabIndex={0}>
        Details
      </h2>
    </>
  );
}

function mockMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

describe("SectionIndex", () => {
  const scrollIntoView = vi.fn();
  const original = window.matchMedia;

  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.history.replaceState(null, "", "/");
    mockMotion(false);
  });
  afterAll(() => {
    window.matchMedia = original;
  });

  it("renders a labelled nav with a link to each id", () => {
    render(<Page />);
    expect(screen.getByRole("navigation", { name: "On this page" })).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "#summary",
      "#details",
      "#missing",
    ]);
  });

  it("shows the title as text, not a heading", () => {
    render(<SectionIndex label="Contents" title="Jump to" items={items} />);
    expect(screen.getByText("Jump to")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Jump to" })).toBeNull();
  });

  it("scrolls smoothly, moves focus to the target and records the hash", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("link", { name: "Summary" }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    const target = document.getElementById("summary")!;
    expect(target).toHaveAttribute("tabindex", "-1");
    expect(target).toHaveFocus();
    expect(window.location.hash).toBe("#summary");
  });

  it("keeps a target that is already focusable as it is", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("link", { name: "Details" }));
    expect(document.getElementById("details")).toHaveAttribute("tabindex", "0");
    expect(document.getElementById("details")).toHaveFocus();
  });

  it("scrolls without animation under reduced motion", async () => {
    mockMotion(true);
    render(<Page />);
    await userEvent.click(screen.getByRole("link", { name: "Summary" }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  it("leaves the click to the browser when the id is not on the page or the click is modified", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("link", { name: "Not on the page" }));
    fireEvent.click(screen.getByRole("link", { name: "Summary" }), { ctrlKey: true });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("forwards ref, className and rest props to the nav", () => {
    const ref = createRef<HTMLElement>();
    render(<SectionIndex ref={ref} label="Contents" items={items} className="mine" data-testid="idx" />);
    expect(ref.current).toBe(screen.getByTestId("idx"));
    expect(ref.current).toHaveClass("mine");
    expect(ref.current?.tagName).toBe("NAV");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Page />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
