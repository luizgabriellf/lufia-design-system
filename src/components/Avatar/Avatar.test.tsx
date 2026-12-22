import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { axe } from "../../test/axe";
import { TINTS, tintFor } from "../internal/tint";
import { Avatar } from "./Avatar";
import { AvatarGroup } from "./AvatarGroup";

describe("Avatar", () => {
  it("shows the initials and is hidden from assistive technology by default", () => {
    const { container } = render(<Avatar name="Ada Lovelace" />);
    expect(screen.getByText("AL")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("is an image named by `name` when it is not decorative", () => {
    render(<Avatar name="Ada Lovelace" decorative={false} />);
    expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeInTheDocument();
  });

  it("shows a person glyph when the name has no letters", () => {
    const { container } = render(<Avatar name="🙂" />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.queryByText("🙂")).toBeNull();
  });

  it("chooses the same tint for the same key, from tintKey before name, and lets `tint` win", () => {
    const { rerender } = render(<Avatar name="Ada Lovelace" data-testid="a" />);
    const first = screen.getByTestId("a").getAttribute("data-tint");
    expect(first).toBe(tintFor("Ada Lovelace"));
    rerender(<Avatar name="Ada Lovelace" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-tint", first!);
    rerender(<Avatar name="Renamed" tintKey="Ada Lovelace" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-tint", first!);
    rerender(<Avatar name="Ada Lovelace" tint="4" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-tint", "4");
  });

  it("keeps the slot of a key and the former tint names stable", () => {
    // Pinned: a change here gives every existing record another colour.
    expect(["Ada Lovelace", "Grace Hopper", "org-42", "record-1", ""].map(tintFor)).toEqual([
      "2",
      "4",
      "1",
      "neutral",
      "2",
    ]);
    render(
      <>
        {(["accent", "success", "warning", "ai"] as const).map((tint) => (
          <Avatar key={tint} name="A" tint={tint} data-testid={tint} />
        ))}
      </>,
    );
    expect(
      ["accent", "success", "warning", "ai"].map((tint) =>
        screen.getByTestId(tint).getAttribute("data-tint"),
      ),
    ).toEqual(["1", "2", "3", "4"]);
  });

  it("reads the identity tokens, with the pairs of a theme that has none as the fallback", () => {
    for (const name of ["Avatar", "Thumbnail"]) {
      const css = readFileSync(`src/components/${name}/${name}.module.css`, "utf8");
      for (const tint of TINTS) {
        expect(css).toContain(`var(--lufia-color-identity-${tint}-bg, var(--lufia-color-`);
        expect(css).toContain(`var(--lufia-color-identity-${tint}-fg, var(--lufia-color-`);
      }
    }
  });

  it("spreads keys over every tint", () => {
    const seen = new Set(Array.from({ length: 60 }, (_, index) => tintFor(`record-${index}`)));
    expect(seen.size).toBe(5);
  });

  it("sizes and shapes through data attributes, defaulting to a medium circle", () => {
    const { rerender } = render(<Avatar name="A B" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-size", "md");
    expect(screen.getByTestId("a")).toHaveAttribute("data-shape", "circle");
    rerender(<Avatar name="A B" size="xl" shape="square" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-size", "xl");
    expect(screen.getByTestId("a")).toHaveAttribute("data-shape", "square");
  });

  it("renders the image with an empty alt, and falls back to the initials when it fails", () => {
    const { container } = render(<Avatar name="Ada Lovelace" src="/ada.png" />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    expect(screen.getByText("AL")).toBeInTheDocument();
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("AL")).toBeInTheDocument();
  });

  it("drops the initials once the image has loaded, and starts again for a new src", () => {
    const { container, rerender } = render(<Avatar name="Ada Lovelace" src="/ada.png" data-testid="a" />);
    const img = container.querySelector("img")!;
    Object.defineProperty(img, "naturalWidth", { value: 64, configurable: true });
    fireEvent.load(img);
    expect(screen.getByTestId("a")).toHaveAttribute("data-image", "loaded");
    expect(screen.queryByText("AL")).toBeNull();
    rerender(<Avatar name="Ada Lovelace" src="/other.png" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-image", "loading");
    expect(screen.getByText("AL")).toBeInTheDocument();
  });

  it("reads an image that finished before hydration, which fires no load event", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(64);
    render(<Avatar name="Ada Lovelace" src="/ada.png" data-testid="a" />);
    expect(screen.getByTestId("a")).toHaveAttribute("data-image", "loaded");
    expect(screen.queryByText("AL")).toBeNull();
    vi.restoreAllMocks();
  });

  it("renders the badge outside the hidden face, so its text stays available", () => {
    render(<Avatar name="Ada Lovelace" badge={<span>Active</span>} />);
    expect(screen.getByText("Active")).toBeVisible();
    expect(screen.getByText("Active").closest('[aria-hidden="true"]')).toBeNull();
  });

  it("passes className, rest props and ref to the root", () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Avatar name="Ada Lovelace" className="extra" data-testid="a" ref={ref} />);
    expect(screen.getByTestId("a")).toHaveClass("extra");
    expect(ref.current).toBe(screen.getByTestId("a"));
  });

  it("has no axe violations, decorative, labelled, with an image and with a badge", async () => {
    const { container } = render(
      <div>
        <Avatar name="Ada Lovelace" />
        <Avatar name="Grace Hopper" decorative={false} />
        <Avatar name="Alan Turing" src="/a.png" decorative={false} badge={<span>Away</span>} />
        <Avatar name="🙂" decorative={false} shape="square" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("AvatarGroup", () => {
  const names = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson"];
  const faces = names.map((name) => <Avatar key={name} name={name} />);

  it("is a named group, hands its size to the avatars and lets an avatar keep its own", () => {
    render(
      <AvatarGroup label="Assigned people" size="sm">
        <Avatar name="Ada Lovelace" data-testid="inherits" />
        <Avatar name="Grace Hopper" size="lg" data-testid="own" />
      </AvatarGroup>,
    );
    expect(screen.getByRole("group", { name: "Assigned people" })).toBeInTheDocument();
    expect(screen.getByTestId("inherits")).toHaveAttribute("data-size", "sm");
    expect(screen.getByTestId("own")).toHaveAttribute("data-size", "lg");
  });

  it("shows every avatar and no overflow face without `max`", () => {
    render(<AvatarGroup label="People">{faces}</AvatarGroup>);
    expect(screen.getAllByText(/^[A-Z]{2}$/)).toHaveLength(4);
    expect(screen.queryByText(/^\+/)).toBeNull();
  });

  it("folds the surplus into a +N face with the full text for screen readers", () => {
    render(
      <AvatarGroup label="People" max={2} overflowLabel={(count) => `${count} more people`}>
        {faces}
      </AvatarGroup>,
    );
    expect(screen.getAllByText(/^[A-Z]{2}$/)).toHaveLength(2);
    expect(screen.getByRole("img", { name: "2 more people" })).toHaveTextContent("+2");
  });

  it("reads +N alone when no overflowLabel is given", () => {
    render(
      <AvatarGroup label="People" max={3}>
        {faces}
      </AvatarGroup>,
    );
    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("never shows fewer than one avatar", () => {
    render(
      <AvatarGroup label="People" max={0}>
        {faces}
      </AvatarGroup>,
    );
    expect(screen.getAllByText(/^[A-Z]{2}$/)).toHaveLength(1);
    expect(screen.getByText("+3")).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <AvatarGroup label="People" max={2} overflowLabel={(count) => `${count} more`}>
        {faces}
      </AvatarGroup>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
