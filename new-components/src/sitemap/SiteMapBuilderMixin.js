/**
 * Shared behavior of {@link NC.sitemap.SiteMapBuilder} for both toolkits: the configs, the store of
 * pages, every action (add, rename, delete, move, indent, outdent), the slugs and the addresses
 * that follow the titles and the position of a page, the validation, the JSON and XML import and
 * export, the download, and the events. It is a mixin because the builder is a panel in each toolkit.
 *
 * The toolkit class builds the tree, the properties form and the toolbar, and must:
 *
 * - call {@link #getSiteMapStore} to get the store for its tree, and {@link #initSiteMap} once the
 *   tree and the form exist;
 * - tell the mixin about the selection ({@link #onPageSelected}), the keyboard
 *   ({@link #onSiteMapKeyDown}), a drop ({@link #canDropPages}) and a change of a field of the form
 *   ({@link #applySiteMapProperty});
 * - implement {@link #getSiteTree}, {@link #getTreeSelectedNode}, {@link #selectTreeNode},
 *   {@link #startTreeEdit}, {@link #loadPageProperties}, {@link #refreshSiteMapTools},
 *   {@link #applySiteMapState} and {@link #setSiteMapStatus}.
 *
 * The pages are the nodes of a tree store, of the model {@link NC.sitemap.PageNode}.
 */
