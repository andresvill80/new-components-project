# Kanban Board

`nc-kanban` shows the cards of a store in columns by status. The user moves a card to another column, or to another place in its column, by dragging it, with a menu, or with the keyboard. A column can have a WIP (work in progress) limit that only warns or that blocks. Classic and Modern have the same configs, methods and events, and draw the same card markup.

Classes: `NC.kanban.Board` (`nc-kanban`), `NC.kanban.Column` (`nc-kanbancolumn`, made by the board), `NC.kanban.BoardUtil` (order, move plan, WIP and date helpers; usable on its own) and `NC.kanban.CardTpl` (the markup of a card).

The board changes the records (`statusField` and `orderField`) and **never saves them**: the application decides, for example in a `cardmove` listener with `store.sync()`.

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `store` | Store / String | `null` | The store of the cards. Read when the board is created. |
| `columns` | Object[] | `null` | The columns, left to right: `{ value, title, wipLimit, cls, collapsed, done }`. `value` is what `statusField` has for the cards of the column. `wipLimit` is the most cards it should have. `cls` is an extra class. `done: true` marks a column of finished work: its cards are never shown as overdue. |
| `statusField` | String | `'status'` | The field with the value of the column. |
| `orderField` | String | `'order'` | The field with the place in the column (1, 2, 3...). |
| `titleField` | String | `'title'` | The title of the card. |
| `descriptionField` | String | `'description'` | The text under the title. |
| `assigneeField` | String | `'assignee'` | A name or an array of names, each drawn as an avatar (at most 3, then "+N"). |
| `tagsField` | String | `'tags'` | An array of tags. |
| `dueDateField` | String | `'dueDate'` | A `Date` or a `'Y-m-d'` text. |
| `priorityField` | String | `'priority'` | For example `'high'`. The card gets the class `nc-kb-p-high`. |
| `dueFormat` | String | `'M j'` | `Ext.Date` format of the due date. |
| `cardTpl` | String / Array / XTemplate | `null` | Replaces the markup of a card. It gets the data of `NC.kanban.CardTpl.getData`. The card must have the class `nc-kb-card` and `data-id="{id}"`. |
| `allowDrag` | Boolean | `true` | Let the user drag cards. The menu and the keys always work. |
| `enforceWipLimit` | Boolean | `false` | `true` refuses a move that would put a column over its limit. `false` only shows it. |
| `collapsibleColumns` | Boolean | `true` | Show the button that collapses a column. |
| `skeleton` | Boolean | `false` | Cover the columns with a skeleton while the store loads (the Skeleton plugin, pointed at the store of the board). |

## Methods

| Method | Description |
|---|---|
| `moveCard(record, toStatus, index)` | Moves a card. `index` is the place in the column once the card is in it (0 is the top), among the other cards; the end if omitted. Returns `true` if it moved. Returns `false`, changing nothing, if the card would stay where it is, if `beforecardmove` returns `false`, or if the column is full and `enforceWipLimit` is on. |
| `getColumn(value)` | The column component with that value. |
| `getCards(value)` | The records of a column, in order. |
| `getKanbanColumns()` | Every column component, left to right. |
| `selectCard(record)` / `getSelectedCard()` | Select a card, and read the selection. |
| `focusCard(record)` | Give the focus to a card. |
| `getCardRecord(el)` | The record of a card element, or of something inside one. |

There is no `addCard`: add a record to the store with its `status` and `order` and the board draws it (see the examples).

## Events

| Event | Arguments | Description |
|---|---|---|
| `beforecardmove` | `board, record, fromStatus, toStatus, index` | Before a card moves, by any means. Return `false` to cancel: the card stays and no record changes. |
| `cardmove` | `board, record, fromStatus, toStatus, index` | After a card moved and its records changed. |
| `cardselect` | `board, record` | A card was selected (a click, or Enter). |

## Behavior

