import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { axe } from "../../test/axe";
import { LufiaProvider, type LinkComponent } from "../LufiaProvider";
import { PeerNav, type PeerNavItem } from "./PeerNav";

const tabs: PeerNavItem[] = [
  { key: "a", label: "Overview", description: "Totals", icon: <svg data-testid="icon" /> },
  { key: "b", label: "Work" },
  { key: "c", label: "People", disabled: true },
  { key: "d", label: "Reports" },
];
const links = tabs.map((item) => ({ ...item, href: `/${item.key}` }));

function Controlled({ items }: { items: PeerNavItem[] }) {
  const [value, setValue] = useState("a");
  return <PeerNav label="Views" items={items} value={value} onValueChange={setValue} />;
}

describe("PeerNav as links", () => {
  it("renders a labelled nav of links with aria-current on the current one only", () => {
    render(<PeerNav label="Views" items={links} value="b" />);
    const nav = screen.getByRole("navigation", { name: "Views" });
    expect(nav).toHaveAttribute("data-mode", "links");
    const current = screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]!).toHaveTextContent("Work");
    expect(current[0]!).toHaveAttribute("aria-current", "page");
  });

  it("navigates through the configured link component", () => {
    const Custom: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-custom="">
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <PeerNav label="Views" items={links} value="a" />
      </LufiaProvider>,
    );
    expect(screen.getAllByRole("link")[0]!).toHaveAttribute("data-custom");
  });

  it("moves the chosen styling at once on a plain click, while aria-current stays on the shown page", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<PeerNav label="Views" items={links} value="a" onValueChange={onValueChange} />);
    const work = screen.getByRole("link", { name: /Work/ });
    await user.click(work);
    expect(onValueChange).toHaveBeenCalledWith("b", expect.anything());
    expect(work).toHaveAttribute("data-active");
    expect(work).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: /Overview/ })).toHaveAttribute("aria-current", "page");
  });

  it("ignores modified clicks and the current item", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<PeerNav label="Views" items={links} value="a" onValueChange={onValueChange} />);
    await user.keyboard("{Control>}");
    await user.click(screen.getByRole("link", { name: /Work/ }));
    await user.keyboard("{/Control}");
    await user.click(screen.getByRole("link", { name: /Overview/ }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("blocks a disabled link", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<PeerNav label="Views" items={links} value="a" onValueChange={onValueChange} />);
    const disabled = screen.getByRole("link", { name: /People/ });
    expect(disabled).toHaveAttribute("aria-disabled", "true");
    await user.click(disabled);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("scrolls from five items", () => {
    const { rerender } = render(<PeerNav label="Views" items={links} value="a" />);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-layout", "fit");
    rerender(<PeerNav label="Views" items={[...links, { key: "e", label: "More", href: "/e" }]} value="a" />);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-layout", "scroll");
  });

  it("has no axe violations", async () => {
    const { container } = render(<PeerNav label="Views" items={links} value="a" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("PeerNav as tabs", () => {
  it("becomes a tablist when an item has no href", () => {
    render(<PeerNav label="Views" items={[links[0]!, tabs[1]!]} defaultValue="a" />);
    expect(screen.getByRole("tablist", { name: "Views" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("selects through aria-selected with a single tab stop", () => {
    render(<PeerNav label="Views" items={tabs} defaultValue="b" />);
    const [a, b, , d] = screen.getAllByRole("tab");
    expect([a!, b!, d!].map((tab) => tab.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
    expect([a!, b!, d!].map((tab) => tab.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("moves with the arrow keys, wraps, skips disabled tabs and supports Home and End", async () => {
    const user = userEvent.setup();
    render(<Controlled items={tabs} />);
    screen.getByRole("tab", { name: /Overview/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Work/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Work/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Reports/ })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Overview/ })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /Reports/ })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: /Overview/ })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: /Reports/ })).toHaveFocus();
  });

  it("selects on click and reports it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<PeerNav label="Views" items={tabs} defaultValue="a" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("tab", { name: /Reports/ }));
    expect(onValueChange).toHaveBeenCalledWith("d");
    expect(screen.getByRole("tab", { name: /Reports/ })).toHaveAttribute("aria-selected", "true");
  });

  it("links a tab to its panel", () => {
    render(<PeerNav label="Views" id="views" items={[{ ...tabs[0]!, controls: "panel-a" }, tabs[1]!]} />);
    const tab = screen.getByRole("tab", { name: /Overview/ });
    expect(tab).toHaveAttribute("aria-controls", "panel-a");
    expect(tab).toHaveAttribute("id", "views-tab-a");
  });

  it("has no axe violations", async () => {
    const { container } = render(<PeerNav label="Views" items={tabs} defaultValue="a" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("PeerNav onItemClick", () => {
  it("fires for the current item and for modified clicks, which onValueChange ignores", async () => {
    const user = userEvent.setup();
    const onItemClick = vi.fn();
    const onValueChange = vi.fn();
    render(
      <PeerNav
        label="Views"
        items={links}
        value="a"
        onItemClick={onItemClick}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole("link", { name: /Overview/ }));
    expect(onItemClick).toHaveBeenLastCalledWith("a", expect.anything());
    await user.keyboard("{Control>}");
    await user.click(screen.getByRole("link", { name: /Work/ }));
    await user.keyboard("{/Control}");
    expect(onItemClick).toHaveBeenLastCalledWith("b", expect.anything());
    expect(onItemClick).toHaveBeenCalledTimes(2);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("takes over for links: a prevented click skips onValueChange and the pending state", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <PeerNav
        label="Views"
        items={links}
        value="a"
        onValueChange={onValueChange}
        onItemClick={(_, event) => event.preventDefault()}
      />,
    );
    await user.click(screen.getByRole("link", { name: /Work/ }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("takes over for tabs: a prevented click selects nothing", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <PeerNav
        label="Views"
        items={tabs}
        defaultValue="a"
        onValueChange={onValueChange}
        onItemClick={(_, event) => event.preventDefault()}
      />,
    );
    await user.click(screen.getByRole("tab", { name: /Work/ }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: /Work/ })).toHaveAttribute("aria-selected", "false");
  });

  it("does not fire for a disabled item", async () => {
    const user = userEvent.setup();
    const onItemClick = vi.fn();
    render(<PeerNav label="Views" items={links} value="a" onItemClick={onItemClick} />);
    await user.click(screen.getByRole("link", { name: /People/ }));
    expect(onItemClick).not.toHaveBeenCalled();
  });

  it("lets the handler take over: a prevented click does not move the indicator", async () => {
    const user = userEvent.setup();
    render(
      <PeerNav label="Views" items={links} value="a" onItemClick={(_, event) => event.preventDefault()} />,
    );
    const work = screen.getByRole("link", { name: /Work/ });
    await user.click(work);
    expect(work).not.toHaveAttribute("data-active");
  });

  it("fires for tabs before the selection changes", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(
      <PeerNav
        label="Views"
        items={tabs}
        defaultValue="a"
        onItemClick={(key) => calls.push(`click:${key}`)}
        onValueChange={(key) => calls.push(`change:${key}`)}
      />,
    );
    await user.click(screen.getByRole("tab", { name: /Work/ }));
    await user.click(screen.getByRole("tab", { name: /Work/ }));
    expect(calls).toEqual(["click:b", "change:b", "click:b", "change:b"]);
  });
});

describe("PeerNav phoneGrid", () => {
  it("marks four fitting items for the 2x2 phone grid", () => {
    render(<PeerNav label="Views" items={links} phoneGrid="2x2" />);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-phone-grid", "2x2");
  });

  it("leaves other counts, scrolling navs and the default alone", () => {
    const { rerender } = render(<PeerNav label="Views" items={links.slice(0, 3)} phoneGrid="2x2" />);
    expect(screen.getByRole("navigation")).not.toHaveAttribute("data-phone-grid");
    rerender(<PeerNav label="Views" items={links} phoneGrid="2x2" layout="scroll" />);
    expect(screen.getByRole("navigation")).not.toHaveAttribute("data-phone-grid");
    rerender(<PeerNav label="Views" items={links} />);
    expect(screen.getByRole("navigation")).not.toHaveAttribute("data-phone-grid");
  });
});

describe("PeerNav href values", () => {
  it("hands a non-string href to the configured link component unchanged", () => {
    type Route = { pathname: string };
    const routes: PeerNavItem<Route>[] = [
      { key: "a", label: "Overview", href: { pathname: "/a" } },
      { key: "b", label: "Work", href: { pathname: "/b" } },
    ];
    const Custom: LinkComponent = ({ href, children, ...rest }) => (
      <a {...rest} href={(href as unknown as Route).pathname}>
        {children}
      </a>
    );
    render(
      <LufiaProvider linkComponent={Custom}>
        <PeerNav<Route> label="Views" items={routes} value="a" />
      </LufiaProvider>,
    );
    expect(screen.getByRole("navigation", { name: "Views" })).toHaveAttribute("data-mode", "links");
    expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute("href", "/b");
  });

  it("exposes the full text as a tooltip in the scroll layout", () => {
    render(
      <PeerNav
        label="Views"
        layout="scroll"
        items={[
          { key: "a", label: "A long label", description: "A long description", href: "/a" },
          { key: "b", label: "Other", href: "/b" },
        ]}
      />,
    );
    expect(screen.getByText("A long label")).toHaveAttribute("title", "A long label");
    expect(screen.getByText("A long description")).toHaveAttribute("title", "A long description");
  });

  it("leaves a fit label without a tooltip", () => {
    render(<PeerNav label="Views" layout="fit" items={[{ key: "a", label: "Short", href: "/a" }]} />);
    expect(screen.getByText("Short")).not.toHaveAttribute("title");
  });
});

describe("PeerNav groups", () => {
  const groups = [
    { key: "daily", label: "Daily", description: "Every day" },
    { key: "compliance", label: "Compliance" },
    { key: "empty", label: "Nothing here" },
  ];
  const grouped = links.map((item) => ({ ...item, group: item.key === "d" ? "compliance" : "daily" }));

  it("keeps one landmark and one accessible name, with a labelled group per heading", () => {
    render(<PeerNav label="Views" items={grouped} groups={groups} value="b" />);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: "Views" })).toHaveAttribute("data-layout", "groups");
    const daily = screen.getByRole("group", { name: "Daily" });
    expect(daily).toHaveAccessibleDescription("Every day");
    expect(within(daily).getAllByRole("link")).toHaveLength(3);
    expect(within(screen.getByRole("group", { name: "Compliance" })).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("group", { name: "Nothing here" })).not.toBeInTheDocument();
  });

  it("renders headings as plain text: not links, not tab stops, current page unchanged", async () => {
    const user = userEvent.setup();
    render(<PeerNav label="Views" items={grouped} groups={groups} value="b" />);
    expect(screen.getByText("Daily")).not.toHaveAttribute("tabindex");
    expect(screen.getByText("Daily").closest("a")).toBeNull();
    expect(screen.getAllByRole("link").filter((l) => l.hasAttribute("aria-current"))).toHaveLength(1);
    await user.tab();
    expect(screen.getByRole("link", { name: /Overview/ })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: /Work/ })).toHaveFocus();
  });

  it("puts items without a known group first, under no heading", () => {
    const items = [{ ...links[0]!, group: "nope" }, { ...links[1]!, group: "daily" }, links[3]!];
    render(<PeerNav label="Views" items={items} groups={groups} />);
    const all = screen.getAllByRole("link");
    expect(all[0]!).toHaveTextContent("Overview");
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });

  it("is the plain strip without groups, and tabs ignore groups", () => {
    const { container, rerender } = render(<PeerNav label="Views" items={links} value="a" />);
    const plain = container.innerHTML;
    rerender(<PeerNav label="Views" items={links} value="a" groups={[]} />);
    expect(container.innerHTML).toBe(plain);
    rerender(<PeerNav label="Views" items={tabs} groups={groups} />);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.getByRole("tablist")).toHaveAttribute("data-layout", "fit");
  });

  it("has no axe violations", async () => {
    const { container } = render(<PeerNav label="Views" items={grouped} groups={groups} value="a" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("PeerNav phoneGroups", () => {
  const groups = [
    { key: "daily", label: "Daily" },
    { key: "compliance", label: "Compliance" },
    { key: "purchasing", label: "Purchasing" },
  ];
  const grouped = [
    { ...links[0]!, group: "daily" },
    { ...links[1]!, group: "daily" },
    { ...links[3]!, group: "compliance" },
    { key: "e", label: "Orders", href: "/e", group: "purchasing" },
  ];
  const toggle = (name: string) => screen.getByRole("button", { name: new RegExp(name) });

  it("renders the same markup as before without the prop", () => {
    const { container, rerender } = render(
      <PeerNav label="Views" items={grouped} groups={groups} value="a" />,
    );
    const stacked = container.innerHTML;
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector("[data-phone-groups]")).toBeNull();
    rerender(<PeerNav label="Views" items={grouped} groups={groups} value="a" phoneGroups="stack" />);
    expect(container.innerHTML).toBe(stacked);
  });

  it("ignores the prop without groups and for tabs", () => {
    const { container, rerender } = render(
      <PeerNav label="Views" items={links} value="a" phoneGroups="collapse" />,
    );
    expect(container.querySelector("button")).toBeNull();
    rerender(<PeerNav label="Views" items={tabs} groups={groups} phoneGroups="collapse" />);
    expect(container.querySelector("[data-phone-groups]")).toBeNull();
  });

  it("opens only the group of the current item, collapsing the rest with a count", () => {
    render(<PeerNav label="Views" items={grouped} groups={groups} value="d" phoneGroups="collapse" />);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByRole("navigation")).toHaveAttribute("data-phone-groups", "collapse");
    expect(toggle("Compliance")).toHaveAttribute("aria-expanded", "true");
    expect(toggle("Daily")).toHaveAttribute("aria-expanded", "false");
    expect(toggle("Purchasing")).toHaveAttribute("aria-expanded", "false");
    expect(toggle("Daily")).toHaveAccessibleName("Daily 2 items");
    expect(toggle("Purchasing")).toHaveAccessibleName("Purchasing 1 item");
    expect(screen.getByRole("group", { name: "Daily" })).toHaveAttribute("data-collapsed");
    expect(screen.getByRole("group", { name: "Compliance" })).not.toHaveAttribute("data-collapsed");
  });

  it("starts with only the first group open when no item is current", () => {
    render(<PeerNav label="Views" items={grouped} groups={groups} phoneGroups="collapse" />);
    expect(toggle("Daily")).toHaveAttribute("aria-expanded", "true");
    expect(toggle("Compliance")).toHaveAttribute("aria-expanded", "false");
    expect(toggle("Purchasing")).toHaveAttribute("aria-expanded", "false");
  });

  it("expands and collapses with the button, by keyboard too, and wires aria-controls", async () => {
    const user = userEvent.setup();
    render(<PeerNav label="Views" items={grouped} groups={groups} value="a" phoneGroups="collapse" />);
    const button = toggle("Compliance");
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(panel).getByRole("link", { name: /Reports/ })).toBeInTheDocument();
    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Compliance" })).not.toHaveAttribute("data-collapsed");
    await user.keyboard(" ");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("group", { name: "Compliance" })).toHaveAttribute("data-collapsed");
  });

  it("lets the person close the current group", async () => {
    const user = userEvent.setup();
    render(<PeerNav label="Views" items={grouped} groups={groups} value="a" phoneGroups="collapse" />);
    await user.click(toggle("Daily"));
    expect(toggle("Daily")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("opens the group of the new page when the current item changes, dropping manual choices", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <PeerNav label="Views" items={grouped} groups={groups} value="a" phoneGroups="collapse" />,
    );
    await user.click(toggle("Purchasing"));
    rerender(<PeerNav label="Views" items={grouped} groups={groups} value="d" phoneGroups="collapse" />);
    expect(toggle("Compliance")).toHaveAttribute("aria-expanded", "true");
    expect(toggle("Daily")).toHaveAttribute("aria-expanded", "false");
    expect(toggle("Purchasing")).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the first group when the current item has no group", () => {
    const items = [{ key: "z", label: "Loose", href: "/z" }, ...grouped];
    render(<PeerNav label="Views" items={items} groups={groups} value="z" phoneGroups="collapse" />);
    expect(toggle("Daily")).toHaveAttribute("aria-expanded", "true");
    expect(toggle("Compliance")).toHaveAttribute("aria-expanded", "false");
  });

  it("takes the count text from groupCountLabel", () => {
    render(
      <PeerNav
        label="Views"
        items={grouped}
        groups={groups}
        value="a"
        phoneGroups="collapse"
        groupCountLabel={(count) => `${count} itens`}
      />,
    );
    expect(toggle("Compliance")).toHaveAccessibleName("Compliance 1 itens");
  });

  it("has no axe violations with groups open and collapsed", async () => {
    const { container } = render(
      <PeerNav label="Views" items={grouped} groups={groups} value="a" phoneGroups="collapse" />,
    );
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.setup().click(toggle("Daily"));
    expect(await axe(container)).toHaveNoViolations();
  });
});
