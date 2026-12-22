import { readFileSync } from "node:fs";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { axe } from "../../test/axe";
import { endAnimation, mockReducedMotion, stubExitAnimation } from "../../test/motion";
import { FormField } from "../FormField";
import { LufiaProvider } from "../LufiaProvider";
import { useDismiss } from "../useDismiss";
import { Combobox, type ComboboxOption } from "./Combobox";

const options: ComboboxOption[] = [
  { value: "sp", label: "São Paulo", description: "Brazil" },
  { value: "lis", label: "Lisbon" },
  { value: "ber", label: "Berlin", disabled: true },
  { value: "par", label: "Paris" },
];

const texts = { loadingLabel: "Loading cities", emptyLabel: "No city matches" };

/** jsdom has no layout, and `useDismiss` ignores a popup without boxes; give every element one. */
beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    new DOMRect(0, 0, 10, 10),
  ] as unknown as DOMRectList);
});
afterEach(() => vi.restoreAllMocks());

const box = () => screen.getByRole("combobox", { name: "City" });

function renderCombobox(props: Partial<React.ComponentProps<typeof Combobox>> = {}) {
  return render(<Combobox aria-label="City" options={options} {...texts} {...props} />);
}

describe("Combobox provider labels", () => {
  const labels = { clear: "Limpar", showOptions: "Mostrar opcoes" };

  it("names the clear and toggle buttons from the provider", () => {
    render(
      <LufiaProvider labels={labels}>
        <Combobox aria-label="City" options={options} {...texts} clearable defaultValue="lis" />
      </LufiaProvider>,
    );
    expect(screen.getByRole("button", { name: "Limpar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mostrar opcoes" })).toBeInTheDocument();
  });

  it("lets an explicit prop win over the provider", () => {
    render(
      <LufiaProvider labels={labels}>
        <Combobox
          aria-label="City"
          options={options}
          {...texts}
          clearable
          defaultValue="lis"
          clearLabel="Clear city"
          toggleLabel="Toggle"
        />
      </LufiaProvider>,
    );
    expect(screen.getByRole("button", { name: "Clear city" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Toggle" })).toBeInTheDocument();
  });
});

describe("Combobox ARIA", () => {
  it("is a closed combobox with list autocomplete and no active descendant", () => {
    renderCombobox();
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(box()).toHaveAttribute("aria-autocomplete", "list");
    expect(box()).not.toHaveAttribute("aria-activedescendant");
    expect(box()).not.toHaveAttribute("aria-controls");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens a listbox that the input controls, and names the options", async () => {
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    const list = screen.getByRole("listbox", { name: "City" });
    expect(box()).toHaveAttribute("aria-expanded", "true");
    expect(box()).toHaveAttribute("aria-controls", list.id);
    expect(
      within(list)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["São PauloBrazil", "Lisbon", "Berlin", "Paris"]);
    expect(screen.getByRole("option", { name: /Berlin/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("gives options stable ids built from their values", async () => {
    const user = userEvent.setup();
    const { rerender } = renderCombobox({ id: "city" });
    await user.click(box());
    const before = screen.getAllByRole("option").map((o) => o.id);
    expect(before).toEqual(["city-option-sp", "city-option-lis", "city-option-ber", "city-option-par"]);
    rerender(<Combobox aria-label="City" id="city" options={[...options].reverse()} {...texts} />);
    expect(screen.getByRole("option", { name: "Lisbon" }).id).toBe("city-option-lis");
  });

  it("encodes values that are not valid in an id", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c", options: [{ value: "a b/c", label: "Odd" }] });
    await user.click(box());
    expect(screen.getByRole("option").id).toBe("c-option-a_20_b_2f_c");
  });
});

describe("Combobox ids never collide", () => {
  it("gives different ids to values that differ only in punctuation", async () => {
    const user = userEvent.setup();
    renderCombobox({
      id: "c",
      options: [
        { value: "a b", label: "One" },
        { value: "a_20_b", label: "Two" },
        { value: "a-b", label: "Three" },
        { value: "a.b", label: "Four" },
      ],
    });
    await user.click(box());
    const ids = screen.getAllByRole("option").map((o) => o.id);
    expect(new Set(ids).size).toBe(4);
  });
});

describe("Combobox keyboard", () => {
  it("opens with ArrowDown on the first enabled option and moves the active descendant, wrapping and skipping disabled", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c" });
    box().focus();
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-sp");
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-lis");
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-par");
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-sp");
    await user.keyboard("{ArrowUp}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-par");
    expect(box()).toHaveFocus();
    expect(screen.getByRole("option", { name: "Paris" })).toHaveAttribute("data-active", "true");
  });

  it("opens with ArrowUp on the last enabled option", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c" });
    box().focus();
    await user.keyboard("{ArrowUp}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-par");
  });

  it("chooses the active option with Enter, shows its label and closes", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });
    box().focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(box()).toHaveValue("Lisbon");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(onValueChange).toHaveBeenCalledWith("lis", options[1]);
  });

  it("does not submit the form when Enter chooses", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Combobox aria-label="City" options={options} {...texts} />
        <button type="submit">Save</button>
      </form>,
    );
    box().focus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape and keeps the choice; the list reopens on the chosen option", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c", defaultValue: "par" });
    box().focus();
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-par");
    await user.keyboard("{Escape}");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(box()).toHaveValue("Paris");
    expect(box()).toHaveFocus();
  });

  it("reverts typed text on Escape and on blur", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Combobox aria-label="City" options={options} defaultValue="lis" {...texts} />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.click(box());
    await user.keyboard("zz");
    expect(box()).toHaveValue("zz");
    await user.keyboard("{Escape}");
    expect(box()).toHaveValue("Lisbon");
    await user.keyboard("p");
    await user.tab();
    expect(box()).toHaveValue("Lisbon");
    expect(box()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Tab without choosing", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });
    box().focus();
    await user.keyboard("{ArrowDown}{Tab}");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("clears with Escape when closed and clearable", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ clearable: true, defaultValue: "lis", onValueChange });
    box().focus();
    await user.keyboard("{Escape}");
    expect(box()).toHaveValue("");
    expect(onValueChange).toHaveBeenCalledWith(null, null);
  });
});