- **Columns:** each is a chained store of the board's store, filtered by `statusField` and sorted by `orderField`, so a change to a record (even from code) moves its card on the screen.
- **A move** changes the `statusField` of the card (if the column is another one) and renumbers `orderField` 1, 2, 3... in the destination column, and in the column the card left. Only the records whose values change are touched, so the store's modified records are exactly what an application has to save.
- **Dragging:** the card is shown next to the pointer, a line shows where it will land, and the column under the pointer is outlined: blue if it takes the card, red if the limit would not allow it. A card can be dropped on the header or on the empty part of a column. Escape cancels the drag. On touch screens, press and hold a card first. A drag that starts on the three dots of a card is not a drag.
- **The rule of `beforecardmove`** is checked when the card is dropped, not while it is dragged: the column outline only knows about the WIP limit.
- **WIP limit:** the header shows `count / limit` and changes look at the limit and over it ("4 / 3" in red). With `enforceWipLimit` a move into a full column is refused and the message under the board says so. Moves inside a column are always allowed.
- **Menu:** the three dots of a card open Move up, Move down and "Move to" each other column (a full column is disabled when the limit is enforced).
- **Keyboard** (with a card focused): Up and Down move the focus in the column, Left and Right to the neighbouring column; Alt + arrows move the card (Up and Down reorder, Left and Right change column); Enter or Space select it; M, the context menu key or Shift+F10 open its menu. Plain keys do nothing while the focus is not on a card.
- **Collapsing** a column leaves a narrow strip with the count and the title upright.
- **Overdue:** a due date before today is shown in red with the word "Overdue", unless the column is `done`.
- **Text:** everything from the records is HTML-encoded.
- **Avatars** reuse the Avatar styles and `NC.avatar.AvatarUtil` (initials and a color that depends on the name).
- **Message:** every move, refusal and cancel is written under the board, in a polite live region, so screen reader users hear it.

## Examples

```javascript
// Classic and Modern are the same
{
    xtype: 'nc-kanban',
    reference: 'board',
    height: 500,
    store: cardsStore,
    columns: [
        { value: 'todo', title: 'To do' },
        { value: 'doing', title: 'In progress', wipLimit: 3 },
        { value: 'done', title: 'Done', done: true }
    ],
    enforceWipLimit: true,
    listeners: {
        // A rule: nobody can finish a card that has no assignee
        beforecardmove: function (board, record, from, to, index) {
            return to !== 'done' || !Ext.isEmpty(record.get('assignee'));
        },
        // The application saves
        cardmove: function (board, record, from, to, index) {
            board.getStore().sync();
        }
    }
}
```

```javascript
// Add a card at the end of a column, and move another one by code
var board = this.lookup('board'),
    store = board.getStore();

store.add({
    id: 1001,
    title: 'My own card',
    status: 'todo',
    order: board.getCards('todo').length + 1,
    assignee: ['Ana López'],
    tags: ['bug'],
    dueDate: '2026-12-15',
    priority: 'high'
});

board.moveCard(store.getById(3), 'doing', 0);   // the top of "In progress"
```

## Texts for other languages

Override these properties on the class or in a subclass: `menuLabel`, `moveToText`, `moveUpText`, `moveDownText`, `dueText`, `overdueText`, `priorityText`, `emptyText`, `movedText`, `reorderedText`, `cancelledText`, `wipFullText`, `collapseText`, `expandText` and `wipText`.

## Styling

- Variables in `sass/etc/all.scss`: `$nc-kanban-board-background`, `-column-background`, `-column-border-color`, `-card-background`, `-card-border-color`, `-color`, `-muted-color`, `-focus-color`, `-selected-color`, `-drop-color`, `-blocked-color`, `-wip-full-color`, `-wip-over-background`, `-overdue-color`, `-tag-background`, `-priority-colors` (high, medium, low), `-collapsed-width` and `-phone-column-width`.
- Classes: `.nc-kanban`, `.nc-kb-columns`, `.nc-kanbancolumn` (`.nc-kb-collapsed`, `.nc-kb-wip-none|ok|full|over`, `.nc-kb-drop-ok`, `.nc-kb-drop-blocked`), `.nc-kb-header`, `.nc-kb-cards`, `.nc-kb-card` (`.nc-kb-p-<priority>`, `.nc-kb-selected`, `.nc-kb-drop-before`, `.nc-kb-drop-after`), `.nc-kb-tag`, `.nc-kb-due`, `.nc-kb-overdue`, `.nc-kb-status`.

## Accessibility

- Everything dragging does can be done with the menu or the keyboard. Each card is focusable (Tab), has a name that says its title, due date, priority and people, and a visible focus ring.
- Columns are regions named by their title. The count says "3 of 5 cards" to a screen reader, and the collapse button says whether it collapses or expands.
- State is written, not only colored: "Overdue Nov 28", "4 / 3", the selected card has a border, not only a color.

## Known limitations

- A column that is dragged near its top or bottom edge does not scroll by itself: for a long column use the menu or the keys.
- Every card of a column is a tab stop, so a column with many cards means many Tabs; use the arrows once inside.
- The cards are drawn by a view per column (no virtualization): meant for hundreds of cards, not tens of thousands.
- Escape during a drag uses a framework method that is not public (`handleDragCancel`); core `Ext.drag` has no public way to cancel.
- Columns cannot be reordered or added by the user; change `columns` and create the board again.
- Modern: the board scrolls sideways with snap on phones; Classic has a normal horizontal scroll.
