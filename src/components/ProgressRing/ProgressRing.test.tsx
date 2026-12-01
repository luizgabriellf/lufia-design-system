import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { axe } from "../../test/axe";
import { ProgressRing } from "./ProgressRing";

const css = readFileSync("src/components/ProgressRing/ProgressRing.module.css", "utf8");

const arc = () =>
  screen.getByRole("progressbar").querySelector<SVGCircleElement>("circle[stroke-dashoffset]");

describe("ProgressRing", () => {
  it("is a progressbar with its name, range and value", () => {
    render(<ProgressRing value={30} label="Setup" />);
    const ring = screen.getByRole("progressbar", { name: "Setup" });
    expect(ring).toHaveAttribute("aria-valuemin", "0");
    expect(ring).toHaveAttribute("aria-valuemax", "100");
    expect(ring).toHaveAttribute("aria-valuenow", "30");
  });

  it("uses a custom max and a spoken value", () => {
    render(<ProgressRing value={3} max={4} label="Steps" valueText="3 of 4 steps" />);
    const ring = screen.getByRole("progressbar");
    expect(ring).toHaveAttribute("aria-valuemax", "4");
    expect(ring).toHaveAttribute("aria-valuetext", "3 of 4 steps");
    expect(arc()).toHaveAttribute("stroke-dashoffset", "25");
  });

  it("clamps out-of-range and non-finite values and draws no arc at zero", () => {
    const { rerender } = render(<ProgressRing value={250} label="Over" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    expect(arc()).toHaveAttribute("stroke-dashoffset", "0");
    rerender(<ProgressRing value={-5} label="Under" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    expect(arc()).toBeNull();
    rerender(<ProgressRing value={Number.NaN} label="Bad" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("falls back to 100 for a non-positive max", () => {
    render(<ProgressRing value={50} max={0} label="x" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "100");
  });

  it("exposes tone and size, passes className and renders centre content", () => {
    render(
      <ProgressRing value={1} label="x" tone="danger" size="lg" className="extra">
        1/7
      </ProgressRing>,
    );
    const ring = screen.getByRole("progressbar");
    expect(ring).toHaveAttribute("data-tone", "danger");
    expect(ring).toHaveAttribute("data-size", "lg");
    expect(ring).toHaveClass("extra");
    expect(ring).toHaveTextContent("1/7");
  });

  it("marks the arc for animation only with animateChanges, and follows updates", () => {
    const { rerender } = render(<ProgressRing value={25} label="x" />);
    expect(arc()).not.toHaveAttribute("data-animate");
    rerender(<ProgressRing value={50} label="x" animateChanges />);
    expect(arc()).toHaveAttribute("data-animate");
    expect(arc()).toHaveAttribute("stroke-dashoffset", "50");
  });

  it("animates only the stroke, with tokens, and stops under reduced motion", () => {
    expect(css).toMatch(
      /\.arc\[data-animate\] \{[^}]*transition:\s*stroke-dashoffset var\(--lufia-motion-duration-enter\) var\(--lufia-motion-easing-out\)/,
    );
    expect(css).toMatch(
      /animation:\s*ring-draw var\(--lufia-motion-duration-medium\) var\(--lufia-motion-easing-out\) backwards/,
    );
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
    expect(reduced?.[1]).toMatch(/animation:\s*none/);
    expect(reduced?.[1]).toMatch(/\.arc\[data-animate\] \{\s*transition:\s*none/);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <ProgressRing value={40} label="Setup" valueText="40 percent">
        40
      </ProgressRing>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
