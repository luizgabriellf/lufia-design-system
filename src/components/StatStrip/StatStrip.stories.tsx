import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { StatTile } from "../StatTile";
import { StatStrip } from "./StatStrip";

const meta = {
  title: "Components/Data display/StatStrip",
  component: StatStrip,
  parameters: { layout: "padded" },
  args: { "aria-label": "Key figures", children: null },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 24rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StatStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

const tiles = (
  <>
    <StatTile layout="compact" label="Open items" value="128" />
    <StatTile layout="compact" label="Overdue" value="4" tone="danger" />
    <StatTile layout="compact" label="Due today" value="9" tone="warning" />
    <StatTile layout="compact" label="Completed" value="96%" tone="success" />
    <StatTile layout="compact" label="Waiting" value="0" quiet />
    <StatTile layout="compact" label="Unassigned" value="17" />
    <StatTile layout="compact" label="Blocked" value="2" href="#blocked" />
    <StatTile layout="compact" label="Reviews" value="31" onClick={() => {}} />
  </>
);

/** Eight compact tiles: one row, scrolled sideways, with the next tile peeking in at the edge. */
export const Default: Story = { render: (args) => <StatStrip {...args}>{tiles}</StatStrip> };
export const FewTiles: Story = {
  render: (args) => (
    <StatStrip {...args}>
      <StatTile layout="compact" label="Open items" value="128" />
      <StatTile layout="compact" label="Overdue" value="4" tone="danger" />
    </StatStrip>
  ),
};
/** Long single-word labels never break inside the word: the tile grows up to its max size, and a longer word is cut with an ellipsis. */
export const LongWords: Story = {
  render: (args) => (
    <StatStrip {...args}>
      <StatTile layout="compact" label="Employees" value="128" />
      <StatTile layout="compact" label="Establishments" value="14" />
      <StatTile layout="compact" label="Internationalisation" value="3" />
    </StatStrip>
  ),
};
export const Phone320: Story = {
  render: (args) => <StatStrip {...args}>{tiles}</StatStrip>,
  globals: { viewport: { value: "w320", isRotated: false } },
};
export const RightToLeft: Story = {
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  render: (args) => <StatStrip {...args}>{tiles}</StatStrip>,
};
export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <StatStrip {...args}>{tiles}</StatStrip>
    </ThemeMatrix>
  ),
};
