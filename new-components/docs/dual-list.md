# Dual List Selector

`nc-duallist` is a form field with two lists: the items that are available and the items that are selected. The user moves items between them with buttons, the keyboard, a double-click or dragging, can search each list, put the selected items in order and limit how many there can be. Classic and Modern have the same configs, methods and events, and draw the same markup.

Class: `NC.duallist.DualList` (`nc-duallist`). Helper: `NC.duallist.SelectionManager`.

Compared with Classic's `Ext.ux.form.ItemSelector` it adds a search box, "add all" and "remove all", a limit, locked items, multiple selection with Ctrl and Shift, a full keyboard path, and drag and drop that also works with touch. It also exists in Modern.

## Value

The value is an array of the `valueField` of the selected records, in the order of the selected list. `setValue` takes an array (or `null`) and removes duplicates; the values keep their type, so numeric ids stay numbers. A value that has no record in the store (yet) is kept and shown in the selected list as its raw text (in italics, with a tooltip), so the user can remove it.

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `store` | Store / Object / String | `null` | All the options (a store, its configuration, or its `storeId`). The store is never changed by moves; the lists follow its changes. |
| `displayField` | String | `'text'` | Field of the record with the text of an item. |
| `valueField` | String | `'id'` | Field of the record that is the value of the item. |
| `availableTitle` | String | `'Available'` | Title of the list of the items that are not selected. |
| `selectedTitle` | String | `'Selected'` | Title of the list of the selected items. |
| `searchable` | Boolean | `false` | A search box over each list. "Add all" and "Remove all" then only move the items that match. |
| `allowReorder` | Boolean | `false` | Let the user change the order of the selected items. |
| `allowDragDrop` | Boolean | `false` | Let the user drag items from one list to the other, and to a position of the selected list. |
| `maxSelections` | Number | `null` | The most items that can be selected. |
| `lockedValues` | Array | `null` | Values the user cannot remove: their item shows a padlock. See "Locked items". |
| `buttons` | String[] | see below | The buttons to show, in order. |
| `listHeight` | Number | `240` | Height of each list in pixels. |
| `accessibleLabel` | String | `null` | Name of the field for screen readers: the two lists are named "Permissions: Available" and "Permissions: Selected". Without it the label of the field is used. |

The names of the buttons are `'addAll'`, `'add'`, `'remove'`, `'removeAll'`, `'top'`, `'up'`, `'down'` and `'bottom'`. By default the first four are shown, and the last four with `allowReorder`; the reorder buttons are only shown with `allowReorder`.

Inherited field configs keep each toolkit's names:

| | Classic | Modern |
|---|---|---|
| Label | `fieldLabel` | `label` |
| Required (at least one selected) | `allowBlank: false` | `required: true` |
| Others | `name`, `disabled`, `readOnly`, `value`, `bind` | `name`, `disabled`, `readOnly`, `value`, `bind` |

## Methods

| Method | Description |
|---|---|
| `getValue()` / `setValue(array)` | The value (see "Value"). |
| `getSelectedRecords()` | The records of the selected values that are in the store, in order. |
| `reset()`, `isDirty()`, `validate()`, `isValid()` | The usual field methods. |
| `getStore()` / `setStore(store)` | The store. A store made from a configuration belongs to the field: it is destroyed with the field and when `setStore()` replaces it. A store you pass in, or find by its `storeId`, is never destroyed by the field. |
| `getMaxSelections()` / `setMaxSelections(n)`, `getLockedValues()` / `setLockedValues(values)`, and the `get` / `set` of the other configs | Every config can be changed at run time. |

## Events

| Event | Arguments | Description |
|---|---|---|
| `change` | `field, newValue, oldValue` | Standard field event, also when the order changes. |
| `beforeselectionchange` | `field, toAdd, toRemove` | Before records are added to the selection or taken out of it (buttons, keyboard, drop). `toAdd` and `toRemove` are arrays of records. Return `false` to cancel. With `maxSelections`, `toAdd` only has the records that fit. It does not fire when the items of the selected list are moved around, or for `setValue`. |

## Behavior

- **Lists:** the available list has the records that are not selected, in the order of the store. The selected list has the selected values in selection order.
- **Selecting inside a list:** click selects one item; Ctrl or Cmd plus click toggles one; Shift plus click selects a range; Space toggles the focused item; Shift plus the arrow keys extends the selection; Ctrl+A selects all the items shown.
- **Moving:** the buttons; a double-click, or Enter, on an item moves it (or the selection that has it); Delete removes the focused item from the selected list. After a keyboard move the focus stays in the list.
- **Reordering:** the top, up, down and bottom buttons move the selected items of the selected list (several keep their order among themselves); Ctrl+Up and Ctrl+Down move the focused item. Reordering is disabled while the selected list is filtered.
- **Search:** each list filters on its own, 250 ms after the user stops typing, with the text anywhere in the item (ignoring the case). The title shows "(3)" or "(2 / 5)" when filtered. Esc clears a search box.
- **Limit:** with `maxSelections` a move adds as many items as fit and the line under the lists says "Only 2 could be added: the maximum is 5". When none fits it says "The maximum of 5 was reached". A value that already has more items than the limit (`setValue` with a long array, or a lower `setMaxSelections`) is kept, and the line says "7 selected: over the maximum of 5" until the user removes some.
- **A store that is loading:** the selected values whose records have not arrived show muted (not as "Not in the list") and an empty list says "Loading..."; the lists draw again when the store has loaded.
- **A value that the store has twice:** the first record wins and the item shows once.
- **Buttons that are off:** they keep the keyboard focus (they are `aria-disabled`), so pressing "Add selected" with the keyboard does not drop you out of the field when it turns itself off; pressing one does nothing.
- **Dragging a long list:** it scrolls while the pointer is near the top or the bottom edge.
- **Drag and drop:** drag an item (or the selection that has it) to the other list, or to a position of the selected list: a line shows where it will land. Dropping on the available list removes the items. On touch screens a long press starts the drag, so scrolling still works. A filtered selected list takes dropped items at the end.
- **Disabled and read only:** nothing can be moved or dragged and the buttons are disabled. A disabled field also looks disabled, ignores clicks and keys and has nothing in the Tab order; a read only one keeps its items in the Tab order so the selection can be read.

