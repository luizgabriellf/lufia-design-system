import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { SetupGuide, type SetupGuideProps, type SetupGuideStep } from "./SetupGuide";

const css = readFileSync("src/components/SetupGuide/SetupGuide.module.css", "utf8");

const statusLabels = { todo: "To do", done: "Done", pending: "Waiting", unavailable: "Not available" };

const steps: SetupGuideStep[] = [
  {
    key: "email",
    title: "Verify email",
    description: "Confirm it.",
    status: "done",
    action: <a href="#e">Resend</a>,
  },
  {
    key: "team",
    title: "Invite teammates",
    description: "Bring people.",
    status: "todo",
    action: <a href="#t">Invite</a>,
  },
  {
    key: "domain",
    title: "Connect a domain",
    description: "Use your address.",
    status: "pending",
    action: <a href="#d">Add domain</a>,
    note: "Checking DNS",
  },
  {
    key: "project",
    title: "Create a project",
    status: "unavailable",
    action: <a href="#p">New project</a>,
    note: "Needs the Team plan",
  },
  { key: "card", title: "Add a card", description: "For later.", status: "todo" },
];

function setup(props: Partial<SetupGuideProps> = {}) {
  return render(
    <SetupGuide
      title="Set up your workspace"
      steps={steps}
      progressLabel="Setup progress"
      formatProgress={(done, total) => `${done} of ${total} done`}
      statusLabels={statusLabels}
      {...props}
    />,
  );
}

const toggle = (name: RegExp | string) => screen.getByRole("button", { name });

