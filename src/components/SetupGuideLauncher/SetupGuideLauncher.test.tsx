import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { SetupGuideLauncher } from "./SetupGuideLauncher";

const css = readFileSync("src/components/SetupGuideLauncher/SetupGuideLauncher.module.css", "utf8");

describe("SetupGuideLauncher", () => {
  it("is a button with the label and the figure, and calls onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<SetupGuideLauncher label="Setup guide" done={3} total={7} onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Setup guide 3/7" });
    expect(button).toHaveAttribute("type", "button");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("activates from the keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<SetupGuideLauncher label="Setup guide" done={3} total={7} onClick={onClick} />);
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("is a link with href, through the configured link component", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <SetupGuideLauncher label="Setup guide" done={1} total={2} href="/start" />
      </LufiaProvider>,
    );
    const link = screen.getByRole("link", { name: "Setup guide 1/2" });
    expect(link).toHaveAttribute("href", "/start");
    expect(link).toHaveAttribute("data-custom");
  });

  it("reads valueText instead of the figure", () => {
    render(<SetupGuideLauncher label="Setup guide" done={3} total={7} valueText="3 of 7 steps done" />);
    const button = screen.getByRole("button", { name: "Setup guide 3 of 7 steps done" });
    expect(button).not.toHaveAccessibleName(/3\/7/);
  });

  it("draws a progress ring for the counts, hidden from assistive technology", () => {
    const { container } = render(<SetupGuideLauncher label="Setup guide" done={3} total={6} />);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    const ring = container.querySelector("[role=progressbar]");
    expect(ring).toHaveAttribute("aria-valuenow", "3");
    expect(ring).toHaveAttribute("aria-valuemax", "6");
    expect(ring).toHaveAttribute("data-size", "sm");
  });

  it("shows the attention dot only when asked, and names it when a label is given", () => {
    const { container, rerender } = render(<SetupGuideLauncher label="Setup guide" done={1} total={2} />);
    expect(container.querySelector("[data-lufia-part=attention]")).toBeNull();
    rerender(
      <SetupGuideLauncher label="Setup guide" done={1} total={2} attention attentionLabel="New progress" />,
    );
    expect(container.querySelector("[data-lufia-part=attention]")).not.toBeNull();
    expect(screen.getByRole("button")).toHaveAttribute("data-attention");
    expect(screen.getByRole("button", { name: /New progress/ })).toBeInTheDocument();
  });

  it("handles a total of zero and passes className and rest props", () => {
    const { container } = render(
      <SetupGuideLauncher label="Setup guide" done={0} total={0} className="extra" data-testid="x" />,
    );
    expect(screen.getByTestId("x")).toHaveClass("extra");
    expect(container.querySelector("[role=progressbar]")).toHaveAttribute("aria-valuemax", "1");
  });

  it("keeps the dot's motion to a fade that reduced motion removes", () => {
    const frames = css.match(/@keyframes launcher-dot \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(frames).toMatch(/opacity/);
    expect(frames).not.toMatch(/inset|width|height|margin/);
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
    expect(reduced?.[1]).toMatch(/\.dot \{\s*animation:\s*none/);
  });

  it("has no axe violations as a button, as a link, and with attention", async () => {
    const { container, rerender } = render(
      <SetupGuideLauncher label="Setup guide" done={3} total={7} valueText="3 of 7 steps done" />,
    );
    expect(await axe(container)).toHaveNoViolations();
    rerender(
      <SetupGuideLauncher
        label="Setup guide"
        done={3}
        total={7}
        href="/start"
        attention
        attentionLabel="New"
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
