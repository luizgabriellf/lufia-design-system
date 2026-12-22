import { render, screen } from "@testing-library/react";
import { axe } from "../../test/axe";
import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
  it("renders the title as a level 1 heading inside a header", () => {
    render(<PageHeader title="Overview" />);
    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
  });

  it("uses the requested heading level", () => {
    render(<PageHeader title="Overview" headingLevel={2} />);
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
  });

  it("renders eyebrow, description and actions only when given", () => {
    const { rerender } = render(<PageHeader title="T" />);
    expect(screen.queryByText("Section")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(
      <PageHeader
        title="T"
        eyebrow="Section"
        description="Some context"
        actions={<button type="button">New</button>}
      />,
    );
    expect(screen.getByText("Section")).toBeInTheDocument();
    expect(screen.getByText("Some context")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
  });

  it("passes className and rest props to the root", () => {
    render(<PageHeader title="T" className="extra" data-testid="h" />);
    expect(screen.getByTestId("h")).toHaveClass("extra");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <PageHeader title="T" eyebrow="E" description="D" actions={<button type="button">Act</button>} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("keeps the comfortable density and a shown description by default", () => {
    render(<PageHeader title="T" description="D" />);
    const header = screen.getByRole("banner");
    expect(header).toHaveAttribute("data-density", "comfortable");
    expect(header).toHaveAttribute("data-narrow-description", "show");
  });

  it("clamps the description on narrow screens in the compact density, unless told otherwise", () => {
    const { rerender } = render(<PageHeader title="T" description="D" density="compact" />);
    expect(screen.getByRole("banner")).toHaveAttribute("data-density", "compact");
    expect(screen.getByRole("banner")).toHaveAttribute("data-narrow-description", "clamp");
    rerender(<PageHeader title="T" description="D" density="compact" narrowDescription="hide" />);
    expect(screen.getByRole("banner")).toHaveAttribute("data-narrow-description", "hide");
    rerender(<PageHeader title="T" description="D" narrowDescription="clamp" />);
    expect(screen.getByRole("banner")).toHaveAttribute("data-narrow-description", "clamp");
  });

  it("has no axe violations in the compact density", async () => {
    const { container } = render(
      <PageHeader
        title="T"
        eyebrow="E"
        description="D"
        density="compact"
        narrowDescription="clamp"
        actions={<button type="button">Act</button>}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(["comfortable", "compact"] as const)(
    "puts a decorative leading slot before the heading, outside its name (%s)",
    async (density) => {
      const { container } = render(
        <PageHeader
          title="Ada Lovelace"
          eyebrow="People"
          description="Analyst"
          density={density}
          leading={<span data-testid="face">AL</span>}
        />,
      );
      const face = screen.getByTestId("face");
      const heading = screen.getByRole("heading", { level: 1 });
      expect(heading).toHaveAccessibleName("Ada Lovelace");
      expect(heading).not.toContainElement(face);
      expect(face.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(face.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("keeps the markup as it was without a leading slot", () => {
    const { container } = render(<PageHeader title="T" eyebrow="E" description="D" leading={null} />);
    const text = container.querySelector("header")!.firstElementChild!;
    expect(text).not.toHaveAttribute("data-leading");
    expect(Array.from(text.children).map((child) => child.tagName)).toEqual(["P", "H1", "P"]);
  });
});