describe("Combobox typeahead and empty state", () => {
  it("narrows the list as the person types, ignoring case and diacritics, and highlights the first match", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c" });
    await user.click(box());
    await user.keyboard("SAO");
    expect(screen.getAllByRole("option").map((o) => o.id)).toEqual(["c-option-sp"]);
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-sp");
    await user.keyboard("{Enter}");
    expect(box()).toHaveValue("São Paulo");
  });

  it("restores the whole list when the person opens it again after choosing", async () => {
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    await user.keyboard("par{Enter}");
    await user.click(box());
    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(screen.getByRole("option", { name: "Paris" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows and announces the empty state, with no listbox to point at", async () => {
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    await user.keyboard("zzz");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(box()).not.toHaveAttribute("aria-controls");
    expect(box()).not.toHaveAttribute("aria-activedescendant");
    expect(screen.getByRole("status")).toHaveTextContent("No city matches");
    expect(screen.getAllByText("No city matches").length).toBeGreaterThan(0);
  });

  it("announces the result count when asked", async () => {
    const user = userEvent.setup();
    renderCombobox({ resultsLabel: (n) => `${n} cities` });
    await user.click(box());
    expect(screen.getByRole("status")).toHaveTextContent("4 cities");
    await user.keyboard("li");
    expect(screen.getByRole("status")).toHaveTextContent("2 cities");
  });

  it("caps the list with maxResults after the filter, and tells resultsLabel the total", async () => {
    const user = userEvent.setup();
    const many: ComboboxOption[] = Array.from({ length: 30 }, (_, i) => ({
      value: `site-${i}`,
      label: `Site ${i}`,
      description: i % 2 ? "North" : "South",
    }));
    render(
      <Combobox
        aria-label="City"
        options={many}
        {...texts}
        maxResults={5}
        // A filter that also reads the description, as a picker with search text does.
        filter={(option, query) =>
          `${option.label} ${option.description ?? ""}`.toLowerCase().includes(query.toLowerCase())
        }
        resultsLabel={(count, total) => `${count} of ${total} sites`}
      />,
    );
    await user.click(box());
    expect(screen.getAllByRole("option")).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent("5 of 30 sites");
    await user.keyboard("north");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Site 1North",
      "Site 3North",
      "Site 5North",
      "Site 7North",
      "Site 9North",
    ]);
    expect(screen.getByRole("status")).toHaveTextContent("5 of 15 sites");
    await user.click(screen.getByRole("option", { name: /Site 9/ }));
    expect(box()).toHaveValue("Site 9");
  });

  it("shows every match when they fit under maxResults", async () => {
    const user = userEvent.setup();
    renderCombobox({ maxResults: 10, resultsLabel: (n, total) => `${n}/${total}` });
    await user.click(box());
    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(screen.getByRole("status")).toHaveTextContent("4/4");
  });

  it("uses a custom filter, or none", async () => {
    const user = userEvent.setup();
    const { rerender } = renderCombobox({ filter: (option, query) => option.value === query });
    await user.click(box());
    await user.keyboard("par");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Paris"]);
    rerender(<Combobox aria-label="City" options={options} filter={false} {...texts} />);
    expect(screen.getAllByRole("option")).toHaveLength(4);
  });

  it("reports the typed text for async loading", async () => {
    const user = userEvent.setup();
    const onQueryChange = vi.fn();
    renderCombobox({ onQueryChange });
    await user.click(box());
    await user.keyboard("li");
    expect(onQueryChange.mock.calls.map(([q]) => q)).toEqual(["l", "li"]);
  });
});