Ext.define('NC.sitemap.SiteMapBuilderMixin', {
    mixinId: 'sitemapbuilder',

    requires: [
        'NC.sitemap.PageNode',
        'NC.sitemap.SiteMapUtil',
        'Ext.Array',
        'Ext.String',
        'Ext.data.StoreManager',
        'Ext.data.TreeStore'
    ],

    /**
     * @event change
     * Fires after any change of the pages: a page was added, removed or moved, or one of its
     * properties changed. Several changes that come together fire it once.
     * @param {NC.sitemap.SiteMapBuilder} builder This builder.
     */

    /**
     * @event pageselect
     * Fires when a page is selected.
     * @param {NC.sitemap.SiteMapBuilder} builder This builder.
     * @param {NC.sitemap.PageNode} node The page, or `null` when the selection was cleared.
     */

    /**
     * @property {Object} buttonsText
     * Labels of the buttons. Override for other languages.
     */
    buttonsText: {
        addChild: 'Add child',
        addSibling: 'Add sibling',
        rename: 'Rename',
        remove: 'Delete',
        up: 'Move up',
        down: 'Move down',
        indent: 'Indent',
        outdent: 'Outdent',
        expandAll: 'Expand all',
        collapseAll: 'Collapse all',
        importJson: 'Import JSON',
        exportJson: 'Export JSON',
        exportXml: 'Export XML'
    },

    /**
     * @property {String} confirmTitle
     * Title of the question that is asked before a page is deleted.
     */
    confirmTitle: 'Delete page',

    /**
     * @property {String} confirmText
     * Question for a page with no subpages: `{0}` is its title.
     */
    confirmText: 'Delete "{0}"?',

    /**
     * @property {String} confirmChildrenText
     * Question for a page with subpages: `{0}` is its title, `{1}` the number of subpages.
     */
    confirmChildrenText: 'Delete "{0}" and its {1} subpages?',

    /**
     * @property {String} depthText
     * Message when an action would make the tree too deep: `{0}` is `maxDepth`.
     */
    depthText: 'At most {0} levels are allowed',

    /**
     * @property {String} renamedText
     * Message when a slug is changed because another page at the same level has it: `{0}` is the
     * title, `{1}` the new slug.
     */
    renamedText: 'The slug of "{0}" is now "{1}": the other one was taken at its new place',

    /**
     * @property {String} importTitle
     * Title of the message when a file cannot be imported.
     */
    importTitle: 'Import failed',

    /**
     * @property {String} hiddenText
     * What the tree shows next to a page that is not in the sitemap.
     */
    hiddenText: 'not in sitemap',

    config: {
        /**
         * @cfg {String} baseUrl
         * The address of the site, for example `'https://www.example.com'`. The address of a page
         * is this and the slugs of the page and its ancestors.
         */
        baseUrl: '',

        /**
         * @cfg {Ext.data.TreeStore} store
         * The store of pages (a tree store of {@link NC.sitemap.PageNode}). An empty one is made
         * if there is none. Read when the builder is created.
         */
        store: null,

        /**
         * @cfg {Boolean} readOnly
         * `true` to show the pages but not let the user change them.
         */
        readOnly: false,

        /**
         * @cfg {Number} maxDepth
         * The deepest level of pages that is allowed (1 is the first level).
         */
        maxDepth: 6,

        /**
         * @cfg {Boolean} allowDragDrop
         * `true` to let the user move pages by dragging them.
         */
        allowDragDrop: true,

        /**
         * @cfg {String/Object[]} pages
         * The pages to start with: an array of pages, or the text of a JSON (see
         * {@link #method-loadSiteMap}). To load a site map later call `loadSiteMap`.
         */
        pages: null
    },

    updatePages: function (pages) {
        if (this.siteMapReady && pages) {
            this.loadSiteMap(pages);
        }
    },

    applyBaseUrl: function (url) {
        return String(Ext.valueFrom(url, '')).replace(/\s+/g, '');
    },

    applyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyMaxDepth: function (depth) {
        return Ext.isNumeric(depth) && +depth >= 1 ? Math.floor(+depth) : 6;
    },

    updateStore: function (store) {
        var me = this;

        Ext.destroy(me.siteMapStoreListeners);
        me.siteMapStoreListeners = null;

        if (store) {
            me.siteMapStoreListeners = store.on({
                nodeappend: 'onSiteMapNodeAdded',
                nodeinsert: 'onSiteMapNodeAdded',
                nodemove: 'onSiteMapNodeMoved',
                noderemove: 'onSiteMapNodeRemoved',
                update: 'onSiteMapUpdate',
                scope: me,
                destroyable: true
            });
        }
    },

    updateBaseUrl: function () {
        var me = this,
            store = me.getStore();

        if (me.siteMapReady && store && store.getRoot()) {
            me.updateUrls(store.getRoot());
            me.scheduleSiteMapChange();
        }
    },

    updateReadOnly: function () {
        this.refreshSiteMapState();
    },

    updateMaxDepth: function () {
        // updaters run while the config is applied, before the toolbars exist
        if (this.siteMapReady) {
            this.refreshSiteMapTools();
        }
    },

    updateAllowDragDrop: function () {
        this.refreshSiteMapState();
    },

    /**
     * Gets the store of pages, making an empty one if there is none yet.
     * @return {Ext.data.TreeStore}
     * @protected
     */
    getSiteMapStore: function () {
        var me = this,
            store = me.getStore();

        if (!store) {
            store = Ext.create('Ext.data.TreeStore', {
                model: 'NC.sitemap.PageNode',
                root: { expanded: true, text: 'Site', children: [] },
                proxy: { type: 'memory' }
            });

            me.setStore(store);
        }

        return store;
    },

    /**
     * Starts the builder: the addresses are calculated. Call once the tree and the form exist.
     * @protected
     */
    initSiteMap: function () {
        var me = this,
            store = me.getSiteMapStore();

        me.siteMapReady = true;
        me.pendingNodes = [];

        if (store.getRoot()) {
            me.updateUrls(store.getRoot());
        }

        me.refreshSiteMapTools();
        me.applySiteMapState();

        if (me.getPages()) {
            me.loadSiteMap(me.getPages());
        }
    },

    /**
     * Releases the timers and the listeners. Call from `doDestroy`.
     * @protected
     */
    destroySiteMap: function () {
        var me = this;

        me.siteMapReady = false;
        Ext.undefer(me.changeTimer);
        Ext.undefer(me.queueTimer);
        Ext.destroy(me.siteMapStoreListeners);
        me.siteMapStoreListeners = null;
    },

    // ---------------------------------------------------------------------------------------
    // The pages

    /**
     * Gets the page that is selected.
     * @return {NC.sitemap.PageNode} The page, or `null`.
     */
    getSelectedPage: function () {
        var node = this.getTreeSelectedNode();

        return node && !node.isRoot() ? node : null;
    },

    /**
     * Selects a page (its parents are opened).
     * @param {NC.sitemap.PageNode} node
     */
    selectPage: function (node) {
        if (node) {
            node.bubble(function (ancestor) {
                if (ancestor !== node && !ancestor.isRoot() && !ancestor.isExpanded()) {
                    ancestor.expand();
                }
            });
        }

        this.selectTreeNode(node);
    },

    /**
     * Opens every page.
     */
    expandAll: function () {
        this.getSiteTree().expandAll();
    },

    /**
     * Closes every page.
     */
    collapseAll: function () {
        this.getSiteTree().collapseAll();
    },

    /**
     * Gets the pages as nested items (see {@link NC.sitemap.SiteMapUtil}).
     * @param {Boolean} [withIds] `true` to add the `id` of each node.
     * @return {Object[]}
     */
    getSiteMap: function (withIds) {
        var store = this.getSiteMapStore(),
            root = store.getRoot();

        function toItem(node) {
            var lastmod = node.get('lastmod'),
                item = {
                    text: node.get('text'),
                    slug: node.get('slug'),
                    visible: !!node.get('inSitemap'),
                    priority: node.get('priority'),
                    changefreq: node.get('changefreq'),
                    lastmod: lastmod ? Ext.Date.clearTime(lastmod, true) : null,
                    notes: node.get('notes') || '',
                    children: Ext.Array.map(node.childNodes, toItem)
                };

            if (withIds) {
                item.id = node.getId();
            }

            return item;
        }

        return root ? Ext.Array.map(root.childNodes, toItem) : [];
    },

    /**
     * Replaces all the pages with the ones of a site map.
     * @param {String/Object[]} json The text of a JSON, or its data: an array of pages (see
     * {@link NC.sitemap.SiteMapUtil#parseJson}).
     */
    loadSiteMap: function (json) {
        var me = this,
            util = NC.sitemap.SiteMapUtil,
            items = util.parseJson(json),
            store = me.getSiteMapStore();

        me.siteMapBusy = true;

        store.setRoot({
            expanded: true,
            text: 'Site',
            children: util.toNodeData(items)
        });

        me.siteMapBusy = false;
        me.updateUrls(store.getRoot());
        me.onPageSelected(null);
        me.setSiteMapStatus('');
        me.scheduleSiteMapChange();
    },

    /**
     * Gets the site map as the text of a JSON.
     * @return {String}
     */
    exportJson: function () {
        return NC.sitemap.SiteMapUtil.toJson(this.getSiteMap());
    },

    /**
     * Gets the site map as XML (the sitemaps.org protocol): the pages that are in the sitemap.
     * @return {String}
     */
    exportXml: function () {
        return NC.sitemap.SiteMapUtil.toXml(this.getSiteMap(), this.getBaseUrl());
    },

    /**
     * Makes the browser download the site map as a file.
     * @param {String} format `'json'` or `'xml'`.
     */
    download: function (format) {
        var xml = format === 'xml',
            text = xml ? this.exportXml() : this.exportJson(),
            // native: a Blob is the file that the browser downloads
            blob = new Blob([text], { type: xml ? 'application/xml' : 'application/json' }),
            // native: an object URL is the address of the Blob
            url = window.URL.createObjectURL(blob),
            link = Ext.getBody().createChild({
                tag: 'a',
                href: url,
                download: xml ? 'sitemap.xml' : 'sitemap.json',
                style: 'display:none'
            });

        // native: a click on a link with `download` starts the download
        link.dom.click();
        link.destroy();

        // native: the object URL is released (after the download has started)
        Ext.defer(function () {
            window.URL.revokeObjectURL(url);
        }, 1000);
    },

    /**
     * Opens the file dialog and loads the JSON file that the user picks.
     */
    importJsonFile: function () {
        var me = this,
            input = Ext.getBody().createChild({
                tag: 'input',
                type: 'file',
                accept: '.json,application/json',
                style: 'display:none'
            });

        input.on('change', function () {
            // native: the file that the user picked is in the input
            var file = input.dom.files[0],
                // native: a FileReader reads the text of a file
                reader = new FileReader();

            reader.onload = function () {
                me.importSiteMapText(reader.result);
            };

            if (file) {
                reader.readAsText(file);
            }

            input.destroy();
        });

        // native: a click on the input opens the file dialog
        input.dom.click();
    },

    /**
     * Loads the text of a JSON, and tells the user if it cannot be.
     * @param {String} text
     * @private
     */
    importSiteMapText: function (text) {
        try {
            this.loadSiteMap(text);
        }
        catch (e) {
            Ext.Msg.alert(this.importTitle, e.message);
        }
    },

    /**
     * Checks the pages.
     * @return {Object[]} Problems: `{ node, field, message }`. Empty when all is right.
     */
    validate: function () {
        var me = this,
            store = me.getSiteMapStore();

        return Ext.Array.map(NC.sitemap.SiteMapUtil.validate(me.getSiteMap(true), {
            maxDepth: me.getMaxDepth()
        }), function (problem) {
            return {
                node: store.getNodeById(problem.id),
                field: problem.field,
                message: problem.message
            };
        });
    },

    // ---------------------------------------------------------------------------------------
    // Actions

    /**
     * Adds a new page and starts renaming it.
     * @param {Boolean} asChild `true` for a child of the selected page, `false` for a sibling after
     * it. With no page selected the new page goes at the end of the first level.
     * @return {NC.sitemap.PageNode} The new page, or `null` if it is not allowed.
     */
    addPage: function (asChild) {
        var me = this,
            selected = me.getSelectedPage(),
            root = me.getSiteMapStore().getRoot(),
            parent = asChild && selected ? selected : (selected ? selected.parentNode : root),
            node;

        if (me.getReadOnly() || parent.getDepth() + 1 > me.getMaxDepth()) {
            me.setSiteMapStatus(Ext.String.format(me.depthText, me.getMaxDepth()));

            return null;
        }

        if (asChild || !selected) {
            node = parent.appendChild(me.createPage(parent));
        }
        else {
            node = parent.insertBefore(me.createPage(parent), selected.nextSibling);
        }

        if (!parent.isRoot()) {
            parent.expand();
        }

        me.selectPage(node);
        me.startTreeEdit(node);

        return node;
    },

    /**
     * Starts renaming the selected page in the tree.
     */
    renamePage: function () {
        var node = this.getSelectedPage();

        if (node && !this.getReadOnly()) {
            this.startTreeEdit(node);
        }
    },

    /**
     * Asks, and deletes the selected page and its subpages.
     */
    deletePage: function () {
        var me = this,
            node = me.getSelectedPage(),
            count;

        if (!node || me.getReadOnly()) {
            return;
        }

        count = me.countDescendants(node);

        Ext.Msg.confirm(me.confirmTitle, count
            ? Ext.String.htmlEncode(Ext.String.format(me.confirmChildrenText, node.get('text'), count))
            : Ext.String.htmlEncode(Ext.String.format(me.confirmText, node.get('text'))),
        function (button) {
            var next;

            if (button === 'yes' && node.parentNode && !me.destroyed) {
                next = node.nextSibling || node.previousSibling || node.parentNode;

                node.remove();
                me.selectPage(next && !next.isRoot() ? next : null);
            }
        });
    },

    /**
     * Moves the selected page up or down among its siblings.
     * @param {String} direction `'up'` or `'down'`.
     */
    movePage: function (direction) {
        var me = this,
            node = me.getSelectedPage(),
            parent = node && node.parentNode;

        if (!node || me.getReadOnly()) {
            return;
        }

        if (direction === 'up' && node.previousSibling) {
            parent.insertBefore(node, node.previousSibling);
        }
        else if (direction === 'down' && node.nextSibling) {
            parent.insertBefore(node, node.nextSibling.nextSibling);
        }

        me.selectPage(node);
    },

    /**
     * Makes the selected page a child of the page before it.
     */
    indentPage: function () {
        var me = this,
            node = me.getSelectedPage(),
            previous = node && node.previousSibling;

        if (!node || !previous || me.getReadOnly()) {
            return;
        }

        if (previous.getDepth() + me.getSubtreeHeight(node) > me.getMaxDepth()) {
            me.setSiteMapStatus(Ext.String.format(me.depthText, me.getMaxDepth()));

            return;
        }

        previous.expand();
        previous.appendChild(node);
        me.selectPage(node);
    },

    /**
     * Makes the selected page a sibling of its parent, after it.
     */
    outdentPage: function () {
        var me = this,
            node = me.getSelectedPage(),
            parent = node && node.parentNode;

        if (!node || me.getReadOnly() || !parent || parent.isRoot()) {
            return;
        }

        parent.parentNode.insertBefore(node, parent.nextSibling);
        me.selectPage(node);
    },

    /**
     * Runs the action of a button.
     * @param {String} action A key of `buttonsText`.
     * @protected
     */
    runSiteMapAction: function (action) {
        var me = this;

        switch (action) {
            case 'addChild':
                me.addPage(true);
                break;
            case 'addSibling':
                me.addPage(false);
                break;
            case 'rename':
                me.renamePage();
                break;
            case 'remove':
                me.deletePage();
                break;
            case 'up':
            case 'down':
                me.movePage(action);
                break;
            case 'indent':
                me.indentPage();
                break;
            case 'outdent':
                me.outdentPage();
                break;
            case 'expandAll':
                me.expandAll();
                break;
            case 'collapseAll':
                me.collapseAll();
                break;
            case 'importJson':
                me.importJsonFile();
                break;
            case 'exportJson':
                me.download('json');
                break;
            case 'exportXml':
                me.download('xml');
                break;
        }
    },

    /**
     * Tells which buttons are available for the selected page.
     * @return {Object} A boolean for each key of `buttonsText`.
     * @protected
     */
    getSiteMapToolStates: function () {
        var me = this,
            node = me.getSelectedPage(),
            editable = !me.getReadOnly(),
            previous = node && node.previousSibling,
            parent = node && node.parentNode;

        return {
            addChild: editable && (!node || node.getDepth() < me.getMaxDepth()),
            addSibling: editable,
            rename: editable && !!node,
            remove: editable && !!node,
            up: editable && !!previous,
            down: editable && !!node && !!node.nextSibling,
            indent: editable && !!previous &&
                previous.getDepth() + me.getSubtreeHeight(node) <= me.getMaxDepth(),
            outdent: editable && !!parent && !parent.isRoot(),
            expandAll: true,
            collapseAll: true,
            importJson: editable,
            exportJson: true,
            exportXml: true
        };
    },

    /**
     * The selection of the tree changed. Call from the toolkit class.
     * @param {NC.sitemap.PageNode} node The page, or `null`.
     * @protected
     */
    onPageSelected: function (node) {
        var me = this;

        node = node && !node.isRoot() ? node : null;

        me.loadPageProperties(node);
        me.refreshSiteMapTools();
        me.fireEvent('pageselect', me, node);
    },

    /**
     * Keyboard shortcuts of the tree. Call from the toolkit class with the `keydown` event.
     * F2 renames, Delete deletes, Alt+Up and Alt+Down move, Alt+Left outdents and Alt+Right indents.
     * @param {Ext.event.Event} e
     * @return {Boolean} `true` if the key was a shortcut and was handled.
     * @protected
     */
    onSiteMapKeyDown: function (e) {
        var me = this,
            key = e.getKey(),
            typing = Ext.fly(e.target).is('input, textarea, select');

        if (typing || me.getReadOnly()) {
            return false;
        }

        if (key === e.F2) {
            me.renamePage();
        }
        else if (key === e.DELETE) {
            me.deletePage();
        }
        else if (e.altKey && (key === e.UP || key === e.DOWN)) {
            me.movePage(key === e.UP ? 'up' : 'down');
        }
        else if (e.altKey && key === e.LEFT) {
            me.outdentPage();
        }
        else if (e.altKey && key === e.RIGHT) {
            me.indentPage();
        }
        else {
            return false;
        }

        e.stopEvent();

        return true;
    },

    /**
     * Tells whether pages that are dragged can be dropped on a page.
     * @param {NC.sitemap.PageNode[]} records The pages that are dragged.
     * @param {NC.sitemap.PageNode} overNode The page that is under the pointer.
     * @param {String} position `'before'`, `'after'` or `'append'`.
     * @return {Boolean} `false` if it would make the tree too deep (the user is told why).
     * @protected
     */
    canDropPages: function (records, overNode, position) {
        var me = this,
            parent = position === 'append' ? overNode : overNode.parentNode,
            allowed = !me.getReadOnly() && me.getAllowDragDrop() && !!parent,
            ok = allowed;

        Ext.Array.each(records, function (record) {
            if (ok && parent.getDepth() + me.getSubtreeHeight(record) > me.getMaxDepth()) {
                ok = false;
            }
        });

        if (allowed && !ok) {
            me.setSiteMapStatus(Ext.String.format(me.depthText, me.getMaxDepth()));
        }

        return ok;
    },

    /**
     * A field of the properties form changed: the selected page takes the value.
     * @param {String} name `'text'`, `'slug'`, `'inSitemap'`, `'priority'`, `'changefreq'`,
     * `'lastmod'` or `'notes'`.
     * @param {Object} value
     * @protected
     */
    applySiteMapProperty: function (name, value) {
        var me = this,
            node = me.getSelectedPage(),
            util = NC.sitemap.SiteMapUtil,
            change = {};

        // Only these are edited (the address, for example, is calculated).
        if (!node || me.getReadOnly() || !Ext.Array.contains(['text', 'slug', 'inSitemap', 'priority',
            'changefreq', 'lastmod', 'notes'], name)) {
            return;
        }

        if (name === 'slug') {
            value = util.cleanSlug(value);
            change.autoSlug = value === util.slugify(node.get('text'));
        }
        else if (name === 'priority') {
            if (!Ext.isNumeric(value)) {
                return;
            }

            value = +value;
        }
        else if (name === 'lastmod') {
            value = util.toDate(value);
        }
        else if (name === 'text' || name === 'notes') {
            value = String(Ext.valueFrom(value, ''));
        }

        // Nothing changes when the form was only filled with what the page already has.
        if (me.isSamePropertyValue(node.get(name), value)) {
            return;
        }

        change[name] = value;
        node.set(change);
    },

    // ---------------------------------------------------------------------------------------
    // Slugs, addresses and the events of the store

    /**
     * Makes a page, with a slug that is not used by its future siblings.
     * @param {NC.sitemap.PageNode} parent The page it will be a child of.
     * @return {NC.sitemap.PageNode}
     * @private
     */
    createPage: function (parent) {
        var util = NC.sitemap.SiteMapUtil,
            text = 'New page',
            taken = Ext.Array.map(parent.childNodes, function (child) {
                return child.get('slug');
            });

        return {
            text: text,
            slug: util.makeUnique(util.slugify(text), taken),
            leaf: false,
            // It has no children and nothing to load.
            loaded: true,
            expanded: false
        };
    },

    /**
     * Counts the pages below a page.
     * @param {NC.sitemap.PageNode} node
     * @return {Number}
     * @private
     */
    countDescendants: function (node) {
        var count = 0;

        node.cascade(function (child) {
            if (child !== node) {
                count++;
            }
        });

        return count;
    },

    /**
     * Gets how many levels a page and its descendants take: 1 for a page with no children.
     * @param {NC.sitemap.PageNode} node
     * @return {Number}
     * @private
     */
    getSubtreeHeight: function (node) {
        var me = this,
            height = 0;

        Ext.Array.each(node.childNodes, function (child) {
            height = Math.max(height, me.getSubtreeHeight(child));
        });

        return height + 1;
    },

    isSamePropertyValue: function (a, b) {
        if (Ext.isDate(a) || Ext.isDate(b)) {
            return Ext.isDate(a) && Ext.isDate(b) && a.getTime() === b.getTime();
        }

        return (a === b) || (!a && !b && a !== 0 && b !== 0);
    },

    /**
     * Sets the address of a page and of all the pages below it.
     * @param {NC.sitemap.PageNode} node
     * @private
     */
    updateUrls: function (node) {
        var me = this,
            util = NC.sitemap.SiteMapUtil,
            base = me.getBaseUrl(),
            wasBusy = me.siteMapBusy;

        // The changes of the address are not changes of the pages.
        me.siteMapBusy = true;

        node.cascade(function (page) {
            var slugs = [];

            if (page.isRoot()) {
                return;
            }

            page.bubble(function (ancestor) {
                if (!ancestor.isRoot()) {
                    slugs.unshift(ancestor.get('slug'));
                }
            });

            page.set('url', util.buildUrl(base, slugs), { dirty: false });
        });

        me.siteMapBusy = wasBusy;
    },

    /**
     * Gives the selected page another slug if a page at its level has the same one, and tells why.
     * Called when the slug field loses focus: while the user types, the slug can pass through the
     * slug of another page, so it is not checked on every key.
     * @protected
     */
    resolveSlugConflict: function () {
        var node = this.getSelectedPage();

        if (node && node.parentNode && !this.getReadOnly()) {
            this.ensureUniqueSlug(node);
            this.updateUrls(node);
        }
    },

    // A page was added or moved: its slug and address are looked at when the move is over.
    onSiteMapNodeAdded: function (parent, node) {
        this.queueSiteMapNode(node);
    },

    onSiteMapNodeMoved: function (node) {
        this.queueSiteMapNode(node);
    },

    onSiteMapNodeRemoved: function () {
        this.scheduleSiteMapChange();
    },

    queueSiteMapNode: function (node) {
        var me = this;

        if (me.siteMapBusy || !me.siteMapReady || !node || node.isRoot()) {
            return;
        }

        if (!Ext.Array.contains(me.pendingNodes, node)) {
            me.pendingNodes.push(node);
        }

        // A move fires several events: the pages are dealt with after them.
        if (!me.queueTimer) {
            me.queueTimer = Ext.defer(function () {
                me.queueTimer = null;
                me.processSiteMapQueue();
            }, 10);
        }
    },

    processSiteMapQueue: function () {
        var me = this,
            nodes = me.pendingNodes;

        me.pendingNodes = [];

        if (me.destroyed || me.destroying) {
            return;
        }

        Ext.Array.each(nodes, function (node) {
            if (node.parentNode) {
                me.ensureUniqueSlug(node);
                me.updateUrls(node);
            }
        });

        me.refreshSiteMapTools();
        me.scheduleSiteMapChange();
    },

    /**
     * Gives a page another slug if a page at its level has the same one.
     * @param {NC.sitemap.PageNode} node
     * @private
     */
    ensureUniqueSlug: function (node) {
        var me = this,
            util = NC.sitemap.SiteMapUtil,
            slug = node.get('slug'),
            taken = [],
            fresh;

        Ext.Array.each(node.parentNode.childNodes, function (sibling) {
            if (sibling !== node) {
                taken.push(sibling.get('slug'));
            }
        });

        if (!Ext.Array.contains(taken, slug)) {
            return;
        }

        fresh = util.makeUnique(slug || util.slugify(node.get('text')) || 'page', taken);

        me.siteMapBusy = true;
        node.set({ slug: fresh, autoSlug: fresh === util.slugify(node.get('text')) });
        me.siteMapBusy = false;

        me.setSiteMapStatus(Ext.String.format(me.renamedText, node.get('text'), fresh));
        me.loadPageProperties(me.getSelectedPage());
    },

    // A page changed. The slug follows the title, the addresses follow the slug.
    onSiteMapUpdate: function (store, record, operation, modified) {
        var me = this,
            util = NC.sitemap.SiteMapUtil,
            mine = ['text', 'slug', 'inSitemap', 'priority', 'changefreq', 'lastmod', 'notes'],
            changed = Ext.Array.intersect(mine, modified || []),
            taken = [],
            base, slug;

        if (me.siteMapBusy || !me.siteMapReady || !changed.length) {
            return;
        }

        if (Ext.Array.contains(changed, 'text') && record.get('autoSlug') && record.parentNode) {
            Ext.Array.each(record.parentNode.childNodes, function (sibling) {
                if (sibling !== record) {
                    taken.push(sibling.get('slug'));
                }
            });

            base = util.slugify(record.get('text'));
            slug = util.makeUnique(base, taken);

            me.siteMapBusy = true;
            record.set('slug', slug);
            me.siteMapBusy = false;
            changed.push('slug');

            // Another page at this level already has that slug: tell why it is different.
            if (slug !== base) {
                me.setSiteMapStatus(Ext.String.format(me.renamedText, record.get('text'), slug));
            }
        }

        if (Ext.Array.contains(changed, 'slug')) {
            me.updateUrls(record);
        }

        if (record === me.getSelectedPage()) {
            me.loadPageProperties(record);
        }

        me.scheduleSiteMapChange();
    },

    /**
     * Fires `change`, once for the changes that come together.
     * @private
     */
    scheduleSiteMapChange: function () {
        var me = this;

        Ext.undefer(me.changeTimer);

        me.changeTimer = Ext.defer(function () {
            me.changeTimer = null;

            if (!me.destroyed && !me.destroying) {
                me.fireEvent('change', me);
            }
        }, 100);
    },

    /**
     * Brings the buttons, the form and the drag and drop up to date with `readOnly` and
     * `allowDragDrop`.
     * @private
     */
    refreshSiteMapState: function () {
        var me = this;

        if (me.siteMapReady) {
            me.applySiteMapState();
            me.refreshSiteMapTools();
            me.loadPageProperties(me.getSelectedPage());
        }
    },

    /**
     * Gives the tree.
     * @return {Ext.Component}
     * @abstract
     * @protected
     */
    getSiteTree: Ext.emptyFn,

    /**
     * Gives the node that is selected in the tree.
     * @return {NC.sitemap.PageNode}
     * @abstract
     * @protected
     */
    getTreeSelectedNode: Ext.emptyFn,

    /**
     * Selects a node in the tree (`null` clears the selection).
     * @param {NC.sitemap.PageNode} node
     * @abstract
     * @protected
     */
    selectTreeNode: Ext.emptyFn,

    /**
     * Starts editing the title of a page in the tree.
     * @param {NC.sitemap.PageNode} node
     * @abstract
     * @protected
     */
    startTreeEdit: Ext.emptyFn,

    /**
     * Shows the page in the properties form (`null` empties and disables it).
     * @param {NC.sitemap.PageNode} node
     * @abstract
     * @protected
     */
    loadPageProperties: Ext.emptyFn,

    /**
     * Enables and disables the buttons (see {@link #getSiteMapToolStates}).
     * @abstract
     * @protected
     */
    refreshSiteMapTools: Ext.emptyFn,

    /**
     * Applies `readOnly` and `allowDragDrop` to the tree and the form.
     * @abstract
     * @protected
     */
    applySiteMapState: Ext.emptyFn,

    /**
     * Shows a message under the tree (empty to remove it).
     * @param {String} text
     * @abstract
     * @protected
     */
    setSiteMapStatus: Ext.emptyFn
});
