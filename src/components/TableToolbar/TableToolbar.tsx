import type { HTMLAttributes, ReactNode } from "react";
import { Select } from "../Select";
import { SearchField } from "./SearchField";
import styles from "./TableToolbar.module.css";

export type FilterOption = {
  key: string;
  /** Already localised by the caller. */
  label: string;
};

export type TableToolbarProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** The filter chips, in order. Each is a toggle button; the one whose `key` equals `activeFilter` is pressed. */
  filters?: FilterOption[];
  /** `key` of the pressed filter chip. Controlled: the toolbar keeps no state, so update it from `onFilterChange`. */
  activeFilter?: string;
  /** Called with the `key` of the chip the user clicks, or of the option picked in the compact dropdown. */
  onFilterChange?: (key: string) => void;
  /**
   * Accessible name and empty choice text of the dropdown the filter chips collapse into when the toolbar is narrower
   * than 40rem ("Filter by status"), so a long chip set takes one control instead of wrapping onto many lines. The toolbar
   * measures its own width, not the window's. Without it the chips never collapse and wrap as before. The dropdown shows
   * `activeFilter` as its choice and reports through `onFilterChange`.
   */
  filtersLabel?: string;
  /** Current text of the search field. Controlled: update it from `onSearchChange`. Default `""`. */
  search?: string;
  /** The search field renders only when this handler is provided. */
  onSearchChange?: (value: string) => void;
  /** Placeholder of the search field. Default none. */
  searchPlaceholder?: string;
  /** Accessible name of the search field's clear button. Defaults to the provider's `labels.clearSearch`. */
  clearSearchLabel?: string;
  /** Layout variant: "inline" sits inside a surface (bottom border); "standalone" has outer spacing. */
  variant?: "inline" | "standalone";
  /** Extra controls, such as dropdowns for open-ended lists, rendered before the search box. */
  children?: ReactNode;
};

/**
 * Filter chips plus an optional search box for the top of a table or list. Every control shares one height (the compact
 * field height, the touch target on phones and touch screens). With `filtersLabel`, a toolbar under 40rem wide swaps the
 * chips for one dropdown of the same filters.
 */
export function TableToolbar({
  filters,
  activeFilter,
  onFilterChange,
  filtersLabel,
  search,
  onSearchChange,
  searchPlaceholder,
  clearSearchLabel,
  variant = "inline",
  className,
  children,
  ...rest
}: TableToolbarProps) {
  return (
    <div
      role="group"
      {...rest}
      className={[styles.toolbar, className].filter(Boolean).join(" ")}
      data-variant={variant}
    >
      {filters ? (
        <div className={styles.chips} data-collapsible={filtersLabel !== undefined ? "" : undefined}>
          {filters.map((filter) => {
            const active = activeFilter === filter.key;
            return (
              <button
                type="button"
                key={filter.key}
                className={styles.chip}
                data-active={active ? "true" : undefined}
                aria-pressed={active}
                onClick={() => onFilterChange?.(filter.key)}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {filters && filtersLabel !== undefined ? (
        <span className={styles.filterSelect}>
          <Select
            size="sm"
            aria-label={filtersLabel}
            placeholder={filtersLabel}
            value={activeFilter ?? ""}
            options={filters.map((filter) => ({ value: filter.key, label: filter.label }))}
            onChange={(event) => {
              if (event.target.value !== "") onFilterChange?.(event.target.value);
            }}
          />
        </span>
      ) : null}
      {children}
      {onSearchChange !== undefined && (
        <SearchField
          value={search ?? ""}
          onChange={onSearchChange}
          placeholder={searchPlaceholder ?? ""}
          clearLabel={clearSearchLabel}
        />
      )}
    </div>
  );
}