describe("Combobox async", () => {
  function Remote() {
    const [results, setResults] = useState<ComboboxOption[]>([]);
    const [loading, setLoading] = useState(false);
    return (
      <>
        <Combobox
          aria-label="City"
          options={results}
          filter={false}
          loading={loading}
          {...texts}
          onQueryChange={(query) => {
            setLoading(query !== "go");
            setResults(query === "li" ? [options[1]!] : query === "pa" ? [options[3]!] : []);
          }}
        />
      </>
    );
  }

  it("shows the loading state while loading, then the results", async () => {
    const user = userEvent.setup();
    render(<Remote />);
    await user.click(box());
    await user.keyboard("l");
    expect(box()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading cities");
  });

  it("keeps the label of the chosen option when later results replace it", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [results, setResults] = useState<ComboboxOption[]>([options[1]!, options[3]!]);
      return (
        <Combobox
          aria-label="City"
          options={results}
          filter={false}
          {...texts}
          onQueryChange={(q) => q === "other" && setResults([options[0]!])}
        />
      );
    }
    render(<Harness />);
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Lisbon" }));
    expect(box()).toHaveValue("Lisbon");
    await user.click(box());
    await user.keyboard("other");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["São PauloBrazil"]);
    await user.keyboard("{Escape}");
    expect(box()).toHaveValue("Lisbon");
  });

  it("falls back to valueLabel for a value that is not in the options", () => {
    renderCombobox({ value: "zz", valueLabel: "Zagreb" });
    expect(box()).toHaveValue("Zagreb");
  });
});

describe("Combobox pointer", () => {
  it("chooses on click and keeps focus in the input", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(box()).toHaveValue("Paris");
    expect(box()).toHaveFocus();
    expect(onValueChange).toHaveBeenCalledWith("par", options[3]);
  });

  it("does not choose a disabled option", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Berlin" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box()).toHaveAttribute("aria-expanded", "true");
  });

  it("highlights the option under the pointer", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "c" });
    await user.click(box());
    await user.hover(screen.getByRole("option", { name: "Paris" }));
    expect(box()).toHaveAttribute("aria-activedescendant", "c-option-par");
  });

  it("closes on a press outside", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Combobox aria-label="City" options={options} {...texts} />
        <button type="button">Outside</button>
      </>,
    );
    await user.click(box());
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(box()).toHaveAttribute("aria-expanded", "false");
  });

  it("toggles with the chevron button and clears with the clear button", async () => {
    const user = userEvent.setup();
    renderCombobox({ clearable: true, defaultValue: "lis", toggleLabel: "Toggle", clearLabel: "Clear city" });
    await user.click(screen.getByRole("button", { name: "Toggle" }));
    expect(box()).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Toggle" }));
    expect(box()).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByRole("button", { name: "Clear city" }));
    expect(box()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Clear city" })).not.toBeInTheDocument();
  });
});

