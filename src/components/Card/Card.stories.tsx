import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { Badge } from "../Badge";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { DetailSectionCard } from "../DetailSectionCard";
import { SectionHeader } from "../SectionHeader";
import { Table, TableBody, TableHead, TableRow, Td, Th } from "../Table";
import { Card, CardInset } from "./Card";

const meta = {
  title: "Components/Data display/Card",
  component: Card,
  parameters: { layout: "padded" },
  args: {
    title: "Quarterly report",
    children: "Totals for the period, grouped by team, with the changes since last quarter.",
  },
  argTypes: {
    padding: { control: "inline-radio", options: ["none", "sm", "md", "lg"] },
    headingLevel: { control: "inline-radio", options: [2, 3, 4, 5, 6] },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(100%, 24rem)" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithHeaderAction: Story = { args: { headerAction: <Badge tone="success">Approved</Badge> } };
export const WithFooter: Story = {
  args: {
    footer: (
      <>
        <Button size="sm" variant="primary">
          Open
        </Button>
        <Button size="sm" variant="ghost">
          Share
        </Button>
      </>
    ),
  },
};
export const WithDescription: Story = { args: { description: "Updated every night at 02:00." } };
/** The body spans the card; the header and footer keep their padding. For lists and tables with their own rows. */
export const Flush: Story = {
  args: {
    description: "Updated every night at 02:00.",
    headerAction: <Badge tone="info">3 new</Badge>,
    children: (
      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {["North", "South", "East"].map((name) => (
          <li
            key={name}
            style={{
              padding: "0.625rem 1.25rem",
              borderBlockStart: "1px solid var(--lufia-color-border-subtle)",
            }}
          >
            {name}
          </li>
        ))}
      </ul>
    ),
    flush: true,
  },
};
/** `CardInset` gives a paragraph beside flush content the card's body padding, and follows the `padding` prop. */
export const FlushWithInset: Story = {
  args: {
    description: "Updated every night at 02:00.",
    flush: true,
    children: (
      <>
        <CardInset>Totals are in euros and exclude pending invoices.</CardInset>
        <Table caption="Regions">
          <TableHead>
            <TableRow>
              <Th>Region</Th>
              <Th>Total</Th>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <Td>North</Td>
              <Td>120</Td>
            </TableRow>
            <TableRow>
              <Td>South</Td>
              <Td>95</Td>
            </TableRow>
          </TableBody>
        </Table>
      </>
    ),
  },
};
/** `divider` draws a rule under the header. Its colour is `--lufia-card-divider-color`. */
export const Divider: Story = { args: { description: "Updated every night at 02:00.", divider: true } };
/** The card's spacing and shadow are component tokens, so an app can restyle every card from one place. */
export const ThemedByTokens: Story = {
  args: { divider: true },
  decorators: [
    (Story) => (
      <div
        style={
          {
            inlineSize: "min(100%, 24rem)",
            "--lufia-card-header-padding": "1rem 1.5rem",
            "--lufia-card-body-padding-block": "1.25rem",
            "--lufia-card-body-padding-inline": "1.5rem",
            "--lufia-card-shadow": "var(--lufia-shadow-lg)",
          } as React.CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
};
/** A `section` named by its own title: assistive technology lists it as a region. */
export const NamedRegion: Story = {
  args: { as: "section", titleId: "card-named-region-title", "aria-labelledby": "card-named-region-title" },
};
/** `as="li"` makes the card an item of a list the app renders; the parent must be a `ul` or `ol`. */
export const ListItem: Story = {
  args: { as: "li" },
  decorators: [
    (StoryFn) => (
      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
        <StoryFn />
      </ul>
    ),
  ],
};
/** On a narrow card the action drops under the title once the title side would be narrower than the token allows. */
export const WrappingHeaderAction: Story = {
  args: {
    description: "The last ninety days, grouped by team",
    headerAction: (
      <Button size="sm" variant="secondary">
        Export as spreadsheet
      </Button>
    ),
  },
  decorators: [
    (StoryFn) => (
      <div style={{ inlineSize: "17rem", ["--lufia-card-heading-min-inline-size" as string]: "9rem" }}>
        <StoryFn />
      </div>
    ),
  ],
};
export const BodyOnly: Story = { args: { title: undefined } };
/** The whole card is the hit area of one link, the title. The ring shows on the card. */
export const Interactive: Story = { args: { href: "#report", headerAction: <Badge tone="info">New</Badge> } };
/** A button in the footer sits above the stretched link and keeps working on its own. */
export const InteractiveWithFooterButton: Story = {
  args: {
    href: "#report",
    footer: (
      <Button size="sm" variant="secondary">
        Download
      </Button>
    ),
  },
};
/** Controls and links in the body are lifted above the stretched link and work with a mouse. */
export const InteractiveWithBodyControls: Story = {
  args: {
    href: "#report",
    children: (
      <>
        Totals for the period. <a href="#glossary">What is a total?</a>{" "}
        <Button size="sm" variant="secondary">
          Refresh
        </Button>
      </>
    ),
  },
};
export const PaddingNone: Story = { args: { padding: "none" } };
export const PaddingSmall: Story = { args: { padding: "sm" } };
export const PaddingLarge: Story = { args: { padding: "lg" } };
export const LongText: Story = {
  args: {
    title: "A card title long enough that it has to wrap onto several lines in a narrow column",
    href: "#long",
    children:
      "A body that keeps going and going so the card has to grow with its content instead of clipping it: a short sentence, a longer one, and then a final line.",
    headerAction: <Badge tone="warning">Expires soon</Badge>,
  },
};
export const Phone320: Story = {
  args: Interactive.args,
  globals: { viewport: { value: "w320", isRotated: false } },
};
export const RightToLeft: Story = {
  args: Interactive.args,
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
      <div style={{ display: "grid", gap: "0.75rem" }}>
        <Card {...args} headerAction={<Badge tone="success">Approved</Badge>} />
        <Card {...args} href="#report" footer={<Button size="sm">Download</Button>} />
      </div>
    </ThemeMatrix>
  ),
};

/**
 * A header with an action: the title's first line is centred on the action, whether the title fits on one line or wraps.
 * `Card`, `SectionHeader` and `DetailSectionCard` align the same way.
 */
export const HeaderActionAlignment: Story = {
  render: () => {
    const short = "Contact";
    const long = "A header title long enough that it wraps onto several lines in a narrow column";
    return (
      <div
        data-testid="header-alignment"
        style={{ display: "grid", gap: "1rem", inlineSize: "22rem", maxInlineSize: "100%" }}
      >
        {[short, long].map((title) => (
          <Card key={`card-${title}`} title={title} headerAction={<Button size="sm">Edit</Button>}>
            Body
          </Card>
        ))}
        {[short, long].map((title) => (
          <SectionHeader key={`section-${title}`} title={title} actions={<Button size="sm">Edit</Button>} />
        ))}
        {[short, long].map((title) => (
          <DetailSectionCard key={`detail-${title}`} title={title} action={<Button size="sm">Edit</Button>}>
            Body
          </DetailSectionCard>
        ))}
      </div>
    );
  },
};

/** A `leading` slot at the start of the header, for the face of the record the card is about. */
export const WithLeading: Story = {
  args: {
    title: "Ada Lovelace",
    description: "Analyst, joined March 2021",
    leading: <Avatar name="Ada Lovelace" size="lg" />,
    headerAction: <Badge tone="success">Active</Badge>,
    children: "Body of the card.",
  },
};

export const WithLeadingInteractive: Story = {
  args: { ...WithLeading.args, href: "#record", headerAction: undefined },
};
