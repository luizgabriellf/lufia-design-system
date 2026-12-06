import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { axe } from "../../test/axe";
import { StatTile } from "../StatTile";
import { StatStrip } from "./StatStrip";

const css = readFileSync("src/components/StatStrip/StatStrip.module.css", "utf8");

function Strip() {
  return (
    <StatStrip aria-label="Key figures">
      <StatTile layout="compact" label="Open" value="12" />
      <StatTile layout="compact" label="Overdue" value="3" tone="danger" />
      <StatTile layout="compact" label="Done" value="96%" tone="success" />
    </StatStrip>
  );
}

describe("StatStrip", () => {
  it("is a named group holding every tile", () => {
    render(<Strip />);
    const group = screen.getByRole("group", { name: "Key figures" });
    expect(group.children).toHaveLength(3);
    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("is a tab stop, so a keyboard user can scroll it", () => {
    render(<Strip />);
    expect(screen.getByRole("group")).toHaveAttribute("tabindex", "0");
  });

  it("passes className and rest props to the root", () => {
    render(
      <StatStrip className="mine" data-testid="strip">
        <StatTile layout="compact" label="Open" value="12" />
      </StatStrip>,
    );
    expect(screen.getByTestId("strip")).toHaveClass("mine");
  });

  it("scrolls sideways and keeps each tile at its own width", () => {
    expect(css).toMatch(/\.strip\s*{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.strip\s*>\s*\*\s*{[^}]*flex:\s*none/);
  });

  it("has no axe violations", async () => {
    const { container } = render(<Strip />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