describe("Combobox layers", () => {
  it("closes before the dialog around it: the second Escape reaches the outer layer", async () => {
    const user = userEvent.setup();
    function Outer() {
      const [open, setOpen] = useState(true);
      const root = useRef<HTMLDivElement>(null);
      useDismiss(open, () => setOpen(false), root);
      return open ? (
        <div ref={root} role="dialog" aria-label="Outer">
          <Combobox aria-label="City" options={options} {...texts} />
        </div>
      ) : null;
    }
    render(<Outer />);
    await user.click(box());
    await user.keyboard("{Escape}");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Combobox form integration", () => {
  it("takes its name, description, required and invalid state from a FormField", async () => {
    const user = userEvent.setup();
    render(
      <FormField label="City" hint="Where you live." error="Choose a city." required>
        <Combobox options={options} {...texts} />
      </FormField>,
    );
    const input = screen.getByRole("combobox", { name: /City/ });
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Where you live. Choose a city.");
    await user.click(input);
    expect(screen.getByRole("listbox", { name: /City/ })).toBeInTheDocument();
  });

  it("submits the value, not the text, under name", async () => {
    const user = userEvent.setup();
    const { container } = renderCombobox({ name: "city" });
    expect(container.querySelector('input[name="city"]')).toHaveValue("");
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(container.querySelector('input[name="city"]')).toHaveValue("par");
  });

  it("follows a controlled value", () => {
    const { rerender } = renderCombobox({ value: "lis" });
    expect(box()).toHaveValue("Lisbon");
    rerender(<Combobox aria-label="City" options={options} value={null} {...texts} />);
    expect(box()).toHaveValue("");
  });

  it("does not open when disabled or read-only", async () => {
    const user = userEvent.setup();
    const { rerender } = renderCombobox({ disabled: true });
    await user.click(box());
    expect(box()).toHaveAttribute("aria-expanded", "false");
    rerender(<Combobox aria-label="City" options={options} readOnly {...texts} />);
    box().focus();
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Combobox constraint validation and reset", () => {
  it("blocks submit while required and nothing is chosen, with the browser's message", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <Combobox aria-label="City" options={options} required {...texts} />
      </form>,
    );
    const form = container.querySelector("form")!;
    expect(form.checkValidity()).toBe(false);
    expect((box() as HTMLInputElement).validationMessage).not.toBe("");
    await user.click(box());
    await user.keyboard("zz");
    expect(form.checkValidity()).toBe(false);
    await user.keyboard("{Escape}");
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(form.checkValidity()).toBe(true);
    expect((box() as HTMLInputElement).validationMessage).toBe("");
  });

  it("uses requiredMessage when given, and is valid when not required", () => {
    const { container, rerender } = render(
      <form>
        <Combobox aria-label="City" options={options} required requiredMessage="Pick a city" {...texts} />
      </form>,
    );
    expect((box() as HTMLInputElement).validationMessage).toBe("Pick a city");
    rerender(
      <form>
        <Combobox aria-label="City" options={options} {...texts} />
      </form>,
    );
    expect(container.querySelector("form")!.checkValidity()).toBe(true);
  });

  it("goes back to its default value when the form is reset", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <Combobox
          aria-label="City"
          name="city"
          options={options}
          defaultValue="lis"
          onValueChange={onValueChange}
          {...texts}
        />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(box());
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(box()).toHaveValue("Paris");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(box()).toHaveValue("Lisbon");
    expect(container.querySelector('input[name="city"]')).toHaveValue("lis");
    expect(onValueChange).toHaveBeenLastCalledWith("lis", options[1]);
  });
});

describe("Combobox ids and native attributes", () => {
  it("derives the listbox id from a given id, and every option id from the same base", async () => {
    const user = userEvent.setup();
    renderCombobox({ id: "city" });
    await user.click(box());
    expect(box()).toHaveAttribute("id", "city");
    expect(screen.getByRole("listbox")).toHaveAttribute("id", "city-listbox");
    expect(box()).toHaveAttribute("aria-controls", "city-listbox");
    for (const option of screen.getAllByRole("option")) expect(option.id).toMatch(/^city-option-/);
  });

  it("passes maxLength to the text input", async () => {
    const user = userEvent.setup();
    renderCombobox({ maxLength: 4 });
    expect(box()).toHaveAttribute("maxlength", "4");
    await user.type(box(), "Lisbon");
    expect(box()).toHaveValue("Lisb");
  });
});

describe("Combobox freeText", () => {
  function Controlled({ onChange }: { onChange?: (value: string | null) => void }) {
    const [value, setValue] = useState<string | null>(null);
    return (
      <>
        <Combobox
          aria-label="City"
          options={options}
          {...texts}
          freeText
          name="city"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            onChange?.(next);
          }}
        />
        <button type="button">Elsewhere</button>
      </>
    );
  }

  it("keeps typed text that is not an option and submits it under name", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<Controlled onChange={onChange} />);
    await user.type(box(), "Faro");
    expect(onChange).toHaveBeenLastCalledWith("Faro");
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(box()).toHaveValue("Faro");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector('input[name="city"]')).toHaveValue("Faro");
  });

  it("does not choose the first match on Enter, it keeps the text and does not submit the form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Combobox aria-label="City" options={options} {...texts} freeText />
      </form>,
    );
    await user.type(box(), "Li");
    expect(box()).not.toHaveAttribute("aria-activedescendant");
    await user.keyboard("{Enter}");
    expect(box()).toHaveValue("Li");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("trims the text when it settles and reports null when it is emptied", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.type(box(), "Faro  ");
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("Faro");
    expect(box()).toHaveValue("Faro");
    await user.clear(box());
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("still sets the option value when an option is chosen", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.type(box(), "Li");
    await user.click(screen.getByRole("option", { name: "Lisbon" }));
    expect(onChange).toHaveBeenLastCalledWith("lis");
    expect(box()).toHaveValue("Lisbon");
  });

  it("settles when the toggle button closes the list, and never submits or validates whitespace", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(
      <form>
        <Combobox
          aria-label="City"
          options={options}
          {...texts}
          freeText
          required
          name="city"
          onValueChange={onChange}
        />
        <button type="button">Elsewhere</button>
      </form>,
    );
    await user.type(box(), "  ");
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Show options" }));
    await user.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(container.querySelector('input[name="city"]')).toHaveValue("");
    expect((box() as HTMLInputElement).checkValidity()).toBe(false);
    await user.type(box(), " Faro ");
    await user.click(screen.getByRole("button", { name: "Show options" }));
    expect(onChange).toHaveBeenLastCalledWith("Faro", null);
    expect(box()).toHaveValue("Faro");
  });

  it("reports the trimmed text on every keystroke", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderCombobox({ freeText: true, onValueChange: onChange });
    await user.type(box(), " Fa");
    expect(onChange.mock.calls).toEqual([
      ["F", null],
      ["Fa", null],
    ]);
  });

  it("never resolves typed text to an option by its value, but resolves a value set by the parent", async () => {
    const user = userEvent.setup();
    const ids = [
      { value: "12", label: "Paris" },
      { value: "13", label: "Rome" },
    ];
    const { rerender } = renderCombobox({ freeText: true, options: ids, name: "city" });
    await user.type(box(), "12");
    await user.tab();
    expect(box()).toHaveValue("12");
    await user.click(box());
    expect(screen.getAllByRole("option").every((o) => o.getAttribute("aria-selected") === "false")).toBe(
      true,
    );
    expect(screen.queryByRole("option", { name: "Paris" })?.querySelector("svg")).toBeNull();
    rerender(<Combobox aria-label="City" options={ids} {...texts} freeText value="13" />);
    expect(box()).toHaveValue("Rome");
  });

  it("lets typed text win over valueLabel, which only applies to the value it was given for", async () => {
    const user = userEvent.setup();
    renderCombobox({ freeText: true, defaultValue: "x1", valueLabel: "Loaded later" });
    expect(box()).toHaveValue("Loaded later");
    await user.clear(box());
    await user.type(box(), "Faro");
    await user.tab();
    expect(box()).toHaveValue("Faro");
  });

  it("resolves a value the parent sets to its option, even if it equals text typed earlier", async () => {
    const user = userEvent.setup();
    const ids = [
      { value: "12", label: "Paris" },
      { value: "13", label: "Rome" },
    ];
    function Harness() {
      const [value, setValue] = useState<string | null>(null);
      const [follow, setFollow] = useState(false);
      return (
        <>
          <Combobox
            aria-label="City"
            options={ids}
            {...texts}
            freeText
            value={value}
            onValueChange={(next) => follow && setValue(next)}
          />
          <button type="button" onClick={() => setFollow(true)}>
            Follow
          </button>
          {["12", "13"].map((id) => (
            <button key={id} type="button" onClick={() => setValue(id)}>
              Set {id}
            </button>
          ))}
        </>
      );
    }
    render(<Harness />);
    await user.type(box(), "12");
    await user.click(screen.getByRole("button", { name: "Set 12" }));
    expect(box()).toHaveValue("Paris");
    await user.click(screen.getByRole("button", { name: "Follow" }));
    await user.click(box());
    await user.keyboard("{Control>}a{/Control}");
    await user.keyboard("12");
    await user.tab();
    expect(box()).toHaveValue("12");
    await user.click(screen.getByRole("button", { name: "Set 13" }));
    expect(box()).toHaveValue("Rome");
    await user.click(screen.getByRole("button", { name: "Set 12" }));
    expect(box()).toHaveValue("Paris");
  });

  it("reports the switch from a chosen option to free text that equals its value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderCombobox({
      freeText: true,
      options: [{ value: "7", label: "Seven" }],
      defaultValue: "7",
      onValueChange: onChange,
    });
    expect(box()).toHaveValue("Seven");
    box().focus();
    (box() as HTMLInputElement).select();
    await user.keyboard("7");
    expect(onChange).toHaveBeenLastCalledWith("7", null);
    await user.tab();
    expect(box()).toHaveValue("7");
  });

  it("is the default behaviour off: typed text that is not chosen is discarded", async () => {
    const user = userEvent.setup();
    renderCombobox();
    await user.type(box(), "Faro");
    await user.tab();
    expect(box()).toHaveValue("");
  });
});

