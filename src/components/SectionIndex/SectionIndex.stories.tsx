import type { ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { SectionIndex, type SectionIndexItem } from "./SectionIndex";

const sections: SectionIndexItem[] = [
  { id: "summary", label: "Summary" },
  { id: "findings", label: "Findings" },
  { id: "measurements", label: "Measurements" },
  { id: "recommendations", label: "Recommendations" },
  { id: "schedule", label: "Schedule" },
  { id: "appendix", label: "Appendix" },
];

/** The nav followed by one placeholder section per item, so a click has somewhere to go. */
function Page(args: ComponentProps<typeof SectionIndex>) {
  return (
    <div style={{ display: "grid", gap: 24 }}>
      <SectionIndex {...args} />
      {args.items.map((item) => (
        <section key={item.id} aria-labelledby={item.id} style={{ minBlockSize: "40vh" }}>
          <h2 id={item.id} style={{ scrollMarginBlockStart: "1rem" }}>
            {item.label}
          </h2>
          <p>Placeholder content for this section.</p>
        </section>
      ))}
    </div>
  );
}

const meta = {
  title: "Components/Navigation/SectionIndex",
  component: SectionIndex,
  parameters: { layout: "padded" },
  args: { label: "On this page", title: "On this page", items: sections },
} satisfies Meta<typeof SectionIndex>;

export default meta;
type Story = StoryObj<typeof meta>;

const render: Story["render"] = (args) => <Page {...args} />;

/** Each link targets the section's own heading, which receives focus. */
export const Default: Story = { render };
export const WithoutTitle: Story = { args: { title: undefined }, render };
export const Phone390: Story = { render, globals: { viewport: { value: "w390", isRotated: false } } };
export const Desktop1440: Story = {
  render,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "w1440", isRotated: false } },
};
export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <Page {...args} />
    </div>
  ),
};
export const AllThemes: Story = {
  render: (args) => (
    <ThemeMatrix>
      <SectionIndex {...args} />
    </ThemeMatrix>
  ),
};
