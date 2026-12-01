import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { SetupGuideLauncher } from "./SetupGuideLauncher";

const meta = {
  title: "Components/Navigation/SetupGuideLauncher",
  component: SetupGuideLauncher,
  parameters: { layout: "padded" },
  args: { label: "Setup guide", done: 3, total: 7, valueText: "3 of 7 steps done", onClick: () => {} },
  argTypes: { onClick: { control: false } },
} satisfies Meta<typeof SetupGuideLauncher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Fresh: Story = { args: { done: 0, valueText: "0 of 7 steps done" } };
export const Complete: Story = { args: { done: 7, valueText: "7 of 7 steps done" } };
export const WithAttention: Story = { args: { attention: true, attentionLabel: "New progress" } };
export const AsLink: Story = { args: { href: "/getting-started", onClick: undefined } };
export const NoSpokenValue: Story = { args: { valueText: undefined } };

/** In a narrow sidebar the label truncates and the ring and figure stay. */
export const NarrowContainer: Story = {
  args: { label: "Set up your workspace and invite the whole team" },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "11rem" }}>
        <Story />
      </div>
    ),
  ],
};

/** The dot fades in and the press scale are removed under `prefers-reduced-motion`. */
export const ReducedMotion: Story = { args: { attention: true, attentionLabel: "New progress" } };

export const Interactive: Story = {
  render: function Render(args) {
    const [done, setDone] = useState(3);
    return (
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
        <SetupGuideLauncher {...args} done={done} valueText={`${done} of 7 steps done`} attention />
        <button type="button" onClick={() => setDone((value) => Math.min(7, value + 1))}>
          Complete a step
        </button>
      </div>
    );
  },
};

export const AllThemes: Story = {
  args: { attention: true },
  render: (args) => (
    <ThemeMatrix>
      <SetupGuideLauncher {...args} />
    </ThemeMatrix>
  ),
};
