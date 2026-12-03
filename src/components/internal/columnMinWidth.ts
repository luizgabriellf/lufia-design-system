import type { CSSProperties } from "react";

/**
 * Carries a table column's minimum width as a custom property. The Table stylesheet applies it in table layout and drops
 * it in card mode. A number is pixels (converted to rem); a string is any CSS length. Internal: not part of the public API.
 */
export function withMinWidth(
  style: CSSProperties | undefined,
  minWidth: number | string | undefined,
): CSSProperties | undefined {
  if (minWidth === undefined || minWidth === "") return style;
  const value = typeof minWidth === "number" ? `${minWidth / 16}rem` : minWidth;
  return { ...style, "--table-col-min": value } as CSSProperties;
}
