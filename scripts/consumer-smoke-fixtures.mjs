/**
 * Explicit props for the consumer smoke page (`scripts/consumer-smoke.mjs`), for the exports whose required props cannot
 * be derived from the manifest: a list, an object or a function that returns a value. Keyed by export name; each value maps
 * a prop name to a JavaScript expression. Props that are not listed here are derived from their manifest type
 * (string, number, boolean, ReactNode, a string-literal union, a void callback). A stale key fails the generator.
 */
export const FIXTURES = {
  ActivityList: { items: `[{ id: "a", title: "Created", time: "Today" }]` },
  AppShell: {
    groups: `[{ key: "main", items: [{ key: "home", label: "Home", href: "/" }] }]`,
    labels: `{
      skipToContent: "Skip to content",
      navigation: "Main",
      menu: "Menu",
      floatBar: "Actions",
      collapseSidebar: "Collapse",
      expandSidebar: "Expand",
    }`,
  },
  BarList: { rows: `[{ key: "a", name: "A", value: "10", amount: 10 }]` },
  ColumnChart: {
    series: `[{ key: "s", label: "Series" }]`,
    columns: `[{ key: "c", label: "Column", values: [3] }]`,
  },
  Combobox: { options: `[{ value: "a", label: "A" }]` },
  CommandPalette: {
    items: `[{ key: "a", label: "Action" }]`,
    labels: `{
      title: "Commands",
      placeholder: "Search",
      empty: () => "Nothing found",
      resultCount: (count) => String(count),
    }`,
  },
  Board: {
    columns: `[{ key: "a", title: "Column", emptyLabel: "Empty", items: [{ id: "x", label: "Item" }] }]`,
  },
  Checklist: { items: `[{ key: "a", text: "Item" }]` },
  CitationList: { items: `[{ key: "a", reference: "Reference" }]` },
  DetailList: { rows: `[{ label: "Label", value: "Value" }]` },
  FileField: { formatRejection: `() => "Rejected"` },
  ListTransition: {
    items: `[{ id: "a", label: "Item" }]`,
    getKey: `(item) => item.id`,
    children: `(item) => item.label`,
  },
  MoreActions: { items: `[{ key: "a", label: "Action" }]` },
  NotificationCenter: {
    unreadCountLabel: `(count) => String(count)`,
    items: `[{ id: "a", title: "Notification" }]`,
  },
  Menu: {
    items: `[{ key: "a", label: "A" }]`,
    trigger: `(props) => <button type="button" {...props}>Open</button>`,
  },
  Popover: { trigger: `(props) => <button type="button" {...props}>Open</button>` },
  Tooltip: { children: `(props) => <button type="button" {...props}>Hint</button>` },
  Tour: {
    steps: `[{ title: "Step", body: "Body" }]`,
    labels: `{
      next: "Next",
      back: "Back",
      skip: "Skip",
      close: "Close",
      finish: "Done",
      stepOf: (current, total) => current + " of " + total,
    }`,
  },
  TourProvider: {
    tours: `[{ id: "intro", steps: [{ title: "Step", body: "Body" }] }]`,
    location: `{ pathname: "/", search: "" }`,
    navigate: `() => {}`,
    storageKey: `"smoke.tours"`,
    labels: `{
      next: "Next",
      back: "Back",
      skip: "Skip",
      close: "Close",
      finish: "Done",
      stepOf: (current, total) => current + " of " + total,
    }`,
    missingBody: `"Not on screen"`,
  },
  TourStartButton: { tourId: `"intro"` },
  Pagination: {
    labels: `{
      nav: "Pages",
      previous: "Previous",
      next: "Next",
      page: (page) => String(page),
      summary: (page, totalPages) => page + " of " + totalPages,
    }`,
  },
  OneWayDisclosure: { trigger: `"Fill in now"` },
  FilterLinks: { label: `"Filter"`, items: `[{ key: "a", label: "A", href: "/" }]` },
  Tabs: { items: `[{ key: "a", label: "A", panel: "Panel" }]` },
  // `value` is one arm of a union (the other is `indeterminate`), so the manifest does not mark it required.
  ProgressBar: { value: `1` },
  PeerNav: { items: `[{ key: "a", label: "A", href: "/" }]` },
  SectionIndex: { label: `"Contents"`, items: `[{ id: "a", label: "A" }]` },
  QueueSummary: {
    items: `[{ id: "a", label: "Open", count: 1 }]`,
    clearLabel: `(count) => String(count)`,
  },
  ListField: {
    labels: `{ add: "Add", remove: (index, text) => "Remove " + index + ": " + text, entry: (index) => "Entry " + index }`,
  },
  RadioGroup: { options: `[{ value: "a", label: "A" }]`, "aria-label": `"x"` },
  SegmentedToggle: { options: `[{ value: "a", label: "A" }]` },
  SlotPicker: {
    days: `[{ key: "d", label: "D", slots: [{ key: "s", label: "S" }] }]`,
    daysLabel: `"x"`,
    slotsLabel: `"x"`,
    emptyDayLabel: `"x"`,
    noDaysLabel: `"x"`,
  },
  Sparkline: { values: `[1, 3, 2]` },
  Table: { children: `<tbody><tr><td>Cell</td></tr></tbody>`, caption: `"x"` },
  StackedBar: { segments: `[{ key: "a", label: "A", value: 1 }]` },
  StatusTimeline: {
    tracks: `[{ id: "t", title: "Track", nodes: [{ id: "n", label: "Step", state: "done", stateLabel: "Done" }] }]`,
  },
  SetupGuide: {
    steps: `[{ key: "a", title: "Step", status: "todo" }]`,
    formatProgress: `(done, total) => done + " of " + total`,
    statusLabels: `{ todo: "To do", done: "Done", pending: "Waiting", unavailable: "Unavailable" }`,
  },
  Stepper: { steps: `[{ key: "a", label: "A" }, { key: "b", label: "B" }]` },
};
