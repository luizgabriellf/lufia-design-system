import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type CSSProperties } from "react";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { ChartIcon, GridIcon, InboxIcon, SettingsIcon, UsersIcon } from "../../docs/demo";
import { LufiaProvider } from "../LufiaProvider";
import { PeerNav, type PeerNavGroup, type PeerNavItem, type PeerNavProps } from "./PeerNav";

const tabItems: PeerNavItem[] = [
  {
    key: "overview",
    label: "Overview",
    description: "Totals and what changed",
    icon: <GridIcon size={18} />,
  },
  { key: "work", label: "Work", description: "What needs attention today", icon: <InboxIcon size={18} /> },
  { key: "people", label: "People", description: "Everyone on the team", icon: <UsersIcon size={18} /> },
];

const linkItems: PeerNavItem[] = tabItems.map((item) => ({ ...item, href: `#${item.key}` }));

const manyItems: PeerNavItem[] = [
  ...linkItems,
  {
    key: "reports",
    label: "Reports",
    description: "Scheduled and ad hoc",
    icon: <ChartIcon size={18} />,
    href: "#reports",
  },
  {
    key: "settings",
    label: "Settings",
    description: "Preferences for this workspace",
    icon: <SettingsIcon size={18} />,
    href: "#settings",
  },
];

const groups: PeerNavGroup[] = [
  { key: "daily", label: "Daily", description: "What happens every day" },
  { key: "compliance", label: "Compliance", description: "Records and checks" },
  { key: "purchasing", label: "Purchasing" },
];

const groupedItems: PeerNavItem[] = [
  { ...linkItems[0]!, group: "daily" },
  { ...linkItems[1]!, group: "daily" },
  { ...linkItems[2]!, group: "compliance" },
  { ...manyItems[3]!, group: "compliance" },
  { ...manyItems[4]!, group: "purchasing" },
];

/** Keeps the chosen key in state so the stories behave like a router would. */
function Stateful(props: PeerNavProps<unknown>) {
  const [value, setValue] = useState(props.value);
  return (
    <PeerNav
      {...props}
      value={value}
      onValueChange={(key, event) => {
        event?.preventDefault();
        setValue(key);
      }}
    />
  );
}

