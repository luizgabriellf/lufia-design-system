import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { FilterLinks, type FilterLinksItem } from "./FilterLinks";

const statusItems: FilterLinksItem[] = [
  { key: "all", label: "All", href: "#all", count: 128 },
  { key: "open", label: "Open", href: "#open", count: 42 },
  { key: "waiting", label: "Waiting for reply", href: "#waiting", count: 7 },
  { key: "resolved", label: "Resolved", href: "#resolved", count: 79 },
  { key: "archived", label: "Archived", href: "#archived", count: 0 },
];

const meta = {
  title: "Components/Navigation/FilterLinks",
  component: FilterLinks,
  parameters: { layout: "padded" },
  args: { label: "Filter by status", items: statusItems, value: "open" },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 40rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FilterLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithoutCounts: Story = {
  args: { items: statusItems.map(({ key, label, href }) => ({ key, label, href })) },
};
export const NoneCurrent: Story = { args: { value: undefined } };
/** Many filters wrap onto more lines; the page does not gain a horizontal scrollbar. */
/** An item with `native` is a plain `<a>`, for a link that must do a full document navigation. */
export const NativeItem: Story = {
  args: {
    items: statusItems.map((item) => (item.key === "archived" ? { ...item, native: true } : item)),
  },
};

export const Wrapping: Story = {
  args: {
    items: Array.from({ length: 14 }, (_, index) => ({
      key: `f${index}`,
      label: `Category number ${index + 1}`,
      href: `#f${index}`,
      count: index * 3,
    })),
    value: "f2",
  },
};
/** Equal columns: each chip fills its cell, with the label at the start and the count at the end. */
export const Grid: Story = {
  args: {
    layout: "grid",
    value: "signature",
    items: [
      { key: "approvals", label: "Approvals", href: "?queue=approvals", count: 1 },
      { key: "ready", label: "Ready to hand over", href: "?queue=ready", count: 1 },
      { key: "signature", label: "Waiting for signature", href: "?queue=signature", count: 4 },
      { key: "exchanges", label: "Exchanges", href: "?queue=exchanges", count: 2 },
      { key: "review", label: "Certificates to review", href: "?queue=review", count: 2 },
      { key: "minimum", label: "Below minimum", href: "?queue=minimum", count: 6 },
      { key: "transfers", label: "Transfers waiting for an invoice", href: "?queue=transfers", count: 1 },
    ],
  },
};

export const GridPhone320: Story = {
  args: Grid.args,
  parameters: { viewport: { defaultViewport: "phone320" } },
};

export const Phone320: Story = {
  args: { items: statusItems },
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
};
export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <FilterLinks {...args} />
    </ThemeMatrix>
  ),
};

const manyItems: FilterLinksItem[] = Array.from({ length: 12 }, (_, index) => ({
  key: `f${index}`,
  label: `Category number ${index + 1}`,
  href: `#f${index}`,
  count: index * 3,
}));

/** Under 40rem the chips keep one line and scroll sideways, with a fade on the edge that has more; the current one is centred on load. From 40rem up the row wraps. */
export const Scroll: Story = {
  args: { layout: "scroll", items: manyItems, value: "f7" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const ScrollPhone320: Story = {
  args: { layout: "scroll", items: manyItems, value: "f0" },
  globals: { viewport: { value: "w320", isRotated: false } },
};
export const ScrollWithoutCounts: Story = {
  args: {
    layout: "scroll",
    items: manyItems.map(({ key, label, href }) => ({ key, label, href })),
    value: "f10",
  },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const ScrollRightToLeft: Story = {
  args: { layout: "scroll", items: manyItems, value: "f7" },
  globals: { viewport: { value: "w390", isRotated: false } },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
export const ScrollAllThemes: Story = {
  args: { layout: "scroll", items: manyItems, value: "f3" },
  globals: { viewport: { value: "w390", isRotated: false } },
  render: (args) => (
    <ThemeMatrix>
      <FilterLinks {...args} />
    </ThemeMatrix>
  ),
};
