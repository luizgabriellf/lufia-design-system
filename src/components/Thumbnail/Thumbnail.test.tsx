import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { axe } from "../../test/axe";
import { tintFor } from "../internal/tint";
import { Thumbnail } from "./Thumbnail";

const icon = <svg data-testid="icon" aria-hidden="true" />;

describe("Thumbnail", () => {
  it("shows the icon when there is no photo, and is hidden from assistive technology without `alt`", () => {
    render(<Thumbnail icon={icon} />);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("is an image named by `alt` when it has one, and an empty alt counts as none", () => {
    const { rerender } = render(<Thumbnail icon={icon} alt="Front view" />);
    expect(screen.getByRole("img", { name: "Front view" })).toBeInTheDocument();
    rerender(<Thumbnail icon={icon} alt="" />);
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("renders the photo with an empty alt and falls back to the icon when it fails", () => {
    const { container } = render(<Thumbnail src="/photo.jpg" icon={icon} />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByTestId("icon")).toBeInTheDocument();
  });

  it("drops the icon once the photo has loaded", () => {
    const { container } = render(<Thumbnail src="/photo.jpg" icon={icon} data-testid="t" />);
    const img = container.querySelector("img")!;
    Object.defineProperty(img, "naturalWidth", { value: 96, configurable: true });
    fireEvent.load(img);
    expect(screen.getByTestId("t")).toHaveAttribute("data-image", "loaded");
    expect(screen.queryByTestId("icon")).toBeNull();
  });

  it("defaults to a neutral medium square that covers, and exposes the choices as data attributes", () => {
    const { rerender } = render(<Thumbnail data-testid="t" />);
    const root = screen.getByTestId("t");
    expect(root).toHaveAttribute("data-size", "md");
    expect(root).toHaveAttribute("data-fit", "cover");
    expect(root).toHaveAttribute("data-tint", "neutral");
    rerender(<Thumbnail data-testid="t" size="xl" fit="contain" tintKey="sku-1" />);
    expect(screen.getByTestId("t")).toHaveAttribute("data-size", "xl");
    expect(screen.getByTestId("t")).toHaveAttribute("data-fit", "contain");
    expect(screen.getByTestId("t")).toHaveAttribute("data-tint", tintFor("sku-1"));
    rerender(<Thumbnail data-testid="t" tintKey="sku-1" tint="3" />);
    expect(screen.getByTestId("t")).toHaveAttribute("data-tint", "3");
    rerender(<Thumbnail data-testid="t" tint="warning" />);
    expect(screen.getByTestId("t")).toHaveAttribute("data-tint", "3");
  });

  it("keeps the badge outside the hidden face, so its text stays available", () => {
    render(<Thumbnail icon={icon} badge={<span>Low stock</span>} />);
    expect(screen.getByText("Low stock").closest('[aria-hidden="true"]')).toBeNull();
  });

  it("passes className, rest props and ref to the root", () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Thumbnail className="extra" data-testid="t" ref={ref} />);
    expect(screen.getByTestId("t")).toHaveClass("extra");
    expect(ref.current).toBe(screen.getByTestId("t"));
  });

  it("has no axe violations, decorative, labelled and with a badge", async () => {
    const { container } = render(
      <div>
        <Thumbnail icon={icon} />
        <Thumbnail src="/a.jpg" alt="Front view" icon={icon} badge={<span>New</span>} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
