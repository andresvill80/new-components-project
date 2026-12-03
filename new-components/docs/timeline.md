# Timeline

`nc-timeline` shows the records of a store as a vertical line of events: a marker and a card for each, optionally in groups ("Today", "Yesterday", "March 2026"), with relative dates ("3 hours ago") that stay up to date. Classic and Modern have the same configs, methods and events, and draw the same markup.

Class: `NC.timeline.Timeline` (`nc-timeline`). Helper: `NC.timeline.TimelineUtil`. The person avatar reuses `NC.avatar.AvatarUtil` and the avatar styles.

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `store` | Store / Object / String | `null` | The events, in the order they are shown (sort the store by date). A store configuration or a `storeId` also work. A store made from a configuration belongs to the timeline and is destroyed with it (or when `setStore()` replaces it); a store you pass in, or find by `storeId`, is never destroyed by the timeline. Replacing the store clears the selection. |
| `dateField` | String | `'date'` | Field with the date: a `Date`, the milliseconds of a date, or text in the ISO 8601 form, `Y-m-d H:i:s` or `Y-m-d`. For another form use a model field of type `date`. |
| `titleField` | String | `'title'` | Field with the title. |
| `textField` | String | `'text'` | Field with the text. |
| `iconField` | String | `'icon'` | Field with the CSS class of an icon for the marker, such as `x-fa fa-check`. Without it the marker is a small dot. |
| `statusField` | String | `'status'` | Field with the status. The item gets the class `nc-timeline-status-<status>`; `success`, `warning`, `error` and `info` have a color. |
| `personField` | String | `'person'` | Field with the name of a person: an avatar with the initials, in a color that is always the same for that name. |
| `dateFormat` | String | `'M j, Y H:i'` | `Ext.Date` format of a date that is not relative, and of the tooltip of one that is. |
| `relativeDates` | Boolean | `true` | Show the dates of the last 7 days as "3 hours ago". |
| `groupBy` | String | `null` | `'day'` or `'month'`: a title over each group of consecutive items of the same day or month. |
| `align` | String | `'left'` | `'left'`, or `'alternate'` (the line in the middle, the items on both sides). |
| `itemTpl` | String / Array / XTemplate | `null` | A template for the content of an item, see "Your own template". |
| `emptyText` | String | `'Nothing to show'` | Text shown when the store has no records (plain text, it is encoded). |
| `selectable` | Boolean | `true` | The user can pick an item, with the pointer or the keyboard; the items are then in the Tab order. |
| `narrowWidth` | Number | `480` | Below this width (px) the alternate layout is the left one. |
| `refreshInterval` | Number | `60000` | Milliseconds between the updates of the dates and groups. |
| `accessibleLabel` | String | `null` | Name of the timeline for screen readers: the timeline becomes a labelled region (`role="region"`, `aria-label`). Without it the timeline is an unnamed list. |

## Methods

| Method | Description |
|---|---|
| `getSelection()` | The record that is selected, or `null`. |
| `setSelection(record)` | Selects the item of a record (`null` clears it). It does not fire `itemselect`: only the user does. Only the items that change are touched; the timeline is not drawn again. |
| `setStore(store)` / `getStore()` | Replaces the store (see the `store` config). |
| `refreshTimeline()` | Draws the timeline again (it is drawn when the store or a config changes). |

## Events

| Event | Arguments | Description |
|---|---|---|
| `itemselect` | `timeline, record` | The user picked an item (pointer, or Enter / Space). |

## Behavior

