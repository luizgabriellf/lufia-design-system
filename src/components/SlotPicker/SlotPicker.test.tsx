import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { axe } from "../../test/axe";
import { SlotPicker, type SlotPickerDay } from "./SlotPicker";

const days: SlotPickerDay[] = [
  {
    key: "d1",
    label: "Mon 11",
    slots: [
      { key: "d1-0900", label: "09:00" },
      { key: "d1-0930", label: "09:30", disabled: true },
      { key: "d1-1000", label: "10:00" },
    ],
  },
  { key: "d2", label: "Tue 12", slots: [] },
  { key: "d3", label: "Wed 13", slots: [{ key: "d3-1400", label: "14:00" }] },
];

const props = {
  days,
  daysLabel: "Choose a day",
  slotsLabel: "Available times",
  timezoneLabel: "Times in Lisbon",
  emptyDayLabel: "Nothing free",
  noDaysLabel: "Nothing to book",
};

describe("SlotPicker", () => {
  it("renders two named radio groups and shows the first day with a free slot", () => {
    render(<SlotPicker {...props} />);
    const dayGroup = screen.getByRole("radiogroup", { name: "Choose a day" });
    expect(dayGroup).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radiogroup", { name: "Available times" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").filter((r) => r.className.includes("slot"))).toHaveLength(3);
  });

  it("states the time zone and links it to the slots", () => {
    render(<SlotPicker {...props} />);
    expect(screen.getByRole("radiogroup", { name: "Available times" })).toHaveAccessibleDescription(
      "Times in Lisbon",
    );
  });

  it("announces a taken slot as disabled and skips it with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<SlotPicker {...props} />);
    expect(screen.getByRole("radio", { name: "09:30" })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "09:00" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "09:00" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveFocus();
  });

  it("chooses a slot on click and reports its key", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SlotPicker {...props} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("radio", { name: "10:00" }));
    expect(onValueChange).toHaveBeenCalledWith("d1-1000");
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveAttribute("aria-checked", "true");
  });

  it("keeps one tab stop per group: the chosen slot, else the first enabled", async () => {
    const user = userEvent.setup();
    render(<SlotPicker {...props} />);
    const slots = ["09:00", "09:30", "10:00"].map((name) => screen.getByRole("radio", { name }));
    expect(slots.map((s) => s.tabIndex)).toEqual([0, -1, -1]);
    await user.click(slots[2]!);
    expect(slots.map((s) => s.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("moves between days with the arrow keys and swaps the slots", async () => {
    const user = userEvent.setup();
    const onDayChange = vi.fn();
    render(<SlotPicker {...props} onDayChange={onDayChange} />);
    screen.getByRole("radio", { name: "Mon 11" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Tue 12" })).toHaveFocus();
    expect(onDayChange).toHaveBeenCalledWith("d2");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Wed 13" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "14:00" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "09:00" })).not.toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveFocus();
  });

  it("shows the empty label for a day without slots", async () => {
    const user = userEvent.setup();
    render(<SlotPicker {...props} />);
    await user.click(screen.getByRole("radio", { name: "Tue 12" }));
    expect(screen.getByRole("status")).toHaveTextContent("Nothing free");
    expect(screen.queryByRole("radiogroup", { name: "Available times" })).not.toBeInTheDocument();
  });

  it("shows only the no-slots label when there are no days", () => {
    render(<SlotPicker {...props} days={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing to book");
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("shows the day of a preselected slot", () => {
    render(<SlotPicker {...props} defaultValue="d3-1400" />);
    expect(screen.getByRole("radio", { name: "Wed 13" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "14:00" })).toHaveAttribute("aria-checked", "true");
  });

  it("follows controlled value and day, and leaves the slot alone when the day changes", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState("d1-1000");
      const [day, setDay] = useState("d1");
      return <SlotPicker {...props} value={value} onValueChange={setValue} day={day} onDayChange={setDay} />;
    }
    render(<Harness />);
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "Wed 13" }));
    expect(screen.getByRole("radio", { name: "14:00" })).toHaveAttribute("aria-checked", "false");
    await user.click(screen.getByRole("radio", { name: "Mon 11" }));
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveAttribute("aria-checked", "true");
  });

  it("disables every day and slot", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SlotPicker {...props} disabled onValueChange={onValueChange} />);
    screen.getAllByRole("radio").forEach((radio) => expect(radio).toBeDisabled());
    await user.click(screen.getByText("10:00"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("submits the chosen key under name, and a reset restores the default", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <SlotPicker {...props} name="slot" defaultValue="d1-0900" />
        <button type="reset">Reset</button>
      </form>,
    );
    const form = container.querySelector("form")!;
    expect(new FormData(form).get("slot")).toBe("d1-0900");
    await user.click(screen.getByRole("radio", { name: "10:00" }));
    expect(new FormData(form).get("slot")).toBe("d1-1000");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(new FormData(form).get("slot")).toBe("d1-0900");
    expect(screen.getByRole("radio", { name: "09:00" })).toHaveAttribute("aria-checked", "true");
  });

  it("submits nothing while no slot is chosen", () => {
    const { container } = render(
      <form>
        <SlotPicker {...props} name="slot" />
      </form>,
    );
    expect(new FormData(container.querySelector("form")!).has("slot")).toBe(false);
  });

  it("dispatches a bubbling change event from the hidden input when the user chooses", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn((event: Event) => (event.target as HTMLInputElement).value);
    const { container } = render(
      <form>
        <SlotPicker {...props} name="slot" defaultValue="d1-0900" />
      </form>,
    );
    const form = container.querySelector("form")!;
    form.addEventListener("change", onChange);
    await user.click(screen.getByRole("radio", { name: "10:00" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveReturnedWith("d1-1000");
  });

  it("merges className, passes rest props and forwards the ref", () => {
    let node: HTMLDivElement | null = null;
    render(<SlotPicker {...props} className="extra" data-testid="root" ref={(n) => void (node = n)} />);
    expect(screen.getByTestId("root")).toHaveClass("extra");
    expect(node).toBe(screen.getByTestId("root"));
  });

  it("marks the entering animation only after the user changes the day", () => {
    render(<SlotPicker {...props} />);
    const group = () => screen.getByRole("radiogroup", { name: "Available times" });
    expect(group()).not.toHaveAttribute("data-entering");
    fireEvent.click(screen.getByRole("radio", { name: "Wed 13" }));
    expect(group()).toHaveAttribute("data-entering");
  });

  it("does not submit a chosen key that is no longer an enabled slot of days", () => {
    const { container, rerender } = render(
      <form>
        <SlotPicker {...props} name="slot" defaultValue="d1-1000" />
      </form>,
    );
    const form = container.querySelector("form")!;
    expect(new FormData(form).get("slot")).toBe("d1-1000");
    const taken = days.map((d) => ({
      ...d,
      slots: d.slots.map((s) => (s.key === "d1-1000" ? { ...s, disabled: true } : s)),
    }));
    rerender(
      <form>
        <SlotPicker {...props} days={taken} name="slot" defaultValue="d1-1000" />
      </form>,
    );
    expect(new FormData(form).has("slot")).toBe(false);
    const dropped = days.map((d) => ({ ...d, slots: d.slots.filter((s) => s.key !== "d1-1000") }));
    rerender(
      <form>
        <SlotPicker {...props} days={dropped} name="slot" defaultValue="d1-1000" />
      </form>,
    );
    expect(new FormData(form).has("slot")).toBe(false);
  });

  it("never reports an empty day key on a form reset, and reports a real defaultDay once", async () => {
    const user = userEvent.setup();
    const onDayChange = vi.fn();
    const { container, rerender } = render(
      <form>
        <SlotPicker {...props} onDayChange={onDayChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByRole("radio", { name: "Wed 13" }));
    onDayChange.mockClear();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(onDayChange).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
    rerender(
      <form>
        <SlotPicker {...props} defaultDay="d3" onDayChange={onDayChange} />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByRole("radio", { name: "Mon 11" }));
    onDayChange.mockClear();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(onDayChange).toHaveBeenCalledExactlyOnceWith("d3");
    expect(container.querySelector('[aria-checked="true"]')).toHaveTextContent("Wed 13");
  });

  it("animates only the day change the user made, not one the parent makes afterwards", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [day, setDay] = useState("d1");
      return (
        <>
          <SlotPicker {...props} day={day} onDayChange={setDay} />
          <button onClick={() => setDay("d3")}>Parent</button>
        </>
      );
    }
    render(<Harness />);
    const group = () => screen.getByRole("radiogroup", { name: "Available times" });
    await user.click(screen.getByRole("radio", { name: "Tue 12" }));
    await user.click(screen.getByRole("radio", { name: "Mon 11" }));
    expect(group()).toHaveAttribute("data-entering");
    await user.click(screen.getByRole("button", { name: "Parent" }));
    expect(screen.getByRole("radio", { name: "Wed 13" })).toHaveAttribute("aria-checked", "true");
    expect(group()).not.toHaveAttribute("data-entering");
  });

  it("keeps the shown day when a re-fetch takes its free slots, until the user changes it", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SlotPicker {...props} />);
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
    const refetched = days.map((d) =>
      d.key === "d1" ? { ...d, slots: d.slots.map((s) => ({ ...s, disabled: true })) } : d,
    );
    rerender(<SlotPicker {...props} days={refetched} />);
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "Wed 13" }));
    rerender(<SlotPicker {...props} days={refetched.map((d) => ({ ...d }))} />);
    expect(screen.getByRole("radio", { name: "Wed 13" })).toHaveAttribute("aria-checked", "true");
    // The shown day disappears from days: another one is shown.
    rerender(<SlotPicker {...props} days={days.filter((d) => d.key !== "d3")} />);
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
  });

  it("marks the day that holds the chosen slot while another day is shown", async () => {
    const user = userEvent.setup();
    render(<SlotPicker {...props} defaultValue="d1-1000" />);
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("data-has-value");
    await user.click(screen.getByRole("radio", { name: "Wed 13" }));
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("data-has-value");
    expect(screen.getByRole("radio", { name: "Wed 13" })).not.toHaveAttribute("data-has-value");
    await user.click(screen.getByRole("radio", { name: "14:00" }));
    expect(screen.getByRole("radio", { name: "Mon 11" })).not.toHaveAttribute("data-has-value");
    expect(screen.getByRole("radio", { name: "Wed 13" })).toHaveAttribute("data-has-value");
  });

  it("follows a controlled day: a parent that refuses or overrides it wins", async () => {
    const user = userEvent.setup();
    const onDayChange = vi.fn();
    const { rerender } = render(<SlotPicker {...props} day="d1" onDayChange={onDayChange} />);
    await user.click(screen.getByRole("radio", { name: "Wed 13" }));
    expect(onDayChange).toHaveBeenCalledWith("d3");
    expect(screen.getByRole("radio", { name: "Mon 11" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("radio", { name: "14:00" })).not.toBeInTheDocument();
    rerender(<SlotPicker {...props} day="d3" onDayChange={onDayChange} />);
    expect(screen.getByRole("radio", { name: "14:00" })).toBeInTheDocument();
  });

  it("keeps one status region mounted and changes its text", async () => {
    const user = userEvent.setup();
    render(<SlotPicker {...props} />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    await user.click(screen.getByRole("radio", { name: "Tue 12" }));
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Nothing free");
    await user.click(screen.getByRole("radio", { name: "Mon 11" }));
    expect(status).toBeEmptyDOMElement();
  });

  it("refuses a required form until an enabled slot is chosen, and shows the message", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <SlotPicker {...props} required requiredMessage="Pick a time" name="slot" />
      </form>,
    );
    const form = container.querySelector("form")!;
    expect(screen.getByRole("radiogroup", { name: "Available times" })).toHaveAttribute(
      "aria-required",
      "true",
    );
    expect(form.checkValidity()).toBe(false);
    expect(await screen.findByRole("alert")).toHaveTextContent("Pick a time");
    expect(screen.getByRole("radiogroup", { name: "Available times" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await user.click(screen.getByRole("radio", { name: "10:00" }));
    expect(form.checkValidity()).toBe(true);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not count a stale chosen key as satisfying required", () => {
    const taken = days.map((d) => ({ ...d, slots: d.slots.map((s) => ({ ...s, disabled: true })) }));
    const { container } = render(
      <form>
        <SlotPicker {...props} days={taken} required defaultValue="d1-1000" />
      </form>,
    );
    expect(container.querySelector("form")!.checkValidity()).toBe(false);
  });

  it("links hint and error to the slots", () => {
    render(<SlotPicker {...props} hint="Pick one" error="Not available" />);
    const group = screen.getByRole("radiogroup", { name: "Available times" });
    expect(group).toHaveAccessibleDescription("Times in Lisbon Pick one Not available");
    expect(group).toHaveAttribute("aria-invalid", "true");
  });

  it("does not show a chosen slot that was taken since as chosen, nor mark its day", () => {
    const taken = days.map((d) => ({
      ...d,
      slots: d.slots.map((s) => (s.key === "d1-1000" ? { ...s, disabled: true } : s)),
    }));
    render(<SlotPicker {...props} days={taken} defaultValue="d1-1000" />);
    expect(screen.getByRole("radio", { name: "10:00" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("radio", { name: "Mon 11" })).not.toHaveAttribute("data-has-value");
  });

  it("moves focus to the slots, not the days, after a refused required submit", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <SlotPicker {...props} required />
        <button type="submit">Book</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Book" }));
    expect(screen.getByRole("radio", { name: "09:00" })).toHaveFocus();
  });

  it("has no axe violations", async () => {
    const { container } = render(<SlotPicker {...props} defaultValue="d1-0900" name="slot" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no axe violations on an empty day, with no days, and disabled", async () => {
    const empty = render(<SlotPicker {...props} defaultDay="d2" />);
    expect(await axe(empty.container)).toHaveNoViolations();
    const none = render(<SlotPicker {...props} days={[]} />);
    expect(await axe(none.container)).toHaveNoViolations();
    const off = render(<SlotPicker {...props} disabled />);
    expect(await axe(off.container)).toHaveNoViolations();
  });
});
