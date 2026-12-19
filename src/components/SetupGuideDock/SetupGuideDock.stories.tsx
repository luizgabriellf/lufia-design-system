import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "../Button";
import { SetupGuide, type SetupGuideStep } from "../SetupGuide";
import { SetupGuideDock } from "./SetupGuideDock";

const cta = (label: string) => (
  <Button size="sm" variant="secondary">
    {label}
  </Button>
);

const steps: SetupGuideStep[] = [
  {
    key: "email",
    title: "Verify your email",
    description: "Confirm your address so we can reach you about your account.",
    status: "done",
  },
  {
    key: "team",
    title: "Invite your teammates",
    description: "Projects are better with others. Invite up to ten people for free.",
    status: "todo",
    meta: "2 min",
    action: cta("Invite teammates"),
  },
  {
    key: "domain",
    title: "Connect a domain",
    description: "Serve your workspace from your own address.",
    status: "todo",
    meta: "5 min",
    action: cta("Add a domain"),
  },
  {
    key: "project",
    title: "Create your first project",
    description: "Start from a template or from scratch.",
    status: "todo",
    meta: "3 min",
    action: cta("New project"),
  },
];

const guide = (
  props: {
    recentlyCompleted?: string[];
    steps?: SetupGuideStep[];
    complete?: { title: string; description?: string };
  } = {},
) => (
  <SetupGuide
    title="Set up your workspace"
    steps={steps}
    progressLabel="Setup progress"
    formatProgress={(done, total) => `${done} of ${total} done`}
    statusLabels={{ todo: "To do", done: "Done", pending: "Waiting", unavailable: "Not available" }}
    onDismiss={() => {}}
    dismissLabel="Dismiss the guide"
    {...props}
  />
);

const meta = {
  title: "Components/Navigation/SetupGuideDock",
  component: SetupGuideDock,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, iframeHeight: 640 } } },
  args: {
    label: "Setup guide",
    done: 1,
    total: 4,
    valueText: "1 of 4 steps done",
    panelLabel: "Setup guide",
    closeLabel: "Minimise the guide",
    children: guide(),
  },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof SetupGuideDock>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Only the launcher shows, in the bottom inline-end corner. */
export const Closed: Story = {};

/** The panel sits above the launcher. The page behind stays usable and a click outside does not close it. */
export const Open: Story = { args: { defaultOpen: true } };

/** A step that just became done plays its celebration when the panel opens. */
export const OpenWithCelebration: Story = {
  args: {
    defaultOpen: true,
    attention: true,
    attentionLabel: "New progress",
    children: guide({ recentlyCompleted: ["email"] }),
  },
};

/** Every step is done: the panel shows the complete message above the list, all inside its own surface. */
export const OpenComplete: Story = {
  args: {
    defaultOpen: true,
    done: 4,
    valueText: "4 of 4 steps done",
    children: guide({
      steps: steps.map((step) => ({ ...step, status: "done" as const })),
      recentlyCompleted: ["project"],
      complete: { title: "All available steps done", description: "Your workspace is ready." },
    }),
  },
};

export const Rtl: Story = {
  args: { defaultOpen: true },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};

/** At 320px the panel is the viewport minus its margins, and the page does not scroll sideways. */
export const NarrowViewport: Story = {
  args: { defaultOpen: true },
  globals: { viewport: { value: "w320", isRotated: false } },
};

/** An app raises the bottom offset above a floating bar through `--lufia-setup-guide-dock-inset-block-end`. */
export const RaisedBlockEndInset: Story = {
  args: { defaultOpen: true },
  decorators: [
    (Story) => (
      <div style={{ "--lufia-setup-guide-dock-inset-block-end": "5rem" } as React.CSSProperties}>
        <Story />
      </div>
    ),
  ],
};

export const Controlled: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <p style={{ padding: "1rem" }}>
          <Button onClick={() => setOpen(!open)}>
            {open ? "Close from the page" : "Open from the page"}
          </Button>
        </p>
        <SetupGuideDock {...args} open={open} onOpenChange={setOpen} />
      </>
    );
  },
};
