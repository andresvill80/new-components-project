# Tree Picker Field

`nc-treepicker` is a field whose picker is a tree. The user picks one node, or checks several, and can filter the tree with a search box. Classic and Modern have the same configs, methods and events.

Class: `NC.treepicker.TreePicker` (`nc-treepicker`). Helper: `NC.treepicker.TreePickerUtil`.

It adds a multiple selection, a search box and a path in the text of the field to what Classic's `Ext.ux.TreePicker` does, and it also exists in Modern.

## Value

The value is the `valueField` of the picked node (`null` for none), or an array of them with `multiSelect`. `setValue` takes the same, and `null` or `[]` clears it. A value whose node is not loaded yet is kept: the field shows the value, and shows the text of the node when it loads.

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `store` | TreeStore / Object / String | `null` | The tree store, its configuration, or its `storeId`. |
| `displayField` | String | `'text'` | Field of the node with the text. |
| `valueField` | String | `'id'` | Field of the node that is the value. |
| `multiSelect` | Boolean | `false` | Check several nodes; the value is an array. |
| `selectable` | String / Function | `'leaf'` | Which nodes can be picked: `'leaf'`, `'all'`, or `function (node)` returning `true`. Other nodes open and close when they are picked. |
| `searchable` | Boolean | `false` | Show a search box in the picker. |
| `showPath` | Boolean | `false` | Show a node with its ancestors, "Europe / Spain / Madrid". |
| `pathSeparator` | String | `' / '` | Text between the names of the path. |
| `expandOnOpen` | String | `'selected'` | What the picker opens: `'selected'` (the ancestors of the selection), `'all'` (every node: a lazy tree is loaded completely) or `'none'`. |
| `pickerHeight` | Number | `300` | Height of the picker (the largest height in Classic). |
| `maxTagsShown` | Number | `3` | With `multiSelect`, how many names the field shows before "+N more". |
| `cascadeCheck` | Boolean | `false` | Checking (or unchecking) a node does the same to the loaded nodes below it that can be picked. |

`multiSelect`, `selectable`, `searchable`, `cascadeCheck` and `pickerHeight` are applied when the picker is created (the first time it opens). The others can change at any time.

Inherited field configs keep each toolkit's names:

| | Classic | Modern |
|---|---|---|
| Label | `fieldLabel` | `label` |
| Required | `allowBlank: false` | `required: true` |
| Placeholder | `emptyText` | `placeholder` |
| Others | `name`, `disabled`, `readOnly`, `value`, `bind` | `name`, `disabled`, `readOnly`, `value`, `bind` |

## Methods

| Method | Description |
|---|---|
| `getValue()` / `setValue(value)` | The value (see "Value"). |
| `getSelection()` | The node (or `null`), or an array of nodes with `multiSelect`; only the nodes that are loaded. |
| `reset()`, `isDirty()`, `validate()`, `isValid()` | The usual field methods. |

## Events

| Event | Arguments | Description |
|---|---|---|
| `change` | `field, newValue, oldValue` | Standard field event. |
| `select` | `field, nodeOrNodes` | The user picked a node, or checked or unchecked one (then all the checked nodes are passed). Not fired by `setValue`. |

## Behavior

- **Opening:** the picker opens on the selection (see `expandOnOpen`): the ancestors of the first selected node open and the node is shown and highlighted. With `searchable` the focus goes to the search box, otherwise to the tree.
- **Single select:** a click or Enter on a node that can be picked sets the value, fires `select` and closes the picker. On a node that cannot be picked it opens or closes the node.
- **Multiple select:** only the nodes that can be picked have a checkbox. The picker stays open while you check. Clicking the text of a node, or pressing Enter or Space on it, toggles its checkbox.
- **Search:** typing in the search box (after 300 ms) shows the nodes whose text contains the term (ignoring the case) and the nodes above them, opens those, and marks the matched text. Clearing the box brings back the whole tree. Only nodes that are loaded are searched. Typing a character while the tree has the focus moves it to the search box.
- **Closing:** Esc clears the search first, and a second Esc closes the picker. The search is cleared and its filter removed whenever the picker closes.
- **Text of the field:** the text of the node, or its path with `showPath`. With `multiSelect`, the first `maxTagsShown` names, then "+N more".
- **Keyboard:** Down opens the picker, arrows move in the tree, Left and Right close and open folders, Enter picks, Esc closes.

## Submit

The value is submitted under the `name` of the field. In Classic a form sends an array once for each value (`cities=a&cities=b`). In Modern `form.getSubmitValues()` returns the array.

## Examples

```javascript
// Classic
{
    xtype: 'nc-treepicker',
    fieldLabel: 'Region',
    name: 'region',
    store: { type: 'tree', root: { expanded: true, children: [ /* nodes */ ] } },
    searchable: true,
    showPath: true,
    allowBlank: false,
    listeners: { select: 'onRegionSelect' }
}

// Modern
{
    xtype: 'nc-treepicker',
    label: 'Region',
    name: 'region',
    store: { type: 'tree', root: { expanded: true, children: [ /* nodes */ ] } },
    searchable: true,
    showPath: true,
    required: true,
    listeners: { select: 'onRegionSelect' }
}
```

```javascript
// Several cities, only the nodes at the third level can be picked
{
    xtype: 'nc-treepicker',
    store: 'regions',
    multiSelect: true,
    selectable: function (node) { return node.get('depth') === 3; },
    maxTagsShown: 2
}
```

## Texts for other languages

Override these properties on the class or in a subclass: `searchText` (the placeholder of the search box), and `NC.treepicker.TreePickerUtil.moreText` (`'+{0} more'`).

## Styling

- Variables in `sass/etc/all.scss`: `$nc-treepicker-background`, `-mark-background`, `-mark-color`.
- Classes: `.nc-treepicker`, `.nc-treepicker-panel`, `.nc-tp-mark` (the matched text). The tree itself uses the framework's styles.

## Accessibility

- The framework's tree provides the keyboard navigation and the roles (`tree`, `treeitem`, `checkbox`). The field has the role of a combo box, and its `aria-expanded` follows the picker.
- The matched text is marked with `<mark>` (a color and the element, not only color).
- Everything works from the keyboard: Down opens the picker, and Esc closes it and gives the focus back to the field.

## Known limitations

- The search filters the `TreeStore` you give the field while the picker is open, so any other view that shows the same store is filtered too. The filter is removed when the picker closes.
- The checked state of a multiple selection is the `checked` field of the nodes of the store (it is not persisted and does not make the nodes dirty). Nodes that cannot be picked get no checkbox.
- Only the nodes that are loaded are searched, can be found for a value, and are checked by `cascadeCheck`. The text of a value for a node that has not been loaded is the value itself.
- The selection is shown as text ("A, B, C +2 more"), not as chips.
- Modern phones get the same floated picker (as wide as the field), not an edge picker.
