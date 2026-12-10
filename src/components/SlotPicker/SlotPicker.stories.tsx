import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeMatrix } from "../../docs/ThemeMatrix";
import { SlotPicker, type SlotPickerDay } from "./SlotPicker";

const times = ["09:00", "09:30", "10:00", "10:30", "11:00", "14:00", "14:30", "15:00"];

const days: SlotPickerDay[] = [
  {
    key: "2030-03-11",
    label: "Mon 11",
    slots: times.map((t, i) => ({ key: `2030-03-11T${t}`, label: t, disabled: i === 1 })),
  },
  {
    key: "2030-03-12",
    label: "Tue 12",
    slots: times.slice(2, 6).map((t) => ({ key: `2030-03-12T${t}`, label: t })),
  },
  { key: "2030-03-13", label: "Wed 13", slots: [] },
  { key: "2030-03-14", label: "Thu 14", slots: times.map((t) => ({ key: `2030-03-14T${t}`, label: t })) },
  {
    key: "2030-03-15",
    label: "Fri 15",
    slots: times.slice(0, 3).map((t) => ({ key: `2030-03-15T${t}`, label: t })),
  },
  {
    key: "2030-03-18",
    label: "Mon 18",
    slots: times.slice(4).map((t) => ({ key: `2030-03-18T${t}`, label: t })),
  },
  { key: "2030-03-19", label: "Tue 19", slots: times.map((t) => ({ key: `2030-03-19T${t}`, label: t })) },
  { key: "2030-03-20", label: "Wed 20", slots: times.map((t) => ({ key: `2030-03-20T${t}`, label: t })) },
];

const meta = {
  title: "Components/Forms/SlotPicker",
  component: SlotPicker,
  parameters: { layout: "padded" },
  args: {
    days,
    daysLabel: "Choose a day",
    slotsLabel: "Available times",
    timezoneLabel: "Times shown in your time zone (UTC+1)",
    emptyDayLabel: "No times are free on this day.",
    noDaysLabel: "There are no times to book right now.",
  },
} satisfies Meta<typeof SlotPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Preselected: Story = { args: { defaultValue: "2030-03-14T10:00" } };
/** A day without slots shows the empty label instead of a grid. */
export const EmptyDay: Story = { args: { defaultDay: "2030-03-13" } };
/** Slots that are taken stay visible, struck through and announced as unavailable. */
export const TakenSlots: Story = {
  args: {
    days: [
      {
        key: "d1",
        label: "Mon 11",
        slots: times.map((t, i) => ({ key: `d1-${t}`, label: t, disabled: i % 2 === 0 })),
      },
    ],
  },
};
export const NothingToBook: Story = { args: { days: [] } };
export const Disabled: Story = { args: { disabled: true, defaultValue: "2030-03-11T09:00" } };
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState("");
    const [day, setDay] = useState("2030-03-12");
    return (
      <div style={{ display: "grid", gap: "1rem" }}>
        <SlotPicker {...args} value={value} onValueChange={setValue} day={day} onDayChange={setDay} />
        <output>{value ? `Chosen: ${value}` : "Nothing chosen"}</output>
      </div>
    );
  },
};
/** With `name`, the chosen slot key is submitted by a plain form. */
export const InsideForm: Story = {
  args: { name: "slot", defaultValue: "2030-03-12T10:00" },
  render: (args) => (
    <form onSubmit={(event) => event.preventDefault()} style={{ display: "grid", gap: "1rem" }}>
      <SlotPicker {...args} />
      <div>
        <button type="submit">Book</button> <button type="reset">Reset</button>
      </div>
    </form>
  ),
};
/** At 320px the row of days scrolls inside the component and the slots wrap into fewer columns. */
export const Phone320: Story = {
  args: { defaultValue: "2030-03-14T10:00" },
  globals: { viewport: { value: "w320", isRotated: false } },
};
/** Flush against the viewport edges, with no padding around it: the picker must not make the page overflow. */
export const FullBleed: Story = {
  args: { defaultValue: "2030-03-14T10:00", required: true },
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "w320", isRotated: false } },
  // The preview surface pads every story: cancel it so the picker really touches the viewport edges.
  decorators: [
    (Story) => (
      <div style={{ margin: "calc(var(--lufia-space-4) * -1)" }}>
        <Story />
      </div>
    ),
  ],
};
/** Required, with a hint, inside a form: submitting with nothing chosen shows the message. */
export const RequiredWithHint: Story = {
  args: {
    name: "slot",
    required: true,
    requiredMessage: "Choose a time to continue.",
    hint: "You can change it later.",
  },
  render: (args) => (
    <form onSubmit={(event) => event.preventDefault()} style={{ display: "grid", gap: "1rem" }}>
      <SlotPicker {...args} />
      <div>
        <button type="submit">Book</button>
      </div>
    </form>
  ),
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
  args: { defaultValue: "2030-03-11T09:00" },
  render: (args) => (
    <ThemeMatrix>
      <SlotPicker {...args} />
    </ThemeMatrix>
  ),
};
