# Board

> Columns of cards that can be moved from one column to another, by drag and drop or from a menu.

- Status: alpha
- Category: Data display
- Import: `import { Board } from "@lufia/design-system/components/Board"`
- Also from: `@lufia/design-system`
- Source: [src/components/Board](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/Board)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-data-display-board--docs)

## Purpose

Columns of cards, where a card can move from one column to another. A card moves by dragging it onto a column with a
mouse, by a long press and drag with a finger or pen, or through the move menu on the card, which is the path for keyboard
and assistive technology.

## When to use

- Work that passes through a few named stages, where each item is in exactly one stage.
- Items that move by a person's decision, one at a time.

## When not to use

- A table with a status column the person only filters: use `Table`.
- Ordering items inside a list: the board does not reorder. It moves a card between columns only.
- More than about six columns, or columns with hundreds of cards: the board does not virtualise.

## API

### `Board`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `label` | `string` | yes |  | Accessible name of the board region. |
| `columns` | `readonly BoardColumn[]` | yes |  | The columns, in order. |
| `ref` | `Ref<HTMLDivElement>` | no |  | Ref to the board region element. |
| `headingLevel` | `2 \| 3 \| 4 \| 5` | no | `3` | Heading level of the column titles (2 to 5); the card titles use the next level. Pick the one that fits the page outline. Defaults to 3. |
| `moveTargets` | `(item: BoardItem, fromColumn: string) => readonly BoardMoveTarget[]` | no |  | The columns an item may move to from its column. An empty list, or leaving the prop out, means the item cannot move: its card is not draggable and has no move menu. |
| `moveToLabel` | `string` | no |  | Text placed before each destination in the move menu, such as "Move to". The menu item reads `${moveToLabel} ${target.label}`. |
| `onMove` | `(item: BoardItem, toColumn: string) => void` | no |  | Called when a card is dropped on an allowed column or a destination is chosen in its move menu. The app performs the move (often asynchronously, or by navigating) and re-renders with new `columns`: the board never reorders items itself. Without it the board is read only: no drag and no menu. |
| `moveMenuLabel` | `(item: BoardItem) => string` | no |  | Accessible name of an item's move menu button, such as "Move" followed by the item label. Without it the name is the `moveItem` label of `LufiaProvider` (English "Move") followed by the item's `label`; set one of the two for the app's language. |
| `announcement` | `(item: BoardItem, toColumn: BoardColumn) => string` | no |  | Text announced to assistive technology (a polite status) once a move has landed: the item has appeared in another column after `onMove`, whether by menu or by drag. Without it nothing is announced. After a move from the menu, focus also goes to the card in its new column when focus is on the page body or inside the board: its move button, else its link, else the card itself. The board waits up to 10 seconds for the move to show up in `columns`. |
| `longPressDelay` | `number` | no | `DEFAULT_LONG_PRESS_MS` | How long, in milliseconds, a finger or pen must stay on a card before it starts to drag. Moving more than a few pixels first is a scroll, and lifting first is a tap: neither starts a drag. Defaults to 450. |

Other native element attributes pass through to the root element.

## Types

- `BoardColumn`: `{ key: string; title: string; items: readonly BoardItem[]; count?: number | undefined; emptyLabel: string; footer?: ReactNode; }`
- `BoardItem`: `{ id: string; label: string; title?: ReactNode; href?: string | undefined; meta?: ReactNode; badges?: ReactNode; }`
- `BoardMoveTarget`: `{ key: string; label: string; }`

## Example

```tsx
import { Board } from "@lufia/design-system/components/Board";

<Board
  label="Tasks"
  columns={[
    { key: "todo", title: "To do", emptyLabel: "Nothing here", items: [{ id: "1", label: "Draft brief" }] },
    { key: "doing", title: "In progress", emptyLabel: "Nothing here", items: [] },
    { key: "done", title: "Done", emptyLabel: "Nothing here", items: [] },
  ]}
  moveTargets={(item, from) => allColumns.filter((column) => column.key !== from)}
  moveMenuLabel={(item) => `Move ${item.label}`}
  moveToLabel="Move to"
  onMove={(item, toColumn) => save(item.id, toColumn)}
/>;
```

## Accessibility

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Board \| Moves through the board, each card's link and each card's move menu |
| Arrow keys | Focused board \| Scrolls the board sideways when the columns do not fit |
| Enter | Card link \| Follows the link of a card that has `href` |
| Enter / Space / Down arrow | Move menu button \| Opens the move menu and focuses the first destination |
| Up arrow | Move menu button \| Opens the menu and focuses the last destination |
| Down / Up arrow | Move menu \| Next / previous destination, wrapping |
| Home / End | Move menu \| First / last destination |
| Enter / Space | Destination \| Calls `onMove`; focus follows the card to its new column |
| Escape | Move menu \| Closes the menu and returns focus to its button |

- The board is a named `region`; it takes a tab stop only while its columns overflow sideways, so the arrow keys can scroll it. Each column is a `group` named by its heading, with a list of cards; the count is a badge inside the heading, so heading navigation reads "To do 3". Card titles are headings one level below the column titles (`headingLevel`).
- The move button is named by `moveMenuLabel`, so each one says which card it moves. Without it the name is the `moveItem` label of `LufiaProvider` (English "Move") followed by the item's `label`.
- After a move from the menu, once the card appears in its new column, focus goes to the card there: to its move button if it has one, else to its link, else to the card itself (which then shows a focus ring). Focus is only moved when it is on the page body or inside the board, never taken from somewhere else. The board waits up to 10 seconds for the item to show up in another column (an app may save first and re-render meanwhile); a move the app refuses simply expires, and focus stays where it was.
- `announcement` returns the text of a polite status read after a move has landed, by menu or by drag.
- An empty column says so in text (`emptyLabel`). Nothing is conveyed by colour alone: the drop outline is a shape (dashed or solid), and in forced-colors mode it uses `Highlight`.
- Transitions use the motion tokens and are removed under `prefers-reduced-motion`.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-board-min-block-size`, `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-border`, `--lufia-color-accent-default`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface-raised`, `--lufia-color-border-subtle`, `--lufia-color-focus-ring`, `--lufia-color-text-muted`, `--lufia-font-family-display`, `--lufia-font-line-height-tight`, `--lufia-font-size-md`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-semibold`, `--lufia-motion-duration-fast`, `--lufia-motion-easing-out`, `--lufia-radius-card`, `--lufia-radius-md`, `--lufia-shadow-lg`, `--lufia-z-modal`.

## Content guidelines

Column titles are one or two words naming a stage. A card title says what the item is; put who and when in `meta`, and a
status in `badges`. Move menu labels start with a verb ("Move Draft brief").

## Stories

- `components-data-display-board--default`
- `components-data-display-board--empty-column`
- `components-data-display-board--many-items`
- `components-data-display-board--count-and-footer`
- `components-data-display-board--linked-cards`
- `components-data-display-board--read-only`
- `components-data-display-board--restricted-moves`
- `components-data-display-board--phone-320`
- `components-data-display-board--right-to-left`
- `components-data-display-board--all-themes`
