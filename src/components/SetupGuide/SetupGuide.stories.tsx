import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { Button } from "../Button";
import {
  SetupGuide,
  type SetupGuideGroup,
  type SetupGuideProps,
  type SetupGuideStatusLabels,
  type SetupGuideStep,
} from "./SetupGuide";

const statusLabels: SetupGuideStatusLabels = {
  todo: "To do",
  done: "Done",
  pending: "Waiting",
  unavailable: "Not available",
};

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
    status: "todo",
    meta: "1 min",
    action: cta("Send the link"),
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
  {
    key: "billing",
    title: "Add a payment method",
    description: "Needed once your trial ends.",
    status: "todo",
    meta: "2 min",
    action: cta("Add a card"),
  },
];

const groups: SetupGuideGroup[] = [
  { key: "account", title: "Your account" },
  { key: "workspace", title: "Your workspace" },
];

const grouped = steps.map((step, index) => ({ ...step, group: index < 2 ? "account" : "workspace" }));

const withStatus = (status: Record<string, SetupGuideStep["status"]>, list = steps) =>
  list.map((step) => (step.key in status ? { ...step, status: status[step.key]! } : step));

const formatProgress = (done: number, total: number) => `${done} of ${total} done`;

const meta = {
  title: "Components/Data display/SetupGuide",
  component: SetupGuide,
  parameters: { layout: "padded" },
  args: {
    title: "Set up your workspace",
    description: "Five quick steps to get the most out of it.",
    steps,
    progressLabel: "Setup progress",
    formatProgress,
    statusLabels,
    collapseLabel: "Minimise setup guide",
    expandLabel: "Show setup guide",
    dismissLabel: "Dismiss setup guide",
    onDismiss: () => {},
  },
  argTypes: {
    headingLevel: { control: "inline-radio", options: [2, 3, 4, 5] },
    steps: { control: false },
    groups: { control: false },
    complete: { control: false },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 36rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SetupGuide>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing done yet: the first step that is still to do opens by itself. */
export const Fresh: Story = {};

export const InProgress: Story = {
  args: { steps: withStatus({ email: "done", team: "done" }) },
};

export const WithGroups: Story = {
  args: { steps: withStatus({ email: "done" }, grouped), groups },
};

/** `pending` counts as not done and shows its note; `unavailable` is left out of the count (here 2 of 4). */
export const PendingAndUnavailable: Story = {
  args: {
    steps: [
      { ...steps[0]!, status: "done" },
      { ...steps[1]!, status: "done" },
      {
        ...steps[2]!,
        status: "pending",
        note: "We are checking your DNS records. This can take up to an hour.",
      },
      {
        ...steps[3]!,
        status: "unavailable",
        note: "Projects need the Team plan. Ask an owner to upgrade.",
      },
      steps[4]!,
    ],
    defaultExpandedKey: "domain",
  },
};

/** `recentlyCompleted` plays the check once and the bar moves; the app clears it after a moment. */
export const RecentlyCompleted: Story = {
  args: { steps: withStatus({ email: "done", team: "done" }), recentlyCompleted: ["team"] },
};

export const Complete: Story = {
  args: {
    steps: steps.map((step) => ({ ...step, status: "done" as const })),
    defaultExpandedKey: null,
    complete: {
      title: "You are all set",
      description: "Your workspace is ready. Invite more people whenever you like.",
      action: cta("Go to dashboard"),
    },
  },
};

export const Collapsed: Story = {
  args: { steps: withStatus({ email: "done" }), defaultCollapsed: true },
};

export const NoControls: Story = {
  args: {
    collapseLabel: undefined,
    expandLabel: undefined,
    dismissLabel: undefined,
    onDismiss: undefined,
    headingLevel: 3,
  },
};

/** Marking a step done in the guide animates the check and the bar, and a minimised guide keeps its progress. */
export const Interactive: Story = {
  render: function Render(args) {
    const [done, setDone] = useState<string[]>([]);
    const [recent, setRecent] = useState<string[]>([]);
    const [dismissed, setDismissed] = useState(false);
    const list: SetupGuideProps["steps"] = steps.map((step) => ({
      ...step,
      status: done.includes(step.key) ? "done" : "todo",
      action: done.includes(step.key) ? undefined : (
        <Button
          size="sm"
          onClick={() => {
            setDone((keys) => [...keys, step.key]);
            setRecent([step.key]);
          }}
        >
          Mark as done
        </Button>
      ),
    }));
    if (dismissed)
      return (
        <Button size="sm" onClick={() => setDismissed(false)}>
          Show the guide again
        </Button>
      );
    return (
      <SetupGuide
        {...args}
        steps={list}
        recentlyCompleted={recent}
        onDismiss={() => setDismissed(true)}
        complete={{ title: "You are all set", description: "Your workspace is ready." }}
      />
    );
  },
};

/** The check, the bar and the panels are drawn at once under `prefers-reduced-motion`: turn it on in the system settings. */
export const ReducedMotion: Story = {
  args: { steps: withStatus({ email: "done", team: "done" }), recentlyCompleted: ["team"] },
};

export const NarrowWidth: Story = {
  args: { steps: withStatus({ email: "done" }, grouped), groups },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "20rem" }}>
        <Story />
      </div>
    ),
  ],
};

export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <SetupGuide {...args} />
    </div>
  ),
};

export const AllThemes: Story = {
  args: { steps: withStatus({ email: "done" }) },
  render: (args) => (
    <ThemeMatrix>
      <SetupGuide {...args} />
    </ThemeMatrix>
  ),
};
