import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type CSSProperties } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { GridIcon, InboxIcon, UsersIcon } from "../../docs/demo";
import { Tabs, type TabsItem, type TabsProps } from "./Tabs";

const tabItems: TabsItem[] = [
  {
    key: "overview",
    label: "Overview",
    icon: <GridIcon size={16} />,
    panel: <p>Totals and what changed.</p>,
  },
  { key: "work", label: "Work", icon: <InboxIcon size={16} />, panel: <p>What needs attention today.</p> },
  { key: "people", label: "People", icon: <UsersIcon size={16} />, panel: <p>Everyone on the team.</p> },
  { key: "reports", label: "Reports", panel: <p>Scheduled and ad hoc reports.</p> },
];

const linkItems: TabsItem[] = tabItems.map((item) => ({ ...item, panel: undefined, href: `#${item.key}` }));

const manyItems: TabsItem[] = Array.from({ length: 12 }, (_, index) => ({
  key: `section-${index}`,
  label: `Section number ${index + 1}`,
  panel: <p>Content of section {index + 1}.</p>,
}));

/** Holds the chosen key in state for the stories that show a URL-driven set, as a router would. */
function Linked({ delay = 0, ...props }: TabsProps & { delay?: number }) {
  const [value, setValue] = useState(props.value);
  return (
    <div
      onClickCapture={(event) => {
        const link = (event.target as HTMLElement).closest("a");
        if (!link) return;
        event.preventDefault();
        if (link.getAttribute("aria-disabled") === "true") return;
        const next = link.getAttribute("href")!.slice(1);
        // A delay stands in for a server-rendered route that takes a moment to arrive.
        if (delay > 0) setTimeout(() => setValue(next), delay);
        else setValue(next);
      }}
    >
      <Tabs {...props} value={value} />
    </div>
  );
}

const meta = {
  title: "Components/Navigation/Tabs",
  component: Tabs,
  parameters: { layout: "padded" },
  argTypes: {
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    activation: { control: "inline-radio", options: ["automatic", "manual"] },
  },
  args: { label: "Sections", items: tabItems },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 40rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Automatic activation: an arrow key focuses and chooses. */
export const Default: Story = {};
/** Arrow keys only browse; Enter or Space chooses. Use it when showing a panel is slow. */
export const ManualActivation: Story = { args: { activation: "manual" } };
export const Vertical: Story = { args: { orientation: "vertical" } };
export const DisabledTab: Story = {
  args: { items: tabItems.map((item) => (item.key === "work" ? { ...item, disabled: true } : item)) },
};
/** Panels of tabs that are not chosen stay in the DOM, hidden, so their state survives. */
export const KeepMounted: Story = {
  args: {
    keepMounted: true,
    items: tabItems.map((item) => ({ ...item, panel: <input aria-label={`${item.key} note`} /> })),
  },
};
export const Controlled: Story = {
  args: { value: "people" },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <Tabs {...args} value={value} onValueChange={setValue} />;
  },
};
/** When the tabs do not fit, the row scrolls sideways inside itself; the page does not widen. */
export const Overflow: Story = {
  args: { items: manyItems },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 20rem)" }}>
        <Story />
      </div>
    ),
  ],
};
/** Every item has an `href`: a `<nav>` of links through the provider's link component, the current one `aria-current="page"`. */
export const Links: Story = {
  args: { items: linkItems, value: "overview" },
  render: (args) => <Linked {...args} />,
};
/**
 * The route takes 1.2 s to arrive, as on a server-rendered page. Pressing a link marks it pending at once (`data-pending`): it
 * takes the selected colour and the indicator slides to it, then settles when `aria-current` moves. Modified clicks are ignored.
 */
export const LinksDelayedNavigation: Story = {
  args: { items: linkItems, value: "overview" },
  render: (args) => <Linked {...args} delay={1200} />,
};
export const LinksVerticalDelayedNavigation: Story = {
  args: { items: linkItems, value: "work", orientation: "vertical" },
  render: (args) => <Linked {...args} delay={1200} />,
};
export const LinksVertical: Story = {
  args: { items: linkItems, value: "work", orientation: "vertical" },
  render: (args) => <Linked {...args} />,
};
/** Nine tabs on a phone with the sixth current: the strip opens scrolled to a link boundary so it is in view, fades the edges that hide more, and a swipe snaps a link to the start edge clear of the fade. */
export const ActiveLateLinks: Story = {
  args: {
    items: Array.from({ length: 9 }, (_, index) => ({
      key: `page-${index + 1}`,
      label: `Page ${index + 1}`,
      href: `#page-${index + 1}`,
    })),
    value: "page-6",
  },
  render: (args) => <Linked {...args} />,
  globals: { viewport: { value: "w390", isRotated: false } },
};
/** The same strip in right-to-left: it opens scrolled toward the start edge (the right), on a link boundary. */
export const ActiveLateLinksRightToLeft: Story = {
  ...ActiveLateLinks,
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
/**
 * The third of eight pages current on a phone. It already fits from the start, so the strip stays at the start and the first
 * link is whole; choosing a link further along scrolls to a link boundary at the fade edge, never mid-word.
 */
export const ActiveEarlyLinks: Story = {
  args: {
    items: [
      "Overview",
      "Deliveries",
      "Inspections",
      "Certificates",
      "Equipment",
      "Training",
      "Documents",
      "Settings",
    ].map((label) => ({ key: label.toLowerCase(), label, href: `#${label.toLowerCase()}` })),
    value: "inspections",
  },
  render: (args) => <Linked {...args} />,
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const ActiveLateTabs: Story = {
  args: { items: manyItems, defaultValue: "section-7" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const Phone320: Story = {
  args: { items: manyItems },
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
/**
 * An accent-coloured selected label. Use `--lufia-color-text-accent` (checked at 4.5:1 on every surface, in every theme and
 * mode), never `--lufia-color-accent-default`, which is a fill colour and falls below AA as text on a dark surface.
 */
export const AccentSelected: Story = {
  decorators: [
    (Story) => (
      <div style={{ "--lufia-tabs-selected-color": "var(--lufia-color-text-accent)" } as CSSProperties}>
        <Story />
      </div>
    ),
  ],
};
export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <Tabs {...args} />
    </ThemeMatrix>
  ),
};
