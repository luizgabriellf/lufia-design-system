import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { axe } from "../../test/axe";
import { SetupGuide, type SetupGuideStep } from "../SetupGuide";
import { SetupGuideDock, type SetupGuideDockProps } from "./SetupGuideDock";

const css = readFileSync("src/components/SetupGuideDock/SetupGuideDock.module.css", "utf8");

const steps: SetupGuideStep[] = [
  { key: "email", title: "Verify email", description: "Confirm it.", status: "done" },
  {
    key: "team",
    title: "Invite teammates",
    description: "Bring people.",
    status: "todo",
    action: <a href="#t">Invite</a>,
  },
];

function guide(props: Partial<React.ComponentProps<typeof SetupGuide>> = {}) {
  return (
    <SetupGuide
      title="Set up your workspace"
      steps={steps}
      progressLabel="Setup progress"
      formatProgress={(done, total) => `${done} of ${total} done`}
      statusLabels={{ todo: "To do", done: "Done", pending: "Waiting", unavailable: "Not available" }}
      {...props}
    />
  );
}

function setup(props: Partial<SetupGuideDockProps> = {}) {
  const user = userEvent.setup();
  const view = render(
    <>
      <button type="button">Page button</button>
      <SetupGuideDock
        label="Setup guide"
        done={1}
        total={2}
        valueText="1 of 2 steps done"
        panelLabel="Setup guide panel"
        closeLabel="Minimise the guide"
        {...props}
      >
        {guide({ dismissLabel: "Dismiss", onDismiss: () => {} })}
      </SetupGuideDock>
    </>,
  );
  return { user, view, launcher: screen.getByRole("button", { name: /Setup guide/ }) };
}

const panel = () => screen.queryByRole("dialog", { name: "Setup guide panel" });

describe("SetupGuideDock", () => {
  it("renders only the launcher while closed, with the disclosure ARIA", () => {
    const { launcher } = setup();
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(launcher).toHaveAttribute("aria-controls");
    expect(panel()).not.toBeInTheDocument();
  });

  it("toggles the panel from the launcher", async () => {
    const { user, launcher } = setup();
    await user.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    expect(panel()).toBeInTheDocument();
    expect(panel()).toHaveAttribute("aria-modal", "false");
    expect(launcher).toHaveAttribute("aria-controls", panel()!.id);
    await user.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(panel()).not.toBeInTheDocument();
  });

  it("moves focus into the panel when a person opens it", async () => {
    const { user, launcher } = setup();
    await user.click(launcher);
    expect(panel()).toHaveFocus();
    expect(panel()).toHaveAttribute("tabindex", "-1");
  });

  it("leaves focus alone when it starts open", () => {
    setup({ defaultOpen: true });
    expect(panel()).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it("closes on Escape from inside the panel and returns focus to the launcher", async () => {
    const { user, launcher } = setup();
    await user.click(launcher);
    await user.keyboard("{Tab}");
    expect(panel()!.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(panel()).not.toBeInTheDocument();
    expect(launcher).toHaveFocus();
  });

  it("ignores Escape when focus is outside the panel, and a click outside does not close it", async () => {
    const { user, launcher } = setup({ defaultOpen: true });
    await user.click(screen.getByRole("button", { name: "Page button" }));
    await user.keyboard("{Escape}");
    expect(panel()).toBeInTheDocument();
    expect(launcher).toHaveAttribute("aria-expanded", "true");
  });

  it("does not lock the page: it is not modal and sets no scroll lock", async () => {
    const { user, launcher } = setup();
    await user.click(launcher);
    expect(document.body.style.overflow).toBe("");
    expect(screen.getByRole("button", { name: "Page button" })).not.toHaveAttribute("inert");
  });

  it("shows the dock's close control in the guide's minimise slot, and closing returns focus to the launcher", async () => {
    const { user, launcher } = setup({ defaultOpen: true });
    const region = within(panel()!).getByRole("region", { name: "Set up your workspace" });
    const close = within(region).getByRole("button", { name: "Minimise the guide" });
    expect(close).not.toHaveAttribute("aria-expanded");
    expect(within(region).getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
    await user.click(close);
    expect(panel()).not.toBeInTheDocument();
    expect(launcher).toHaveFocus();
  });

  it("never collapses a SetupGuide inside it, and ignores its own minimise button", () => {
    render(
      <SetupGuideDock
        label="Setup guide"
        done={1}
        total={2}
        panelLabel="Setup guide panel"
        closeLabel="Minimise the guide"
        defaultOpen
      >
        {guide({ collapsed: true, collapseLabel: "Collapse", expandLabel: "Expand" })}
      </SetupGuideDock>,
    );
    const region = screen.getByRole("region", { name: "Set up your workspace" });
    expect(region).not.toHaveAttribute("data-collapsed");
    expect(region).toHaveAttribute("data-docked");
    expect(within(region).queryByRole("button", { name: "Collapse" })).not.toBeInTheDocument();
    expect(within(region).queryByRole("button", { name: "Expand" })).not.toBeInTheDocument();
    expect(within(region).getByRole("button", { name: "Minimise the guide" })).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: /Invite teammates/ })).toBeVisible();
  });

  it("leaves a SetupGuide outside a dock as it was", () => {
    render(guide({ collapseLabel: "Collapse", expandLabel: "Expand" }));
    const region = screen.getByRole("region", { name: "Set up your workspace" });
    expect(region).not.toHaveAttribute("data-docked");
    expect(within(region).getByRole("button", { name: "Collapse" })).toBeInTheDocument();
  });

  it("plays the celebration of a recently completed step when the panel opens", async () => {
    const user = userEvent.setup();
    render(
      <SetupGuideDock
        label="Setup guide"
        done={1}
        total={2}
        panelLabel="Setup guide panel"
        closeLabel="Minimise the guide"
      >
        {guide({ recentlyCompleted: ["email"] })}
      </SetupGuideDock>,
    );
    expect(document.querySelector("[data-celebrate]")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Setup guide/ }));
    expect(document.querySelector("[data-celebrate]")).toBeInTheDocument();
  });

  it("is controlled by open and reports changes through onOpenChange", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    const props = {
      label: "Setup guide",
      done: 1,
      total: 2,
      panelLabel: "Setup guide panel",
      closeLabel: "Minimise the guide",
      onOpenChange,
      children: guide(),
    };
    const { rerender } = render(<SetupGuideDock {...props} open={false} />);
    const launcher = screen.getByRole("button", { name: /Setup guide/ });
    await user.click(launcher);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(panel()).not.toBeInTheDocument();
    rerender(<SetupGuideDock {...props} open />);
    expect(panel()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Minimise the guide" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(panel()).toBeInTheDocument();
  });

  it("works with a parent that owns the state", async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <SetupGuideDock
          label="Setup guide"
          done={1}
          total={2}
          panelLabel="Setup guide panel"
          closeLabel="Minimise the guide"
          open={open}
          onOpenChange={setOpen}
        >
          {guide()}
        </SetupGuideDock>
      );
    }
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole("button", { name: /Setup guide/ }));
    expect(panel()).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(panel()).not.toBeInTheDocument();
  });

  it("forwards className and rest props to the root", () => {
    const { view } = setup({ className: "extra", "data-testid": "dock" } as Partial<SetupGuideDockProps>);
    const root = view.getByTestId("dock");
    expect(root).toHaveClass("extra");
  });

  it("has no axe violations closed or open", async () => {
    const { view, user, launcher } = setup();
    expect(await axe(view.container)).toHaveNoViolations();
    await user.click(launcher);
    expect(await axe(view.container)).toHaveNoViolations();
  });
});