- **Dates:** a date under 7 days old is "just now", "5 minutes ago", "3 hours ago" or "2 days ago" (days of the calendar). Older dates, and dates in the future, use `dateFormat`. With `relativeDates: false` all dates use it. The full date is the tooltip of a date.
- **Groups:** `'day'` titles are "Today", "Yesterday" and a date such as "Monday, March 2" (with the year when it is not the current one); `'month'` titles are "March 2026". Names of days and months come from `Ext.Date`, so a locale override applies. An item without a date is in the group "No date".
- **Updates:** the store is followed: adding, removing, editing, sorting and filtering records draw the timeline again. A task also draws it every `refreshInterval` ms while it is visible, so relative dates and "Today" stay right; the task stops when the timeline is destroyed. A timeline that was hidden is brought up to date as soon as it is shown again.
- **Selection:** a click, or Enter or Space on a focused item, selects it. Up, Down, Home and End move between items. One item is in the Tab order (the selected one, or the first).
- **Narrow:** below `narrowWidth` an `'alternate'` timeline uses the left layout.
- **Encoding:** all text that comes from a record is HTML-encoded. The icon and the status become CSS classes, so they only keep letters, digits, hyphens and underscores.

## Your own template

`itemTpl` replaces the content of the card. It gets the data of the record and, computed from the fields above, `title`, `text`, `person`, `status`, `dateText` (relative or formatted), `exactText` (formatted), `isoDate`, `initials` and `index`. Encode what you print:

```javascript
itemTpl: '<b>{title:htmlEncode}</b> <span>{dateText:htmlEncode}</span>'
```

## Examples

```javascript
// Classic and Modern are the same
{
    xtype: 'nc-timeline',
    store: {
        fields: ['title', 'text', 'person', 'status', 'icon', { name: 'date', type: 'date' }],
        data: [ /* events */ ],
        sorters: [{ property: 'date', direction: 'DESC' }]
    },
    groupBy: 'day',
    listeners: { itemselect: 'onEventSelect' }
}
```

```javascript
// Milestones in order, alternating, by month
{
    xtype: 'nc-timeline',
    store: milestones,
    groupBy: 'month',
    align: 'alternate',
    relativeDates: false
}
```

## Texts for other languages

Override these properties on the class or in a subclass: `statusLabels` of the timeline (the accessible text of each status), and `NC.timeline.TimelineUtil.texts` (`today`, `yesterday`, `noDate`, `justNow`, `ago` and the units).

## Styling

- Variables in `sass/etc/all.scss`: `$nc-timeline-line-color`, `-line-width`, `-marker-size`, `-gap`, `-default-color`, `-success-color`, `-warning-color`, `-error-color`, `-info-color`, `-background`, `-card-background`, `-card-border-color`, `-color`, `-muted-color`, `-selected-background`, `-focus-color`.
- Custom properties, for a dark page (the variable is the fallback), set on the timeline or any ancestor: `--nc-timeline-background`, `-color`, `-muted`, `-line`, `-card-background`, `-card-border`, `-selected-background`, `-focus`, `-default`, `-success`, `-warning`, `-error`, `-info`.
- Right to left: the line, the markers, the card padding and the two sides of the alternate layout use logical CSS properties, so they swap on a right to left page (`direction: rtl`, or Ext's `x-rtl`).
- Classes: `.nc-timeline`, `.nc-tl-group`, `.nc-tl-grouptitle`, `.nc-tl-item`, `.nc-tl-marker`, `.nc-tl-card`, `.nc-tl-selected`, `.nc-timeline-status-<status>`, `.nc-timeline-alternate`, `.nc-timeline-narrow`.

## Accessibility

- With `accessibleLabel` the timeline is a named region.
- Groups and items are nested lists, group titles are headings, and dates are `<time>` elements with a `datetime`.
- The marker is decorative (`aria-hidden`). The status is also given as text for screen readers, so it is not only a color.
- When `selectable`, the items are focusable, the selected one has `aria-current="true"`, and the focus ring is visible. Marker colors keep a 3:1 contrast against the page.

## Known limitations

- The whole store is drawn (there is no virtualization): it is meant for feeds of up to a few hundred events (a change of the data draws all of them again; picking an item does not).
- The person is shown as initials and a color only, with no picture.
- The framework data view events (`selectionchange`, `itemtap`) do not exist: use `itemselect` and `getSelection()`.
- The line is drawn over the whole list, so it also passes behind the group titles of the left layout; the alternate layout hides it behind them.