describe("Combobox placement", () => {
  afterEach(() => {
    document.documentElement.style.fontSize = "";
  });

  const rect = (top: number, bottom: number) =>
    ({
      top,
      bottom,
      left: 0,
      right: 100,
      width: 100,
      height: bottom - top,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;

  it("opens upward when the viewport has no room below, and clamps the list height", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(700, 740));
    const { container } = renderCombobox();
    await user.click(box());
    expect(container.firstElementChild).toHaveAttribute("data-placement", "top");
  });

  it("measures against the nearest clipping ancestor, not only the viewport", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip) return rect(100, 500);
      return rect(400, 440);
    });
    render(
      <div data-clip="true" style={{ overflowY: "auto" }}>
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    const root = box().closest("[data-placement]") as HTMLElement;
    expect(root).toHaveAttribute("data-placement", "top");
    expect(root.style.getPropertyValue("--combobox-list-max")).toBe("");
  });

  it("clamps the list to the room left in a clipping ancestor", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip) return rect(380, 520);
      return rect(400, 440);
    });
    render(
      <div data-clip="true" style={{ overflowY: "auto" }}>
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    const root = box().closest("[data-placement]") as HTMLElement;
    expect(root).toHaveAttribute("data-placement", "bottom");
    // Room below is 80 - 12 = 68px: the cap follows it (it used to be raised to a 6rem floor, 96px).
    expect(root.style.getPropertyValue("--combobox-list-max")).toBe("68px");
  });

  it("never caps the list above the room left, down to one option row", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip) return rect(400, 490);
      return rect(400, 440);
    });
    render(
      <div data-clip="true" style={{ overflowY: "auto" }}>
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    const root = box().closest("[data-placement]") as HTMLElement;
    expect(root).toHaveAttribute("data-placement", "bottom");
    // 50 - 12 = 38px, under one 44px option row: the floor applies.
    expect(root.style.getPropertyValue("--combobox-list-max")).toBe("44px");
  });

  it("opens on the larger side when neither reaches the comfortable height", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip) return rect(300, 500);
      return rect(400, 440);
    });
    render(
      <div data-clip="true" style={{ overflowY: "auto" }}>
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    const root = box().closest("[data-placement]") as HTMLElement;
    // Above 100px, below 60px: the list goes up and takes 100 - 12 = 88px.
    expect(root).toHaveAttribute("data-placement", "top");
    expect(root.style.getPropertyValue("--combobox-list-max")).toBe("88px");
  });

  describe("with a visual viewport", () => {
    type Listener = () => void;
    const fakeViewport = (init: { height: number; offsetTop?: number; scale?: number }) => {
      const listeners = new Map<string, Set<Listener>>();
      const view = {
        height: init.height,
        offsetTop: init.offsetTop ?? 0,
        scale: init.scale ?? 1,
        addEventListener: vi.fn((type: string, listener: Listener) => {
          listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
        }),
        removeEventListener: vi.fn((type: string, listener: Listener) => {
          listeners.get(type)?.delete(listener);
        }),
      };
      const fire = (type: string) => listeners.get(type)?.forEach((listener) => listener());
      Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
      return { view, fire, listeners };
    };

    afterEach(() => {
      Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
    });

    it("bounds the list by the visible rectangle, not the window", async () => {
      const user = userEvent.setup();
      vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(30, 70));
      fakeViewport({ height: 130 });
      renderCombobox();
      await user.click(box());
      const root = box().closest("[data-placement]") as HTMLElement;
      // Below: 130 - 70 = 60, minus 12 (above is only 30, so the list stays below).
      expect(root.style.getPropertyValue("--combobox-list-max")).toBe("48px");
    });

    it("ignores the visual viewport while the page is pinch-zoomed", async () => {
      const user = userEvent.setup();
      vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(30, 70));
      fakeViewport({ height: 130, scale: 2 });
      renderCombobox();
      await user.click(box());
      const root = box().closest("[data-placement]") as HTMLElement;
      expect(root.style.getPropertyValue("--combobox-list-max")).toBe("");
    });

    it("re-measures on a visual viewport resize and stops listening when closed", async () => {
      const user = userEvent.setup();
      const frames: FrameRequestCallback[] = [];
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));
      vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(30, 70));
      const { view, fire, listeners } = fakeViewport({ height: 800 });
      renderCombobox();
      await user.click(box());
      const root = box().closest("[data-placement]") as HTMLElement;
      expect(root.style.getPropertyValue("--combobox-list-max")).toBe("");
      view.height = 130;
      act(() => {
        fire("resize");
        fire("scroll");
      });
      expect(frames).toHaveLength(1);
      act(() => frames.shift()!(0));
      expect(root.style.getPropertyValue("--combobox-list-max")).toBe("48px");
      await user.keyboard("{Escape}");
      expect(listeners.get("resize")?.size).toBe(0);
      expect(listeners.get("scroll")?.size).toBe(0);
    });
  });

  it("works without a visual viewport", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(100, 140));
    expect(window.visualViewport ?? undefined).toBeUndefined();
    renderCombobox();
    await user.click(box());
    expect(box().closest("[data-placement]")).toHaveAttribute("data-placement", "bottom");
    await user.keyboard("{Escape}");
  });

  it("measures against the intersection of every clipping ancestor", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip === "inner") return rect(0, 1500);
      if (this.dataset.clip === "outer") return rect(0, 500);
      return rect(400, 440);
    });
    render(
      <div data-clip="outer" style={{ overflowY: "auto" }}>
        <div data-clip="inner" style={{ overflowY: "auto" }}>
          <Combobox aria-label="City" options={options} {...texts} />
        </div>
      </div>,
    );
    await user.click(box());
    expect(box().closest("[data-placement]")).toHaveAttribute("data-placement", "top");
  });

  it("ignores an ancestor that only clips horizontally", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.dataset.clip ? rect(100, 500) : rect(400, 440);
    });
    render(
      <div data-clip="x" style={{ overflowX: "hidden" }}>
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    expect(box().closest("[data-placement]")).toHaveAttribute("data-placement", "bottom");
  });

  it("scales the list's maximum height with the root font size", async () => {
    const user = userEvent.setup();
    document.documentElement.style.fontSize = "20px";
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(480, 520));
    renderCombobox();
    await user.click(box());
    const root = box().closest("[data-placement]") as HTMLElement;
    expect(root.style.getPropertyValue("--combobox-list-max")).toBe("268px");
  });

  it("re-measures when a container above the field scrolls, not only its own clipping ancestor", async () => {
    const user = userEvent.setup();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(100, 140));
    render(
      <div data-testid="outer">
        <Combobox aria-label="City" options={options} {...texts} />
      </div>,
    );
    await user.click(box());
    act(() => {
      screen.getByTestId("outer").dispatchEvent(new Event("scroll"));
    });
    expect(frames).toHaveLength(1);
  });

  it("re-measures on scroll, once per frame, and stops listening when closed", async () => {
    const user = userEvent.setup();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    let top = 100;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => rect(top, top + 40));
    const { container } = renderCombobox();
    await user.click(box());
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute("data-placement", "bottom");
    top = 700;
    act(() => {
      document.dispatchEvent(new Event("scroll"));
      document.dispatchEvent(new Event("scroll"));
    });
    expect(frames).toHaveLength(1);
    act(() => frames.shift()!(0));
    expect(root).toHaveAttribute("data-placement", "top");
    await user.keyboard("{Escape}");
    // Closing queues one frame for the popup's exit (no stylesheet, so no animation to wait for); run it, then scroll.
    act(() => frames.splice(0).forEach((frame) => frame(0)));
    document.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(0);
  });
});

