import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { ProgressRing } from "./ProgressRing";

const meta = {
  title: "Components/Data display/ProgressRing",
  component: ProgressRing,
  parameters: { layout: "padded" },
  args: { value: 45, label: "Workspace setup" },
  argTypes: {
    tone: { control: "inline-radio", options: ["accent", "success", "warning", "danger", "neutral"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
  },
} satisfies Meta<typeof ProgressRing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { value: 0 } };
export const Complete: Story = { args: { value: 100, tone: "success" } };
export const Warning: Story = { args: { value: 85, tone: "warning" } };
export const Danger: Story = { args: { value: 97, tone: "danger" } };
export const CustomRange: Story = {
  args: { value: 3, max: 7, valueText: "3 of 7 steps", label: "Steps done" },
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
      <ProgressRing {...args} size="sm" />
      <ProgressRing {...args} size="md" />
      <ProgressRing {...args} size="lg" />
    </div>
  ),
};

export const WithCentreContent: Story = {
  args: { value: 3, max: 7, valueText: "3 of 7 steps", size: "lg", label: "Steps done" },
  render: (args) => <ProgressRing {...args}>3/7</ProgressRing>,
};

export const WithVisibleFigure: Story = {
  args: { value: 3, max: 7, valueText: "3 of 7 steps", label: "Steps done" },
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.875rem" }}>
      <ProgressRing {...args} size="sm" />
      <span>3 of 7 done</span>
    </div>
  ),
};

export const AnimatedChanges: Story = {
  args: { animateChanges: true, label: "Upload" },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
        <ProgressRing {...args} value={value} />
        <button type="button" onClick={() => setValue((v) => Math.max(0, v - 25))}>
          Less
        </button>
        <button type="button" onClick={() => setValue((v) => Math.min(100, v + 25))}>
          More
        </button>
      </div>
    );
  },
};

/** The arc draws in once on mount and `animateChanges` is removed under `prefers-reduced-motion`: the value is simply shown. */
export const ReducedMotion: Story = {
  args: { animateChanges: true },
  parameters: {
    docs: {
      description: { story: "Turn on reduced motion in the system settings: the arc is drawn at once." },
    },
  },
};

export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <ProgressRing {...args} />
    </div>
  ),
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <div style={{ display: "flex", gap: "0.75rem" }}>
        <ProgressRing {...args} />
        <ProgressRing {...args} tone="success" value={100} />
      </div>
    </ThemeMatrix>
  ),
};