## Locked items

`lockedValues: ['read']` makes the selected item "Read" permanent: it shows a padlock and a tooltip, and the remove button, "Remove all", Enter, Delete and dragging out of the list leave it selected (the line under the lists says "Locked items stay selected"). It can still be moved inside the selected list, and `setValue` can remove it.

## Submit

The value is submitted under the `name` of the field, an array in the order of the selected list. In Classic a form sends the name once for each value; in Modern `form.getSubmitValues()` returns the array.

## Examples

```javascript
// Classic
{
    xtype: 'nc-duallist',
    fieldLabel: 'Permissions',
    name: 'permissions',
    store: permissions,
    searchable: true,
    maxSelections: 5,
    lockedValues: ['read'],
    allowBlank: false,
    value: ['read', 'write'],
    listeners: { change: 'onPermissionsChange' }
}

// Modern
{
    xtype: 'nc-duallist',
    label: 'Permissions',
    name: 'permissions',
    store: permissions,
    searchable: true,
    maxSelections: 5,
    lockedValues: ['read'],
    required: true,
    value: ['read', 'write'],
    listeners: { change: 'onPermissionsChange' }
}
```

```javascript
// An ordered chooser, with drag and drop
{
    xtype: 'nc-duallist',
    store: columns,
    allowReorder: true,
    allowDragDrop: true,
    availableTitle: 'Columns',
    selectedTitle: 'Shown',
    buttons: ['add', 'remove', 'up', 'down']
}
```

```javascript
// Refuse something
listeners: {
    beforeselectionchange: function (field, toAdd, toRemove) {
        return !Ext.Array.some(toAdd, function (record) { return record.get('admin'); });
    }
}
```

## Texts for other languages

Override these properties on the class or in a subclass: `buttonsText` (the label and tooltip of each button), `searchText`, `searchLabel`, `emptyTexts` (`available`, `selected`, `noMatch`), `maxPartialText`, `maxFullText`, `maxExceededText`, `lockedText`, `lockedTitle`, `lockedLabel`, `missingText`, `loadingText`, `blankText`, and for what screen readers hear `announceTexts` (`added`, `removed`, `moved`), `itemsText` and `listLabel`.

## Styling

- Variables in `sass/etc/all.scss`: `$nc-duallist-gap`, `-button-width`, `-button-height`, `-border-color`, `-background`, `-color`, `-muted-color`, `-disabled-color`, `-missing-color`, `-lock-color`, `-hover-background`, `-selected-background`, `-focus-color`, `-drop-color`, `-status-color`.
- At run time (a dark page, a theme switch) each color can be set with a CSS custom property on the field or any of its ancestors: `--nc-dl-color`, `--nc-dl-background`, `--nc-dl-muted`, `--nc-dl-border`, `--nc-dl-disabled`, `--nc-dl-missing`, `--nc-dl-lock`, `--nc-dl-hover`, `--nc-dl-selected`, `--nc-dl-focus`, `--nc-dl-drop` and `--nc-dl-status`. The SASS variable is the fallback.
- Classes: `.nc-dl-root`, `.nc-dl-pane`, `.nc-dl-list`, `.nc-dl-item`, `.nc-dl-selected`, `.nc-dl-item-locked`, `.nc-dl-missing`, `.nc-dl-pending`, `.nc-dl-btn`, `.nc-dl-status`, `.nc-dl-disabled`, `.nc-dl-locked` (disabled or read only). Under 480px wide the lists stack and the buttons go in a row between them; on touch screens items and buttons are 44 px high.
- Right to left: positions use logical CSS properties, and the arrows that move items are mirrored under an element with `dir="rtl"` or the `x-rtl` class (a page that only sets `direction: rtl` in CSS gets the layout but not the mirrored arrows).

## Accessibility

- Each list is a `listbox` (multi-selectable) with `option` items, named by the field and its title ("Permissions: Available") when the field has a label or an `accessibleLabel`, and by its title alone otherwise; the field is a `group` with the same name. One item of each list is in the Tab order and the arrow keys move between them.
- In Classic `aria-required` (`allowBlank: false`) and `aria-invalid` are on the group; the hidden input of the framework cannot carry them.
- Every button has an accessible name and a tooltip. The line under the lists is a polite live region, so the limit message is read, and a second hidden live region says what each move did.
- The padlock is also given as text ("locked") for screen readers. Focus rings are visible and the colors keep a 4.5:1 contrast (disabled text is exempt).

## Known limitations

- Both lists are drawn completely (no virtualization): it is meant for up to a few thousand items (the demo has 5000; the lists do not draw again when a click only changes the highlight).
- `listHeight` is a fixed number of pixels: the field does not stretch to a `height` or `flex`.
- A double-click moves an item; on touch screens browsers do not always send it for a double-tap, so the buttons and Enter are the sure way.
- "Add all" and "Remove all" act on the items that the search shows, not on all items.
- A value whose record is not in the store is shown as its raw text.
- The framework's list selection events do not exist: use `change` and `beforeselectionchange`.
