# Site Map Builder

`nc-sitemapbuilder` edits the page structure of a web site: a tree of pages, a form with the properties of the selected page, a toolbar, and import and export as JSON or as the XML of the [sitemaps.org](https://www.sitemaps.org/protocol.html) protocol. Classic and Modern have the same configs, methods and events.

Classes: `NC.sitemap.SiteMapBuilder` (`nc-sitemapbuilder`), `NC.sitemap.PageNode` (the model of a page, a `TreeModel`) and `NC.sitemap.SiteMapUtil` (slugs, addresses, validation, JSON and XML; usable on its own).

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `baseUrl` | String | `''` | The address of the site, for example `'https://www.example.com'`. The address of a page is this plus the slugs of the page and its ancestors. |
| `store` | Ext.data.TreeStore | `null` | A tree store of `NC.sitemap.PageNode`. An empty one is made if none is given. Read when the builder is created. |
| `pages` | Array / String | `null` | The pages to start with: an array of pages or a JSON text (see "The JSON"). |
| `readOnly` | Boolean | `false` | Show the pages but do not let the user change them. |
| `maxDepth` | Number | `6` | The deepest level that is allowed (1 is the first level). |
| `allowDragDrop` | Boolean | `true` | Let the user move pages by dragging them. |

## Methods

| Method | Description |
|---|---|
| `loadSiteMap(json)` | Replaces the pages with an array, or with the text of a JSON. Throws an `Error` that says what is wrong if it cannot read it. |
| `getSiteMap(withIds)` | The pages as nested plain objects (`children`). |
| `exportJson()` / `exportXml()` | The site map as a string. The XML has only the pages that are in the sitemap. |
| `download(format)` | Saves `'json'` or `'xml'` as a file. |
| `importJsonFile()` | Opens the file dialog and loads the JSON file that is picked. |
| `validate()` | Returns the problems, `{ node, field, message }` each; an empty array when all is right. |
| `getSelectedPage()` / `selectPage(node)` | The selected page; select a page (its parents are opened). |
| `addPage(asChild)` | Adds a child of the selected page, or a sibling after it, and starts renaming it. |
| `renamePage()`, `deletePage()`, `movePage('up' / 'down')`, `indentPage()`, `outdentPage()` | The same actions as the buttons. |
| `expandAll()` / `collapseAll()` | Open or close every page. |
| `setReadOnly()`, `setMaxDepth()`, `setAllowDragDrop()`, `setBaseUrl()` | Change a config later. |

## Events

| Event | Arguments | Description |
|---|---|---|
| `change` | `builder` | After any change to the pages: added, deleted, moved, or a property edited. Changes that come together fire it once. |
| `pageselect` | `builder, node` | A page was selected (`node` is `null` when the selection is cleared). |

## The pages (PageNode)

| Field | Description |
|---|---|
| `text` | The title of the page. |
| `slug` | The part of the address that belongs to this page. Lowercase letters, digits and hyphens. |
| `url` | Calculated, never edited: `baseUrl` and the slugs of the ancestors and the page. |
| `inSitemap` | `false` hides the page from the XML (the tree shows "not in sitemap"). In the JSON it is called `visible`. |
| `priority` | 0.0 to 1.0 (default 0.5). |
| `changefreq` | `always`, `hourly`, `daily`, `weekly`, `monthly` (default), `yearly` or `never`. |
| `lastmod` | The date of the last change. |
| `notes` | Free text, not exported to the XML. |

## The JSON

An array of pages, or an object with the array in `pages`. Each page has `text`, `slug`, `visible`, `priority`, `changefreq`, `lastmod` (`'Y-m-d'`), `notes` and `children`. Export and import are lossless: exporting, clearing and importing gives the same text. The address is not saved; it is calculated again.

```json
[{
    "text": "Company",
    "slug": "company",
    "visible": true,
    "priority": 0.8,
    "changefreq": "monthly",
    "lastmod": "2026-03-01",
    "notes": "",
    "children": [{ "text": "Team", "slug": "team", "children": [] }]
}]
```

## Behavior

- **Slugs:** a new page's slug comes from its title (lowercase, accents removed, spaces to hyphens) and follows the title until the user edits the slug by hand. A slug is unique among the pages of the same level: if the title or a move would repeat one, the page gets `-2`, `-3`... and the status bar says so. A typed slug is checked when the field loses focus, not on every key.
- **The home page:** a first-level page may have an empty slug; its address is `baseUrl/`. At the other levels an empty slug is a problem.
- **Addresses:** recalculated for a page and all its subpages when its slug or its parent changes, by any means (form, dragging, buttons, keys, import).
- **Depth:** an action that would go past `maxDepth` (add child, indent, a drop) is refused with a message. Dragging is vetoed before it happens.
- **Without dragging:** every structural action has a button and a key, so the builder is complete where dragging is awkward. F2 renames, Delete deletes (it asks and tells how many subpages go with it), Alt+Up and Alt+Down move, Alt+Right indents and Alt+Left outdents. The keys do nothing while the user types in a field.
- **Editing:** double-click (Classic) or double-tap (Modern) a title to rename it. The form on the right edits the other properties and has the calculated address.
- **XML:** `urlset` with a `url` for each page that is in the sitemap: `loc`, `lastmod`, `changefreq`, `priority`. Text is escaped with `Ext.String.htmlEncode`.
- **Validation:** `validate()` reports an empty title, a missing or badly written slug, a slug used twice at one level, a page deeper than `maxDepth`, a priority outside 0 to 1 and an unknown `changefreq`. A page with a problem can be selected with `selectPage(problem.node)`.

## Examples

```javascript
// Classic and Modern are the same
{
    xtype: 'nc-sitemapbuilder',
    reference: 'builder',
    height: 520,
    baseUrl: 'https://www.example.com',
    maxDepth: 4,
    pages: [{ text: 'Home', slug: '' }, { text: 'Products', slug: 'products' }],
    listeners: {
        change: 'onSiteMapChange',
        pageselect: 'onPageSelect'
    }
}
```

```javascript
// Save, and check before saving
var builder = this.lookup('builder'),
    problems = builder.validate();

if (problems.length) {
    builder.selectPage(problems[0].node);
} else {
    Ext.Ajax.request({ url: '/api/sitemap', jsonData: builder.getSiteMap() });
    // or: builder.download('xml');
}
```

## Texts for other languages

Override these properties on the class or in a subclass: `buttonsText` (one entry for each button), `fieldTexts` (the labels of the form and the tree), `confirmTitle`, `confirmText`, `confirmChildrenText`, `depthText`, `renamedText`, `importTitle` and `hiddenText`.

## Styling

- Variables in `sass/etc/all.scss`: `$nc-sitemap-hidden-color`, `$nc-sitemap-hidden-background`, `$nc-sitemap-status-color`.
- Classes: `.nc-sm-hidden` (the "not in sitemap" badge) and `.nc-sm-status` (the status bar text).

## Accessibility

- Everything that dragging does can be done with the buttons and the keyboard, and the toolbar buttons are real buttons with their names.
- The tree and the form use each toolkit's own keyboard and screen reader support. Messages (depth, renamed slugs) appear in the status bar as text.
- A page that is not in the sitemap says so in words, not only in color.

## Known limitations

- Dragging was tested with the mouse; on touch screens the buttons are the reliable way to move pages.
- The whole tree is rendered, so it is meant for hundreds of pages, not tens of thousands.
- `lastmod` is edited as a date, not a time; the XML has `Y-m-d`.
- Importing replaces the whole site map; there is no merge.
