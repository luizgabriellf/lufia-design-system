import { render } from "@testing-library/react";
import { isValidElement, type ReactNode } from "react";
import type { ColumnChartPlotProps } from "./ColumnChartPlot";
import { ColumnChart } from "./ColumnChart";

const seen: ColumnChartPlotProps["tips"][] = [];

vi.mock("./ColumnChartPlot", () => ({
  ColumnChartPlot: ({ tips, children }: { tips: readonly ReactNode[]; children: ReactNode }) => {
    seen.push(tips);
    return <div>{children}</div>;
  },
}));

// The plot is a client component, so under a Server Component `tips` is serialised as an array prop. React warns about
// an unkeyed element in an array there, which the client render path never shows, so the prop is asserted directly.
describe("ColumnChart tooltip bodies", () => {
  it("passes one keyed element per column to the client plot", () => {
    seen.length = 0;
    render(
      <ColumnChart
        title="Deliveries"
        series={[{ key: "done", label: "Deliveries" }]}
        columns={[
          { key: "mon", label: "Mon", values: [4] },
          { key: "tue", label: "Tue", values: [8] },
        ]}
        interactive
      />,
    );
    const tips = seen.at(-1)!;
    expect(tips).toHaveLength(2);
    expect(tips.map((tip) => (isValidElement(tip) ? tip.key : null))).toEqual(["mon", "tue"]);
  });
});
