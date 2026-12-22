import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { PlusIcon } from "../../docs/demo";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { FileTextIcon } from "../Icon/icons";
import { Thumbnail } from "../Thumbnail";
import { PageHeader } from "./PageHeader";

const actions = (
  <Button variant="primary" iconStart={<PlusIcon size={16} />}>
    New report
  </Button>
);

const meta = {
  title: "Components/Navigation/PageHeader",
  component: PageHeader,
  parameters: { layout: "padded" },
  args: {
    // Demos use h2 so the docs page, whose header is the one h1, keeps a valid outline. The component's default is 1.
    headingLevel: 2,
    eyebrow: "Reports",
    title: "Quarterly overview",
    description: "Totals for the period, grouped by team, with the changes since last quarter.",
    actions,
  },
  argTypes: { headingLevel: { control: "inline-radio", options: [1, 2, 3, 4, 5, 6] } },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const TitleOnly: Story = { args: { eyebrow: undefined, description: undefined, actions: undefined } };
export const WithoutActions: Story = { args: { actions: undefined } };
export const WithoutEyebrow: Story = { args: { eyebrow: undefined } };
export const SectionHeading: Story = { args: { headingLevel: 2 } };
export const LongText: Story = {
  args: {
    title:
      "A page title that is long enough to need several lines on a narrow screen without breaking the layout",
    description:
      "A description that runs on for a while so that the text column has to wrap and the actions move below it when there is no more room to keep them on the same row.",
  },
};
/** Eyebrow colour, font family, case, size, tracking, a leading dash and the title's size and tracking are component tokens. */
export const ThemedByTokens: Story = {
  decorators: [
    (Story) => (
      <div
        style={
          {
            "--lufia-page-header-eyebrow-color": "var(--lufia-color-text-accent)",
            "--lufia-page-header-eyebrow-tracking": "0.16em",
            "--lufia-page-header-eyebrow-dash-size": "1.5rem",
            "--lufia-page-header-eyebrow-dash-gap": "0.5rem",
            "--lufia-page-header-eyebrow-dash-thickness": "2px",
            "--lufia-page-header-eyebrow-weight": "var(--lufia-font-weight-bold)",
            "--lufia-page-header-eyebrow-font-family": "var(--lufia-font-family-body)",
            "--lufia-page-header-eyebrow-transform": "none",
            "--lufia-page-header-eyebrow-size": "var(--lufia-font-size-sm)",
            "--lufia-page-header-title-tracking": "-0.02em",
            "--lufia-page-header-title-size": "2.5rem",
          } as React.CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
};
export const Phone320: Story = { globals: { viewport: { value: "w320", isRotated: false } } };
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
      <PageHeader {...args} />
    </ThemeMatrix>
  ),
};

/** For work pages: a smaller title, tighter spacing, the description clamped on phones and the actions beside the title when they fit. */
export const Compact: Story = { args: { density: "compact" } };
export const CompactPhone320: Story = {
  args: { density: "compact" },
  globals: { viewport: { value: "w320", isRotated: false } },
};
export const CompactPhone390: Story = {
  args: { density: "compact" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
/** A long description is cut at two lines under 40rem and shown whole from there up. */
export const CompactLongText: Story = {
  args: { ...LongText.args, density: "compact" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const CompactHiddenDescription: Story = {
  args: { density: "compact", narrowDescription: "hide" },
  globals: { viewport: { value: "w390", isRotated: false } },
};
export const CompactRightToLeft: Story = {
  args: { density: "compact" },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
export const CompactAllThemes: Story = {
  args: { density: "compact" },
  render: (args) => (
    <ThemeMatrix>
      <PageHeader {...args} />
    </ThemeMatrix>
  ),
};

/**
 * A theme that sets the ordinary title size keeps a smaller compact title. The second pair also sets
 * `--lufia-page-header-compact-title-size`, which decides it.
 */
export const CompactThemedByTokens: Story = {
  render: (args) => (
    <>
      {[
        { "--lufia-page-header-title-size": "1.25rem" },
        { "--lufia-page-header-title-size": "2.5rem", "--lufia-page-header-compact-title-size": "1.75rem" },
      ].map((tokens, index) => (
        <div key={index} style={tokens as React.CSSProperties}>
          <PageHeader {...args} title="Comfortable title" eyebrow={undefined} description={undefined} />
          <PageHeader
            {...args}
            density="compact"
            title="Compact title"
            eyebrow={undefined}
            description={undefined}
          />
        </div>
      ))}
    </>
  ),
};

/** `leading` puts a face beside the title. It is decorative: the title names the record. */
export const WithLeading: Story = {
  args: {
    eyebrow: "People",
    title: "Ada Lovelace",
    description: "Analyst, joined March 2021. Works with the reporting and planning teams.",
    leading: <Avatar name="Ada Lovelace" size="xl" />,
    actions: <Button>Edit</Button>,
  },
};
/** A text shorter than the face is centred on it. */
export const WithLeadingTitleOnly: Story = {
  args: { ...WithLeading.args, eyebrow: undefined, description: undefined },
};
export const WithLeadingCompact: Story = {
  args: { ...WithLeading.args, density: "compact", leading: <Avatar name="Ada Lovelace" size="lg" /> },
};
/** On a phone the description takes the full width under the face. */
export const WithLeadingPhone320: Story = {
  args: WithLeading.args,
  globals: { viewport: { value: "w320", isRotated: false } },
};
export const WithLeadingCompactPhone390: Story = {
  args: WithLeadingCompact.args,
  globals: { viewport: { value: "w390", isRotated: false } },
};
/** The face stays level with the top of a long title. */
export const WithLeadingLongText: Story = {
  args: {
    ...LongText.args,
    eyebrow: "Files",
    leading: <Thumbnail size="xl" icon={<FileTextIcon size="1em" />} tint="4" />,
  },
};
export const WithLeadingRightToLeft: Story = {
  args: WithLeading.args,
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