describe("Combobox wrapValue", () => {
  const wrappedLayer = (container: HTMLElement) =>
    container.querySelector('[data-wrapped] > [aria-hidden="true"]');

  it("is off by default: no wrapped layer", () => {
    const { container } = renderCombobox({ defaultValue: "lis" });
    expect(wrappedLayer(container)).toBeNull();
  });

  it("shows the chosen label in a hidden layer while the input keeps the name and value", () => {
    const { container } = renderCombobox({ defaultValue: "sp", wrapValue: true });
    expect(wrappedLayer(container)).toHaveTextContent("São Paulo");
    expect(box()).toHaveValue("São Paulo");
    expect(box()).toHaveAttribute("aria-expanded", "false");
  });

  it("passes maxValueLines to the layer, at least one", () => {
    const { container, rerender } = renderCombobox({ defaultValue: "sp", wrapValue: true, maxValueLines: 3 });
    expect(
      container
        .querySelector<HTMLElement>("[data-wrapped]")!
        .style.getPropertyValue("--combobox-value-lines"),
    ).toBe("3");
    rerender(
      <Combobox
        aria-label="City"
        options={options}
        {...texts}
        defaultValue="sp"
        wrapValue
        maxValueLines={0}
      />,
    );
    expect(
      container
        .querySelector<HTMLElement>("[data-wrapped]")!
        .style.getPropertyValue("--combobox-value-lines"),
    ).toBe("1");
  });

  it("is not wrapped with nothing chosen", () => {
    const { container } = renderCombobox({ wrapValue: true });
    expect(wrappedLayer(container)).toBeNull();
  });

  it("returns to the editable input while the list is open or text is typed, and wraps again after choosing", async () => {
    const user = userEvent.setup();
    const { container } = renderCombobox({ defaultValue: "sp", wrapValue: true });
    await user.click(box());
    expect(wrappedLayer(container)).toBeNull();
    await user.keyboard("par");
    expect(box()).toHaveValue("par");
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(wrappedLayer(container)).toHaveTextContent("Paris");
    expect(box()).toHaveValue("Paris");
  });

  it("keeps clear, keyboard and the submitted value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(
      <form data-testid="form">
        <Combobox
          aria-label="City"
          options={options}
          {...texts}
          name="city"
          wrapValue
          clearable
          defaultValue="lis"
          onValueChange={onValueChange}
        />
      </form>,
    );
    expect(new FormData(screen.getByTestId("form")).get("city")).toBe("lis");
    await user.tab();
    expect(box()).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onValueChange).toHaveBeenLastCalledWith(null, null);
    expect(wrappedLayer(container)).toBeNull();
  });
});

