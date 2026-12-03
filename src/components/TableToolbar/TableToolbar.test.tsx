import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { LufiaProvider } from "../LufiaProvider";
import { TableToolbar } from "./TableToolbar";

const filters = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
];

describe("TableToolbar", () => {
  it("names the clear button from the provider, and lets the prop win", () => {
    const { rerender } = render(
      <LufiaProvider labels={{ clearSearch: "Limpar pesquisa" }}>
        <TableToolbar search="abc" onSearchChange={() => {}} searchPlaceholder="Search" />
      </LufiaProvider>,
    );
    expect(screen.getByRole("button", { name: "Limpar pesquisa" })).toBeInTheDocument();
    rerender(
      <LufiaProvider labels={{ clearSearch: "Limpar pesquisa" }}>
        <TableToolbar
          search="abc"
          onSearchChange={() => {}}
          searchPlaceholder="Search"
          clearSearchLabel="Apagar"
        />
      </LufiaProvider>,
    );
    expect(screen.getByRole("button", { name: "Apagar" })).toBeInTheDocument();
  });

  it("keeps the English clear label without a provider", () => {
    render(<TableToolbar search="abc" onSearchChange={() => {}} searchPlaceholder="Search" />);
    expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
  });

  it("exposes filters as toggle buttons and reports changes", async () => {
    const onFilterChange = vi.fn();
    const user = userEvent.setup();
    render(<TableToolbar filters={filters} activeFilter="all" onFilterChange={onFilterChange} />);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(onFilterChange).toHaveBeenCalledWith("open");
  });

  it("renders the search field only when a handler is provided", () => {
    const { rerender } = render(<TableToolbar filters={filters} />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    rerender(<TableToolbar onSearchChange={() => {}} searchPlaceholder="Search items" />);
    expect(screen.getByRole("searchbox", { name: "Search items" })).toBeInTheDocument();
  });

  it("reports typing and clears through a labelled button", async () => {
    const onSearchChange = vi.fn();
    const user = userEvent.setup();
    render(
      <TableToolbar
        search="abc"
        onSearchChange={onSearchChange}
        searchPlaceholder="Search"
        clearSearchLabel="Clear"
      />,
    );
    await user.type(screen.getByRole("searchbox"), "d");
    expect(onSearchChange).toHaveBeenLastCalledWith("abcd");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onSearchChange).toHaveBeenLastCalledWith("");
  });

  it("hides the clear button while the field is empty", () => {
    render(<TableToolbar search="" onSearchChange={() => {}} searchPlaceholder="Search" />);
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  });

  it("renders extra children between chips and search", () => {
    render(
      <TableToolbar filters={filters} onSearchChange={() => {}} searchPlaceholder="Search">
        <select aria-label="Owner" />
      </TableToolbar>,
    );
    expect(screen.getByRole("combobox", { name: "Owner" })).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <TableToolbar
        filters={filters}
        activeFilter="open"
        search="x"
        onSearchChange={() => {}}
        searchPlaceholder="Search"
        clearSearchLabel="Clear"
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("TableToolbar filter dropdown and control height", () => {
  const css = readFileSync("src/components/TableToolbar/TableToolbar.module.css", "utf8").replace(
    /\s+/g,
    " ",
  );

  it("adds no dropdown without filtersLabel", () => {
    render(<TableToolbar filters={filters} activeFilter="all" />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("renders a named dropdown of the same filters that shows the active one and reports a pick", async () => {
    const onFilterChange = vi.fn();
    const user = userEvent.setup();
    render(
      <TableToolbar
        filters={filters}
        activeFilter="all"
        onFilterChange={onFilterChange}
        filtersLabel="Filter by status"
      />,
    );
    const select = screen.getByRole("combobox", { name: "Filter by status" });
    expect(select).toHaveValue("all");
    await user.selectOptions(select, "open");
    expect(onFilterChange).toHaveBeenCalledWith("open");
  });

  it("collapses the chips under 40rem of the toolbar's own width and keeps them otherwise", () => {
    expect(css).toMatch(
      /@container lufia-toolbar \(width < 40rem\) \{ \.chips\[data-collapsible\] \{ display: none; \} \.filterSelect \{ display: inline-flex; \} \}/,
    );
    expect(css).toMatch(/\.filterSelect \{ display: none; \}/);
    expect(css).toContain("container: lufia-toolbar / inline-size;");
  });

  it("gives chips and the search field the one toolbar control height", () => {
    expect(css).toMatch(/\.chip \{[^}]*min-block-size: var\(--toolbar-control-height\);/);
    expect(css).toMatch(/\.search \{[^}]*min-block-size: var\(--toolbar-control-height\);/);
    expect(css).toContain("--toolbar-control-height: var(--lufia-control-height-sm);");
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{ \.toolbar \{ --toolbar-control-height: var\(--lufia-target-touch/,
    );
  });

  it("has no axe violations with the dropdown", async () => {
    const { container } = render(
      <TableToolbar
        filters={filters}
        activeFilter="all"
        filtersLabel="Filter by status"
        search=""
        onSearchChange={() => {}}
        searchPlaceholder="Search"
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
