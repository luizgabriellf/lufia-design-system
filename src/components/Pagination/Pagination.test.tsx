import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "../../test/axe";
import { usePagination } from "../usePagination";
import { Pagination, type PaginationLabels } from "./Pagination";

const labels: PaginationLabels = {
  nav: "Results",
  previous: "Previous",
  next: "Next",
  page: (page) => `Page ${page}`,
  summary: (page, totalPages, total) => `Page ${page} of ${totalPages}${total ? `, ${total} results` : ""}`,
};

const openLabels: PaginationLabels = { ...labels, position: (page) => `Showing page ${page}` };

const numbers = () =>
  Array.from(screen.getByRole("navigation").querySelectorAll("li"), (li) => li.textContent);

describe("Pagination", () => {
  it("is a labelled navigation with a polite status line", () => {
    render(<Pagination page={2} totalPages={5} total={43} onPageChange={() => {}} labels={labels} />);
    expect(screen.getByRole("navigation", { name: "Results" })).toBeInTheDocument();
    const status = screen.getByText("Page 2 of 5, 43 results");
    expect(status).toHaveAttribute("aria-live", "polite");
  });

  it("marks only the current page with aria-current", () => {
    render(<Pagination page={3} totalPages={5} onPageChange={() => {}} labels={labels} />);
    const current = screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAccessibleName("Page 3");
  });

  it("shows every page when they fit and collapses the rest into ellipses", () => {
    const { rerender } = render(
      <Pagination page={1} totalPages={5} onPageChange={() => {}} labels={labels} />,
    );
    expect(numbers()).toEqual(["Previous", "1", "2", "3", "4", "5", "Next"]);
    rerender(<Pagination page={1} totalPages={20} onPageChange={() => {}} labels={labels} />);
    expect(numbers()).toEqual(["Previous", "1", "2", "3", "4", "5", "…", "20", "Next"]);
    rerender(<Pagination page={10} totalPages={20} onPageChange={() => {}} labels={labels} />);
    expect(numbers()).toEqual(["Previous", "1", "…", "9", "10", "11", "…", "20", "Next"]);
    rerender(<Pagination page={20} totalPages={20} onPageChange={() => {}} labels={labels} />);
    expect(numbers()).toEqual(["Previous", "1", "…", "16", "17", "18", "19", "20", "Next"]);
  });

  it("goes to the chosen, previous and next page", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={3} totalPages={5} onPageChange={onPageChange} labels={labels} />);
    await user.click(screen.getByRole("button", { name: "Page 5" }));
    await user.click(screen.getByRole("button", { name: "Previous" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange.mock.calls).toEqual([[5], [2], [4]]);
  });

  it("does not report the page it is already on", async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={3} totalPages={5} onPageChange={onPageChange} labels={labels} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Page 3" }));
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("keeps the boundary controls focusable but inert, so focus is not lost on the last page", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} totalPages={2} onPageChange={onPageChange} labels={labels} />);
    const previous = screen.getByRole("button", { name: "Previous" });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(previous).not.toBeDisabled();
    await user.click(previous);
    expect(onPageChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("is operable from the keyboard", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} totalPages={3} onPageChange={onPageChange} labels={labels} />);
    await user.tab(); // the inert previous stays in the tab order, so focus is never lost
    await user.tab(); // page 1, the current one
    await user.tab(); // page 2
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders links when hrefFor is given, and leaves modified clicks to the browser", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={2}
        totalPages={3}
        onPageChange={onPageChange}
        hrefFor={(n) => `/list?page=${n}`}
        labels={labels}
      />,
    );
    expect(screen.getByRole("link", { name: "Page 3" })).toHaveAttribute("href", "/list?page=3");
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    await user.keyboard("{Control>}");
    await user.click(screen.getByRole("link", { name: "Page 3" }));
    await user.keyboard("{/Control}");
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("works on top of usePagination", async () => {
    const items = Array.from({ length: 25 }, (_, i) => i);
    function Demo() {
      const p = usePagination(items, 10);
      return (
        <>
          <output>{p.slice.length}</output>
          <Pagination
            page={p.page}
            totalPages={p.totalPages}
            total={p.total}
            onPageChange={p.setPage}
            labels={labels}
          />
        </>
      );
    }
    render(<Demo />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Page 3" }));
    expect(screen.getByText("5", { selector: "output" })).toBeInTheDocument();
    expect(screen.getByText("Page 3 of 3, 25 results")).toBeInTheDocument();
  });

  it("clamps an out-of-range page", () => {
    render(<Pagination page={9} totalPages={3} onPageChange={() => {}} labels={labels} />);
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
  });

  it("has no axe violations as buttons or links", async () => {
    const { container, rerender } = render(
      <Pagination page={10} totalPages={20} onPageChange={() => {}} labels={labels} />,
    );
    expect(await axe(container)).toHaveNoViolations();
    rerender(
      <Pagination
        page={10}
        totalPages={20}
        onPageChange={() => {}}
        hrefFor={(n) => `/p/${n}`}
        labels={labels}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  describe("compact variant", () => {
    it("shows the status line with previous and next only", () => {
      render(
        <Pagination
          page={3}
          totalPages={9}
          total={87}
          variant="compact"
          onPageChange={() => {}}
          labels={labels}
        />,
      );
      expect(numbers()).toEqual(["Previous", "Next"]);
      expect(screen.getByText("Page 3 of 9, 87 results")).toHaveAttribute("aria-live", "polite");
      expect(screen.getByRole("navigation")).toHaveAttribute("data-variant", "compact");
    });

    it("steps through the pages and keeps the boundary controls inert", async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      const { rerender } = render(
        <Pagination page={2} totalPages={3} variant="compact" onPageChange={onPageChange} labels={labels} />,
      );
      await user.click(screen.getByRole("button", { name: "Previous" }));
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(onPageChange.mock.calls).toEqual([[1], [3]]);
      rerender(
        <Pagination page={3} totalPages={3} variant="compact" onPageChange={onPageChange} labels={labels} />,
      );
      expect(screen.getByRole("button", { name: "Next" })).toHaveAttribute("aria-disabled", "true");
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(onPageChange).toHaveBeenCalledTimes(2);
    });

    it("renders links through hrefFor", () => {
      render(
        <Pagination
          page={2}
          totalPages={3}
          variant="compact"
          hrefFor={(n) => `/list?page=${n}`}
          onPageChange={() => {}}
          labels={labels}
        />,
      );
      expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/list?page=3");
    });

    it("has no axe violations", async () => {
      const { container } = render(
        <Pagination page={2} totalPages={3} variant="compact" onPageChange={() => {}} labels={labels} />,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("buttonClassName", () => {
    it("puts the class on every control and drops the built-in look", () => {
      render(
        <Pagination
          page={2}
          totalPages={4}
          buttonClassName="app-btn"
          onPageChange={() => {}}
          labels={labels}
        />,
      );
      for (const button of screen.getAllByRole("button")) {
        expect(button).toHaveClass("app-btn", "bare");
        expect(button).not.toHaveClass("control");
      }
    });

    it("applies to links as well", () => {
      render(
        <Pagination
          page={1}
          totalPages={2}
          variant="compact"
          buttonClassName="app-btn"
          hrefFor={(n) => `#${n}`}
          onPageChange={() => {}}
          labels={labels}
        />,
      );
      for (const link of screen.getAllByRole("link")) expect(link).toHaveClass("app-btn");
    });

    it("keeps the built-in look without it", () => {
      render(<Pagination page={1} totalPages={2} onPageChange={() => {}} labels={labels} />);
      expect(screen.getByRole("button", { name: "Next" })).toHaveClass("control");
    });
  });

  it("renders a real disabled attribute on the boundary controls with disabledMode native", async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Pagination
        page={1}
        totalPages={3}
        variant="compact"
        disabledMode="native"
        onPageChange={onPageChange}
        labels={labels}
      />,
    );
    const previous = screen.getByRole("button", { name: "Previous" });
    expect(previous).toBeDisabled();
    expect(previous).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    await user.click(previous);
    expect(onPageChange).not.toHaveBeenCalled();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it("keeps aria-disabled and no disabled attribute by default and for links", () => {
    const { rerender } = render(
      <Pagination page={1} totalPages={3} onPageChange={() => {}} labels={labels} />,
    );
    expect(screen.getByRole("button", { name: "Previous" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Previous" })).not.toBeDisabled();
    rerender(
      <Pagination
        page={1}
        totalPages={3}
        disabledMode="native"
        hrefFor={(page) => `/p/${page}`}
        onPageChange={() => {}}
        labels={labels}
      />,
    );
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("aria-disabled", "true");
  });

  describe("icons", () => {
    const icons = {
      previousIcon: <svg data-testid="prev-icon" />,
      nextIcon: <svg data-testid="next-icon" />,
    };

    it("puts the icons around the text, hidden from assistive technology, with the names unchanged", () => {
      render(<Pagination page={2} totalPages={4} onPageChange={() => {}} labels={labels} {...icons} />);
      const previous = screen.getByRole("button", { name: "Previous" });
      const next = screen.getByRole("button", { name: "Next" });
      const prevIcon = screen.getByTestId("prev-icon").parentElement!;
      const nextIcon = screen.getByTestId("next-icon").parentElement!;
      expect(prevIcon).toHaveAttribute("aria-hidden", "true");
      expect(nextIcon).toHaveAttribute("aria-hidden", "true");
      expect(previous.firstElementChild).toBe(prevIcon);
      expect(previous.lastChild?.textContent).toBe("Previous");
      expect(next.lastElementChild).toBe(nextIcon);
      expect(next.firstChild?.textContent).toBe("Next");
    });

    it("works for links and with buttonClassName", () => {
      render(
        <Pagination
          page={2}
          totalPages={4}
          variant="compact"
          buttonClassName="app-btn"
          hrefFor={(n) => `/p/${n}`}
          onPageChange={() => {}}
          labels={labels}
          {...icons}
        />,
      );
      expect(screen.getByRole("link", { name: "Previous" })).toContainElement(
        screen.getByTestId("prev-icon"),
      );
      expect(screen.getByRole("link", { name: "Next" })).toContainElement(screen.getByTestId("next-icon"));
      expect(screen.getByRole("link", { name: "Next" })).toHaveClass("app-btn");
    });

    it("renders no wrapper without icons and has no axe violations with them", async () => {
      const { container, rerender } = render(
        <Pagination page={2} totalPages={4} onPageChange={() => {}} labels={labels} />,
      );
      expect(container.querySelector("[aria-hidden='true'] svg")).toBeNull();
      expect(screen.getByRole("button", { name: "Next" }).children).toHaveLength(0);
      rerender(<Pagination page={2} totalPages={4} onPageChange={() => {}} labels={labels} {...icons} />);
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("open-ended mode", () => {
    it("on the first page has previous unavailable and no numbers", async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      render(<Pagination page={1} hasNext onPageChange={onPageChange} labels={openLabels} />);
      expect(numbers()).toEqual(["Previous", "Next"]);
      expect(screen.getByRole("navigation")).toHaveAttribute("data-variant", "compact");
      expect(screen.getByRole("button", { name: "Previous" })).toHaveAttribute("aria-disabled", "true");
      await user.click(screen.getByRole("button", { name: "Previous" }));
      expect(onPageChange).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it("on a middle page with hasNext has both controls available", async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      render(<Pagination page={3} hasNext onPageChange={onPageChange} labels={openLabels} />);
      expect(screen.getByRole("button", { name: "Previous" })).not.toHaveAttribute("aria-disabled");
      expect(screen.getByRole("button", { name: "Next" })).not.toHaveAttribute("aria-disabled");
      await user.click(screen.getByRole("button", { name: "Previous" }));
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(onPageChange.mock.calls).toEqual([[2], [4]]);
    });

    it("on the last page has next unavailable, natively when asked", async () => {
      const onPageChange = vi.fn();
      const { rerender } = render(
        <Pagination page={4} hasNext={false} onPageChange={onPageChange} labels={openLabels} />,
      );
      const next = screen.getByRole("button", { name: "Next" });
      expect(next).toHaveAttribute("aria-disabled", "true");
      await userEvent.setup().click(next);
      expect(onPageChange).not.toHaveBeenCalled();
      rerender(<Pagination page={4} disabledMode="native" onPageChange={onPageChange} labels={openLabels} />);
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("renders hrefs for previous and next", () => {
      render(
        <Pagination
          page={3}
          hasNext
          hrefFor={(n) => `/list?page=${n}`}
          onPageChange={() => {}}
          labels={openLabels}
        />,
      );
      expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/list?page=2");
      expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/list?page=4");
    });

    it("says the position from labels.position, falling back to labels.page, never calling summary", () => {
      const summary = vi.fn(() => "SUMMARY");
      const { rerender } = render(
        <Pagination page={2} hasNext onPageChange={() => {}} labels={{ ...openLabels, summary }} />,
      );
      const status = screen.getByText("Showing page 2");
      expect(status).toHaveAttribute("aria-live", "polite");
      rerender(<Pagination page={2} hasNext onPageChange={() => {}} labels={{ ...labels, summary }} />);
      expect(screen.getByText("Page 2")).toHaveAttribute("aria-live", "polite");
      expect(summary).not.toHaveBeenCalled();
    });

    it("ignores hasNext when totalPages is given", () => {
      render(<Pagination page={3} totalPages={3} hasNext onPageChange={() => {}} labels={labels} />);
      expect(screen.getByRole("button", { name: "Next" })).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    });

    it("has no axe violations as buttons or links", async () => {
      const { container, rerender } = render(
        <Pagination page={2} hasNext onPageChange={() => {}} labels={openLabels} />,
      );
      expect(await axe(container)).toHaveNoViolations();
      rerender(
        <Pagination
          page={2}
          hasNext
          hrefFor={(n) => `/p/${n}`}
          onPageChange={() => {}}
          labels={openLabels}
        />,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  it("takes a touch-sized target on coarse pointers and keeps the dense one otherwise", () => {
    const css = readFileSync("src/components/Pagination/Pagination.module.css", "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/\.control \{[^}]*min-inline-size: 2\.5rem; min-block-size: 2\.5rem;/);
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{ \.control \{ min-inline-size: var\(--lufia-target-touch, 2\.75rem\); min-block-size: var\(--lufia-target-touch, 2\.75rem\); \} \}/,
    );
  });
});