describe("SetupGuide", () => {
  it("is a named region with the title as its heading", () => {
    setup({ headingLevel: 3 });
    const region = screen.getByRole("region", { name: "Set up your workspace" });
    expect(
      within(region).getByRole("heading", { level: 3, name: "Set up your workspace" }),
    ).toBeInTheDocument();
  });

  it("counts only steps that are not unavailable, and pending is not done", () => {
    setup();
    expect(screen.getByText("1 of 4 done")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Setup progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "4");
  });

  it("opens the first todo step by default, without taking focus", () => {
    setup();
    expect(toggle(/Invite teammates/)).toHaveAttribute("aria-expanded", "true");
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "false");
    expect(toggle(/Connect a domain/)).toHaveAttribute("aria-expanded", "false");
    expect(document.body).toHaveFocus();
  });

  it("skips a todo step with nothing to show when choosing the default open step", () => {
    setup({ steps: [{ key: "bare", title: "Bare step", status: "todo" }, ...steps] });
    expect(toggle(/Invite teammates/)).toHaveAttribute("aria-expanded", "true");
  });

  it("honours defaultExpandedKey, including null for none", () => {
    const { unmount } = setup({ defaultExpandedKey: "email" });
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "true");
    expect(toggle(/Invite teammates/)).toHaveAttribute("aria-expanded", "false");
    unmount();
    setup({ defaultExpandedKey: null });
    expect(screen.queryAllByRole("button", { expanded: true })).toHaveLength(0);
  });

  it("names each toggle with the status text and links it to its panel", () => {
    setup();
    expect(toggle("Done: Verify email")).toBeInTheDocument();
    expect(toggle("To do: Invite teammates")).toBeInTheDocument();
    expect(toggle("Waiting: Connect a domain")).toBeInTheDocument();
    const button = toggle(/Invite teammates/);
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(panel).toHaveAttribute("data-state", "open");
    expect(toggle(/Verify email/).getAttribute("aria-controls")).not.toBe(
      button.getAttribute("aria-controls"),
    );
  });

  it("keeps one step open at a time and closes the open one on a second press", async () => {
    const user = userEvent.setup();
    const onExpandedChange = vi.fn();
    setup({ onExpandedChange });
    await user.click(toggle(/Verify email/));
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "true");
    expect(toggle(/Invite teammates/)).toHaveAttribute("aria-expanded", "false");
    expect(onExpandedChange).toHaveBeenLastCalledWith("email");
    await user.click(toggle(/Verify email/));
    expect(screen.queryAllByRole("button", { expanded: true })).toHaveLength(0);
    expect(onExpandedChange).toHaveBeenLastCalledWith(null);
  });

  it("is operable with the keyboard: Tab to a toggle, Enter and Space open it", async () => {
    const user = userEvent.setup();
    setup({ defaultExpandedKey: null });
    await user.tab();
    expect(toggle(/Verify email/)).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(screen.getByRole("link", { name: "Resend" })).toHaveFocus();
    await user.tab();
    expect(toggle(/Invite teammates/)).toHaveFocus();
    await user.keyboard(" ");
    expect(toggle(/Invite teammates/)).toHaveAttribute("aria-expanded", "true");
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "false");
  });

  it("is controlled by expandedKey", async () => {
    const user = userEvent.setup();
    const onExpandedChange = vi.fn();
    setup({ expandedKey: "card", onExpandedChange });
    expect(toggle(/Add a card/)).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle(/Verify email/));
    expect(onExpandedChange).toHaveBeenCalledWith("email");
    expect(toggle(/Add a card/)).toHaveAttribute("aria-expanded", "true");
    expect(toggle(/Verify email/)).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the action for a todo step and the note for pending and unavailable ones", () => {
    setup({ defaultExpandedKey: null });
    expect(screen.getByRole("link", { name: "Invite" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Resend" })).toBeInTheDocument();
    expect(screen.getByText("Checking DNS")).toBeInTheDocument();
    expect(screen.getByText("Needs the Team plan")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add domain" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "New project" })).not.toBeInTheDocument();
  });

  it("lists the steps in an ordered list", () => {
    setup();
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  });

  it("splits steps into groups with headings one level below the title; loose steps come first", () => {
    setup({
      steps: steps.map((step, index) => ({
        ...step,
        group: index === 0 ? undefined : index < 3 ? "a" : "b",
      })),
      groups: [
        { key: "a", title: "Account" },
        { key: "b", title: "Workspace" },
        { key: "empty", title: "Nothing here" },
      ],
    });
    const headings = screen.getAllByRole("heading").map((h) => [h.tagName, h.textContent]);
    expect(headings).toEqual([
      ["H2", "Set up your workspace"],
      ["H3", "Account"],
      ["H3", "Workspace"],
    ]);
    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(3);
    expect(lists[0]).not.toHaveAccessibleName();
    expect(lists[1]).toHaveAccessibleName("Account");
  });

  describe("collapse and dismiss", () => {
    it("renders neither control without its labels", () => {
      setup({ onDismiss: () => {}, collapseLabel: "Minimise" });
      expect(screen.queryByRole("button", { name: "Minimise" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("button").every((b) => b.closest("li"))).toBe(true);
    });

    it("minimises and restores, keeping the progress visible", async () => {
      const user = userEvent.setup();
      const onCollapsedChange = vi.fn();
      setup({ collapseLabel: "Minimise", expandLabel: "Show", onCollapsedChange });
      const button = screen.getByRole("button", { name: "Minimise" });
      expect(button).toHaveAttribute("aria-expanded", "true");
      const body = document.getElementById(button.getAttribute("aria-controls")!)!;
      expect(body).toHaveAttribute("data-state", "open");
      await user.click(button);
      expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
      expect(screen.getByRole("button", { name: "Show" })).toHaveAttribute("aria-expanded", "false");
      expect(body).toHaveAttribute("data-state", "closed");
      expect(body).toHaveAttribute("inert");
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Show" }));
      expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
      expect(body).toHaveAttribute("data-state", "open");
    });

    it("starts minimised with defaultCollapsed and expands on its own", async () => {
      const user = userEvent.setup();
      setup({ collapseLabel: "Minimise", expandLabel: "Show", defaultCollapsed: true });
      await user.click(screen.getByRole("button", { name: "Show" }));
      expect(screen.getByRole("button", { name: "Minimise" })).toBeInTheDocument();
    });

    it("stays minimised while collapsed is controlled", async () => {
      const user = userEvent.setup();
      const onCollapsedChange = vi.fn();
      setup({ collapseLabel: "Minimise", expandLabel: "Show", collapsed: true, onCollapsedChange });
      await user.click(screen.getByRole("button", { name: "Show" }));
      expect(onCollapsedChange).toHaveBeenCalledWith(false);
      expect(screen.getByRole("button", { name: "Show" })).toBeInTheDocument();
    });

    it("calls onDismiss from a named button", async () => {
      const user = userEvent.setup();
      const onDismiss = vi.fn();
      setup({ onDismiss, dismissLabel: "Dismiss" });
      await user.click(screen.getByRole("button", { name: "Dismiss" }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  describe("completion", () => {
    const allDone = steps
      .filter((step) => step.status !== "unavailable")
      .map((step) => ({ ...step, status: "done" as const }));

    it("shows the complete message only when every available step is done", () => {
      const complete = { title: "All set", description: "Nice work", action: <a href="#go">Go</a> };
      const { unmount } = setup({ complete });
      expect(screen.queryByText("All set")).not.toBeInTheDocument();
      unmount();
      setup({ steps: allDone, complete });
      expect(screen.getByRole("status")).toHaveTextContent("All set");
      expect(screen.getByRole("link", { name: "Go" })).toBeInTheDocument();
      expect(screen.getByText("4 of 4 done")).toBeInTheDocument();
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    });

    it("keeps the live region mounted and fills it when the last step completes", () => {
      const complete = { title: "All set" };
      const { rerender } = setup({ complete });
      const region = screen.getByRole("status");
      expect(region).toBeEmptyDOMElement();
      rerender(
        <SetupGuide
          title="Set up your workspace"
          steps={allDone}
          progressLabel="Setup progress"
          formatProgress={(done, total) => `${done} of ${total} done`}
          statusLabels={statusLabels}
          complete={complete}
        />,
      );
      expect(screen.getByRole("status")).toBe(region);
      expect(region).toHaveTextContent("All set");
    });

    it("counts a guide with only unavailable steps as 0 of 0, not complete", () => {
      setup({
        steps: [{ key: "a", title: "A", status: "unavailable" }],
        complete: { title: "All set" },
      });
      expect(screen.getByText("0 of 0 done")).toBeInTheDocument();
      expect(screen.queryByText("All set")).not.toBeInTheDocument();
    });
  });

  it("marks only recently completed done steps for the celebration", () => {
    const { container } = setup({ recentlyCompleted: ["email", "team"] });
    const celebrated = [...container.querySelectorAll("[data-celebrate]")];
    expect(celebrated).toHaveLength(1);
    expect(celebrated[0]).toHaveTextContent("Verify email");
  });

  it("animates the progress bar changes", () => {
    setup();
    expect(screen.getByRole("progressbar").firstElementChild).toHaveAttribute("data-animate");
  });

  it("animates only with tokens, only transform and opacity, and stops under reduced motion", () => {
    expect(css).toMatch(
      /\.step\[data-celebrate\] \.icon \{\s*animation:\s*setup-guide-pop var\(--lufia-motion-duration-enter\) var\(--lufia-motion-easing-spring\) backwards/,
    );
    const frames = css.match(/@keyframes setup-guide-pop \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(frames).toMatch(/opacity/);
    expect(frames).toMatch(/transform/);
    expect(frames).not.toMatch(/width|height|inline-size|block-size|margin|inset/);
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/);
    expect(reduced?.[1]).toMatch(/\.step\[data-celebrate\] \.icon \{\s*animation:\s*none/);
  });

  it("has no axe violations", async () => {
    const { container } = setup({
      collapseLabel: "Minimise",
      expandLabel: "Show",
      dismissLabel: "Dismiss",
      onDismiss: () => {},
      groups: [{ key: "a", title: "Account" }],
      steps: steps.map((step) => ({ ...step, group: "a" })),
      recentlyCompleted: ["email"],
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no axe violations when minimised or complete", async () => {
    const { container, rerender } = setup({
      collapsed: true,
      collapseLabel: "Minimise",
      expandLabel: "Show",
    });
    expect(await axe(container)).toHaveNoViolations();
    rerender(
      <SetupGuide
        title="Set up your workspace"
        steps={steps.map((step) => ({ ...step, status: "done" }))}
        progressLabel="Setup progress"
        formatProgress={(done, total) => `${done} of ${total} done`}
        statusLabels={statusLabels}
        complete={{ title: "All set", description: "Nice work" }}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