describe("SetupGuideDock styles", () => {
  it("anchors to the inline-end corner with safe-area and token offsets", () => {
    expect(css).toMatch(/position:\s*fixed/);
    expect(css).toContain("inset-inline-end: var(--_inset-inline-end)");
    expect(css).toContain("--lufia-setup-guide-dock-inset-inline-end");
    expect(css).toContain("env(safe-area-inset-right, 0px)");
    expect(css).toContain("--lufia-setup-guide-dock-inset-block-end");
    expect(css).toContain("env(safe-area-inset-bottom, 0px)");
    expect(css).toContain("--lufia-setup-guide-dock-z-index");
  });

  it("keeps the panel inside the viewport", () => {
    expect(css).toContain("--lufia-setup-guide-dock-panel-inline-size");
    expect(css).toContain("100dvh");
    expect(css).toMatch(/overflow-y:\s*auto/);
    expect(css).toMatch(/overscroll-behavior:\s*contain/);
  });

  it("caps the panel height so the page stays visible on a phone", () => {
    expect(css).toMatch(
      /max-block-size:\s*min\(\s*var\(--lufia-setup-guide-dock-panel-max-block-size, 70dvh\)/,
    );
  });

  it("gives the floating launcher an opaque surface", () => {
    expect(css).toMatch(/\.root \.launcher[^{]*{[^}]*var\(--lufia-color-bg-surface-solid\)/);
    expect(css).toContain("box-shadow: var(--lufia-shadow-md)");
  });

  it("drops the movement under reduced motion", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain("animation-name: setup-guide-dock-fade");
    expect(css.slice(css.indexOf("@keyframes setup-guide-dock-fade"))).not.toMatch(
      /@keyframes setup-guide-dock-fade\s*{[^}]*transform/,
    );
  });

  it("makes the panel the surface and the clip of a complete guide's steps", () => {
    const panelRule = css.match(/\n\.panel \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(panelRule).toMatch(/position:\s*relative;/);
    expect(panelRule).toMatch(/isolation:\s*isolate;/);
    expect(panelRule).toMatch(/overflow-y:\s*auto;/);
    expect(panelRule).toMatch(/background:\s*var\(--lufia-color-bg-surface-solid\);/);
  });
});

describe("SetupGuideDock with a complete guide", () => {
  it("keeps every step row inside the dialog, in an open body, with nothing collapsing", () => {
    const done = steps.map((step) => ({ ...step, status: "done" as const }));
    render(
      <SetupGuideDock
        label="Setup guide"
        done={2}
        total={2}
        panelLabel="Setup guide panel"
        closeLabel="Minimise the guide"
        defaultOpen
      >
        {guide({ steps: done, recentlyCompleted: ["team"], complete: { title: "All steps done" } })}
      </SetupGuideDock>,
    );
    const dialog = screen.getByRole("dialog", { name: "Setup guide panel" });
    const items = within(dialog).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    // The rows sit in the guide's body, which a docked guide never collapses: no exit animation can run on it.
    for (const item of items) {
      expect(item.closest('[data-state="closed"][inert]')).toBeNull();
      expect(dialog.contains(item)).toBe(true);
    }
    expect(within(dialog).getByText("All steps done", { selector: "p" })).toBeInTheDocument();
  });
});