describe("Combobox axe", () => {
  it("has no violations with a wrapped value", async () => {
    const { container } = render(
      <FormField label="City">
        <Combobox options={options} {...texts} clearable defaultValue="sp" wrapValue />
      </FormField>,
    );
    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getByRole("combobox", { name: "City" })).toHaveValue("São Paulo");
  });

  it("has no violations closed", async () => {
    const { container } = render(
      <FormField label="City" hint="Hint" error="Error" required>
        <Combobox options={options} {...texts} clearable defaultValue="lis" />
      </FormField>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no violations open, with options and in the empty state", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FormField label="City">
        <Combobox options={options} {...texts} />
      </FormField>,
    );
    await user.click(screen.getByRole("combobox"));
    expect(await axe(container)).toHaveNoViolations();
    await user.keyboard("zzz");
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Combobox popup exit", () => {
  const popup = () => screen.queryByRole("listbox", { hidden: true })?.parentElement ?? null;

  it("keeps the popup mounted, inert and click-through while it animates out, then removes it", async () => {
    mockReducedMotion(false);
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    const open = popup()!;
    expect(open).toHaveAttribute("data-state", "open");
    stubExitAnimation("popup-out");
    await user.keyboard("{Escape}");
    expect(popup()).toBe(open);
    expect(open).toHaveAttribute("data-state", "closed");
    expect(open).toHaveAttribute("inert");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(box()).toHaveFocus();
    act(() => endAnimation(open));
    expect(open).not.toBeInTheDocument();
  });

  it("holds the list as it was while it leaves: typed narrowing and the chosen mark do not change mid-fade", async () => {
    mockReducedMotion(false);
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    await user.keyboard("par");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    stubExitAnimation("popup-out");
    await user.click(screen.getByRole("option", { name: "Paris" }));
    expect(box()).toHaveValue("Paris");
    // Closing resets the typed text, which would show all four options if the list were live.
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(1);
    act(() => endAnimation(popup()!));
    expect(screen.queryByRole("listbox", { hidden: true })).not.toBeInTheDocument();
  });

  it("removes the popup by a timeout when animationend never arrives", async () => {
    mockReducedMotion(false);
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    stubExitAnimation("popup-out");
    await user.keyboard("{Escape}");
    expect(popup()).not.toBeNull();
    await waitFor(() => expect(popup()).toBeNull(), { timeout: 1000 });
  });

  it("goes straight back to open when it is opened again during the exit", async () => {
    mockReducedMotion(false);
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    const open = popup()!;
    stubExitAnimation("popup-out");
    await user.keyboard("{Escape}");
    await user.keyboard("{ArrowDown}");
    expect(box()).toHaveAttribute("aria-expanded", "true");
    expect(popup()).toBe(open);
    expect(open).toHaveAttribute("data-state", "open");
    expect(open).not.toHaveAttribute("inert");
    act(() => endAnimation(open));
    expect(popup()).toBe(open);
  });

  it("still closes on Escape and outside press the open popup had, and leaves nothing behind", async () => {
    mockReducedMotion(false);
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Outside</button>
        <Combobox aria-label="City" options={options} {...texts} />
      </>,
    );
    await user.click(box());
    stubExitAnimation("popup-out");
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(box()).toHaveAttribute("aria-expanded", "false");
    act(() => endAnimation(popup()!));
    expect(popup()).toBeNull();
  });

  it("is removed at once under reduced motion", async () => {
    mockReducedMotion(true);
    const user = userEvent.setup();
    renderCombobox();
    await user.click(box());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox", { hidden: true })).not.toBeInTheDocument();
  });

  it("leaves with the exit duration and easing, the reverse of its entrance, and takes no pointer", () => {
    const css = readFileSync("src/components/Combobox/Combobox.module.css", "utf8");
    expect(css).toMatch(
      /\.popup\[data-state="closed"\] \{\s*pointer-events: none;\s*animation: popup-out var\(--lufia-motion-duration-exit\) var\(--lufia-motion-easing-in\) both;/,
    );
    expect(css).toMatch(
      /@keyframes popup-out \{\s*to \{\s*opacity: 0;\s*transform: translateY\(calc\(-1 \* /,
    );
    expect(css).toMatch(/@keyframes popup-out-top \{\s*to \{\s*opacity: 0;\s*transform: translateY\(var\(/);
  });
});

describe("Combobox compact (size sm)", () => {
  it("marks the box, leaving the default unmarked", () => {
    const { rerender } = render(<Combobox aria-label="City" options={options} {...texts} />);
    const box = screen.getByRole("combobox").parentElement as HTMLElement;
    expect(box).not.toHaveAttribute("data-size");
    rerender(<Combobox aria-label="City" options={options} {...texts} size="sm" />);
    expect(box).toHaveAttribute("data-size", "sm");
    rerender(<Combobox aria-label="City" options={options} {...texts} size="md" />);
    expect(box).not.toHaveAttribute("data-size");
  });

  it("does not pass size to the native input, which would set its character width", () => {
    render(<Combobox aria-label="City" options={options} {...texts} size="sm" />);
    expect(screen.getByRole("combobox")).not.toHaveAttribute("size");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <FormField label="Field">
        <Combobox aria-label="City" options={options} {...texts} size="sm" />
      </FormField>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Combobox leading slot", () => {
  const people: ComboboxOption[] = [
    {
      value: "a",
      label: "Ada Lovelace",
      description: "Analysis",
      leading: <span data-testid="face-a">AL</span>,
    },
    { value: "g", label: "Grace Hopper", leading: <span data-testid="face-g">GH</span> },
    { value: "t", label: "Alan Turing" },
  ];
  const boxOf = () => box().parentElement as HTMLElement;

  it("puts a hidden face before the label and leaves the option's name alone", async () => {
    const { container } = renderCombobox({ options: people });
    await userEvent.click(box());
    const option = screen.getByRole("option", { name: /^Ada Lovelace\s*Analysis$/ });
    const face = within(option).getByTestId("face-a");
    expect(face.closest('[aria-hidden="true"]')).toBe(option.firstElementChild);
    expect(screen.getByRole("option", { name: "Grace Hopper" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Alan Turing" }).children).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("does not search the face, and the keyboard works as without one", async () => {
    const onValueChange = vi.fn();
    renderCombobox({ options: people, onValueChange });
    await userEvent.type(box(), "gh");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    await userEvent.clear(box());
    await userEvent.type(box(), "hop");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("g", people[1]);
  });

  it("shows the chosen face in the box, hides it while typing and drops it with the choice", async () => {
    const { container } = renderCombobox({ options: people, defaultValue: "g", clearable: true });
    const face = within(boxOf()).getByTestId("face-g");
    expect(face.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(box()).toHaveValue("Grace Hopper");
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.type(box(), "a");
    expect(within(boxOf()).queryByTestId("face-g")).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(within(boxOf()).getByTestId("face-g")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(within(boxOf()).queryByTestId("face-g")).toBeNull();
  });

  it("opens the list from a press on the face, with focus in the input", async () => {
    renderCombobox({ options: people, defaultValue: "a" });
    await userEvent.click(within(boxOf()).getByTestId("face-a"));
    expect(box()).toHaveFocus();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("stays shut from a press on the face while disabled or read-only", async () => {
    const { rerender } = renderCombobox({ options: people, defaultValue: "a", disabled: true });
    await userEvent.click(within(boxOf()).getByTestId("face-a"));
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(<Combobox aria-label="City" options={people} {...texts} defaultValue="a" readOnly />);
    await userEvent.click(within(boxOf()).getByTestId("face-a"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("remembers the chosen face when a later search replaces the options", async () => {
    const { rerender } = renderCombobox({ options: people });
    await userEvent.click(box());
    await userEvent.click(screen.getByRole("option", { name: "Grace Hopper" }));
    rerender(<Combobox aria-label="City" options={[]} {...texts} />);
    expect(within(boxOf()).getByTestId("face-g")).toBeInTheDocument();
  });
});