const meta = {
  title: "Components/Navigation/PeerNav",
  component: PeerNav,
  parameters: { layout: "padded" },
  args: { label: "Dashboard views", items: linkItems, value: "overview" },
  render: (args) => <Stateful {...args} />,
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 61rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PeerNav>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every item has an `href`: a `<nav>` of links, the current one marked `aria-current="page"`. */
export const Links: Story = {};
/** An item without an `href` makes the whole set a tablist with arrow-key navigation. */
export const Tabs: Story = { args: { items: tabItems } };
/**
 * `href` can be any value the `linkComponent` on `LufiaProvider` accepts, such as a typed route object. The provider's link
 * receives it unchanged; this one turns it into a string.
 */
export const ObjectHref: Story = {
  args: {
    items: tabItems.map((item) => ({ ...item, href: { pathname: `/${item.key}` } })),
  },
  decorators: [
    (Story) => (
      <LufiaProvider
        linkComponent={({ href, children, ...rest }) => (
          <a {...rest} href={`#${(href as unknown as { pathname: string }).pathname}`}>
            {children}
          </a>
        )}
      >
        <Story />
      </LufiaProvider>
    ),
  ],
};
export const WithoutDescriptions: Story = {
  args: { items: linkItems.map((item) => ({ ...item, description: undefined })) },
};
export const WithoutIcons: Story = {
  args: { items: linkItems.map((item) => ({ ...item, icon: undefined })) },
};
export const TwoViews: Story = { args: { items: linkItems.slice(0, 2) } };
export const DisabledItem: Story = {
  args: { items: linkItems.map((item) => (item.key === "people" ? { ...item, disabled: true } : item)) },
};
/** Five or more items scroll instead of squeezing the labels, with a fade on the edge that hides more. */
export const ManyItems: Story = { args: { items: manyItems, value: "reports" } };
export const LongText: Story = {
  args: {
    items: linkItems.map((item) => ({
      ...item,
      label: `${item.label} with a considerably longer label`,
      description: `${item.description} and a description that is much too long to fit on one line`,
    })),
  },
};
/** `layout="scroll"` sizes each item to its label, so long labels stay on one line and the strip scrolls. */
export const LongLabelsScroll: Story = {
  args: {
    layout: "scroll",
    items: linkItems.map((item) => ({ ...item, label: `${item.label} with a considerably longer label` })),
  },
};
/** Nine views with long text: one line each for label and description, equal heights, and a scrolling strip. */
export const NineLongItemsScroll: Story = {
  args: {
    layout: "scroll",
    value: "item-3",
    items: [
      ["Pending", "Without a delivery or signature"],
      ["Upcoming replacements", "Planned for the next thirty days"],
      ["By person", "One row each, with a spreadsheet"],
      ["Stock movements", "Everything received and issued"],
      ["Expiring certificates", "Sorted by the nearest expiry date of all"],
      ["Returns", "Items handed back"],
      ["Costs by team", "Spending for the current period"],
      ["Exceptions", "Records that need a second look"],
      ["An exceptionally long view name that reaches past the maximum width", "History of every change"],
    ].map(([label, description], index) => ({
      key: `item-${index}`,
      label: label!,
      description,
      href: `#item-${index}`,
      icon: <GridIcon size={18} />,
    })),
  },
};
/** A word too long for its share of the row breaks inside the item instead of running into the next one. */
export const LongWordFit: Story = {
  args: {
    layout: "fit",
    items: linkItems.map((item) => ({ ...item, label: "Incomprehensibilities" })),
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "26rem" }}>
        <Story />
      </div>
    ),
  ],
};
export const Phone320: Story = {
  args: { items: manyItems.slice(0, 4) },
  globals: { viewport: { value: "w320", isRotated: false } },
};
/** Four items wrap into two rows of two on a phone, so each label keeps its width. */
export const PhoneTwoByTwo: Story = {
  args: { phoneGrid: "2x2" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
/** The consuming theme sets the --lufia-peer-nav-* variables; here they are set on the nav. */
export const ThemedByVariables: Story = {
  args: {
    style: {
      "--lufia-peer-nav-max-inline-size": "61rem",
      "--lufia-peer-nav-radius": "0.875rem",
      "--lufia-peer-nav-item-radius": "0.625rem",
      "--lufia-peer-nav-label-size": "0.9rem",
      "--lufia-peer-nav-label-line-height": "1.25",
      "--lufia-peer-nav-description-size": "0.74rem",
      "--lufia-peer-nav-disabled-opacity": "0.5",
      "--lufia-peer-nav-focus-width": "2.5px",
    } as CSSProperties,
  },
};
export const Phone390: Story = { globals: { viewport: { value: "w390", isRotated: false } } };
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
      <Stateful {...args} />
    </ThemeMatrix>
  ),
};
export const AllThemesTabs: Story = {
  args: { items: tabItems },
  render: AllThemes.render,
};

/** Links under short headings, inside one navigation landmark. Groups stack where they do not fit side by side. */
export const Grouped: Story = { args: { groups, items: groupedItems } };
export const GroupedPhone320: Story = {
  args: { groups, items: groupedItems },
  globals: { viewport: { value: "w320", isRotated: false } },
};

const compactGroups: PeerNavGroup[] = [...groups, { key: "people", label: "People" }];
const compactItems: PeerNavItem[] = [
  ...groupedItems,
  { key: "people-a", label: "Visitors", href: "#people-a", group: "people", icon: <UsersIcon size={18} /> },
  {
    key: "people-b",
    label: "Contractors",
    href: "#people-b",
    group: "people",
    icon: <UsersIcon size={18} />,
  },
  { key: "people-c", label: "Staff", href: "#people-c", group: "people", icon: <UsersIcon size={18} /> },
  {
    key: "daily-extra",
    label: "Handover",
    href: "#daily-extra",
    group: "daily",
    icon: <InboxIcon size={18} />,
  },
];

/** `phoneGroups="collapse"`: below 35rem only the group of the current item is open; the others are one row with a count. */
export const GroupedCompactPhone390: Story = {
  args: { groups: compactGroups, items: compactItems, phoneGroups: "collapse", value: "people-b" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const GroupedCompactPhone320: Story = {
  args: { groups: compactGroups, items: compactItems, phoneGroups: "collapse", value: "settings" },
  globals: { viewport: { value: "w320", isRotated: false } },
};
