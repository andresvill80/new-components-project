/**
 * A page of a site map: a node of the tree of a {@link NC.sitemap.SiteMapBuilder}.
 *
 * The field that says whether the page is in the generated sitemap is `inSitemap`, not
 * `visible`: every node of a tree store already has a `visible` field of its own (setting it to
 * `false` hides the node from the tree), and the two must not be mixed up. In the exported JSON
 * and XML the same thing is called `visible`.
 */
Ext.define('NC.sitemap.PageNode', {
    extend: 'Ext.data.TreeModel',

    fields: [
        // The title of the page.
        { name: 'text', type: 'string', defaultValue: 'New page' },

        // The last part of the address of the page, such as `about-us`. Empty only for the home page.
        { name: 'slug', type: 'string', defaultValue: '' },

        // The whole address: the base URL and the slugs of the page and its ancestors. Calculated.
        { name: 'url', type: 'string', persist: false },

        // `true` if the page goes in the sitemap.
        { name: 'inSitemap', type: 'boolean', defaultValue: true },

        // From 0.0 to 1.0.
        { name: 'priority', type: 'number', defaultValue: 0.5 },

        // always, hourly, daily, weekly, monthly, yearly or never.
        { name: 'changefreq', type: 'string', defaultValue: 'monthly' },

        { name: 'lastmod', type: 'date', dateFormat: 'Y-m-d' },
        { name: 'notes', type: 'string' },

        // `true` while the slug is made from the title: it follows the title when the title changes.
        { name: 'autoSlug', type: 'boolean', defaultValue: true, persist: false }
    ]
});
