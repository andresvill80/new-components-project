/**
 * A builder of site maps for the Modern toolkit: a tree of pages (title, slug and address), a form
 * with the properties of the selected page, and a toolbar with the actions. The pages can be
 * moved by dragging or with the buttons and the keyboard, and the site map can be exported as JSON
 * or as the XML of the sitemaps.org protocol.
 *
 *     Ext.create('NC.sitemap.SiteMapBuilder', {
 *         renderTo: Ext.getBody(),
 *         height: 480,
 *         baseUrl: 'https://www.example.com',
 *         maxDepth: 4,
 *         listeners: {
 *             change: function (builder) { console.log(builder.exportXml()); }
 *         }
 *     });
 *
 * All our configs, methods and events live in {@link NC.sitemap.SiteMapBuilderMixin} and are the
 * same in the Classic toolkit; this class only builds the Modern widgets: an `Ext.grid.Tree` with
 * the `cellediting` and `treedragdrop` plugins, a form panel and toolbars. Give it a height.
 */
Ext.define('NC.sitemap.SiteMapBuilder', {
    extend: 'Ext.Panel',
    xtype: 'nc-sitemapbuilder',

    mixins: [
        'NC.sitemap.SiteMapBuilderMixin'
    ],

    requires: [
        'NC.sitemap.PageNode',
        'NC.sitemap.SiteMapUtil',
        'Ext.Button',
        'Ext.MessageBox',
        'Ext.Spacer',
        'Ext.Toolbar',
        'Ext.field.Checkbox',
        'Ext.field.Date',
        'Ext.field.Display',
        'Ext.field.Number',
        'Ext.field.Select',
        'Ext.field.Text',
        'Ext.field.TextArea',
        'Ext.form.Panel',
        'Ext.grid.Tree',
        'Ext.grid.column.Tree',
        'Ext.grid.plugin.CellEditing',
        'Ext.grid.plugin.TreeDragDrop'
    ],

    /**
     * @property {Object} fieldTexts
     * Labels of the fields of the properties form and of the headers of the tree. Override for other
     * languages.
     */
    fieldTexts: {
        page: 'Page',
        address: 'Address',
        properties: 'Properties',
        title: 'Title',
        slug: 'Slug',
        url: 'Address',
        inSitemap: 'In the sitemap',
        priority: 'Priority',
        changefreq: 'Change frequency',
        lastmod: 'Last modified',
        notes: 'Notes'
    },

    cls: 'nc-sitemapbuilder',

    layout: {
        type: 'hbox',
        align: 'stretch'
    },

    // The actions, in the order of the toolbar ('-' is a gap).
    toolbarActions: ['addChild', 'addSibling', 'rename', 'remove', '-', 'up', 'down', 'indent',
        'outdent', '-', 'expandAll', 'collapseAll', '-', 'importJson', 'exportJson', 'exportXml'],

    initialize: function () {
        var me = this,
            store = me.getSiteMapStore();

        me.callParent();

        me.add([me.createTree(store), me.createForm()]);
        me.add([me.createToolbar(), {
            xtype: 'toolbar',
            docked: 'bottom',
            items: [{
                xtype: 'component',
                itemId: 'status',
                cls: 'nc-sm-status',
                html: ''
            }]
        }]);

        me.tree = me.down('#tree');
        me.form = me.down('#properties');

        me.tree.on('selectionchange', me.onTreeSelectionChange, me);
        me.listenToTreeKeys();

        me.initSiteMap();
    },

    // The tree's own key navigation sees the key first: Alt+Down, for example, would select the
    // next row and the shortcut would then move that row instead of the selected one. A listener
    // on the tree element in the capture phase runs before every listener of the rows and of the
    // navigation, and stops the key if it was a shortcut.
    listenToTreeKeys: function () {
        var me = this,
            dom = me.tree.element.dom;

        // native: Ext element listeners cannot listen in the capture phase, which is the only way
        // to run before the navigation model of the tree.
        me.treeKeyListener = function (domEvent) {
            me.onSiteMapKeyDown(new Ext.event.Event(domEvent));
        };

        dom.addEventListener('keydown', me.treeKeyListener, true);
        me.treeKeyDom = dom;
    },

    createTree: function (store) {
        var me = this;

        return {
            xtype: 'tree',
            itemId: 'tree',
            flex: 1,
            minWidth: 300,
            store: store,
            rootVisible: false,
            columns: [{
                xtype: 'treecolumn',
                text: me.fieldTexts.page,
                dataIndex: 'text',
                flex: 1,
                minWidth: 160,
                sortable: false,
                editable: true,
                editor: {
                    xtype: 'textfield',
                    required: true
                },
                renderer: function (value, record) {
                    return me.renderPageText(record);
                }
            }, {
                text: me.fieldTexts.address,
                dataIndex: 'url',
                flex: 1,
                minWidth: 160,
                sortable: false
            }],
            plugins: {
                cellediting: true,
                treedragdrop: true
            },
            listeners: {
                beforedrop: function (node, data, overModel, position) {
                    return me.canDropPages(data.records, overModel, position);
                }
            }
        };
    },

    createForm: function () {
        var me = this,
            texts = me.fieldTexts,
            change = {
                change: me.onFormChange,
                scope: me
            };

        return {
            xtype: 'formpanel',
            itemId: 'properties',
            title: texts.properties,
            width: 340,
            scrollable: true,
            defaults: {
                labelAlign: 'top',
                listeners: change
            },
            items: [{
                xtype: 'textfield',
                name: 'text',
                label: texts.title
            }, {
                xtype: 'textfield',
                name: 'slug',
                label: texts.slug,
                // own listeners replace the ones of `defaults`, so `change` is repeated here
                listeners: {
                    change: me.onFormChange,
                    // a slug used by another page at this level is changed when the user leaves the field
                    blur: me.resolveSlugConflict,
                    scope: me
                }
            }, {
                xtype: 'displayfield',
                name: 'url',
                label: texts.url
            }, {
                xtype: 'checkboxfield',
                name: 'inSitemap',
                boxLabel: texts.inSitemap
            }, {
                xtype: 'numberfield',
                name: 'priority',
                label: texts.priority,
                minValue: 0,
                maxValue: 1,
                stepValue: 0.1
            }, {
                xtype: 'selectfield',
                name: 'changefreq',
                label: texts.changefreq,
                options: Ext.Array.map(NC.sitemap.SiteMapUtil.changeFrequencies, function (value) {
                    return { text: value, value: value };
                })
            }, {
                xtype: 'datefield',
                name: 'lastmod',
                label: texts.lastmod,
                dateFormat: 'Y-m-d'
            }, {
                xtype: 'textareafield',
                name: 'notes',
                label: texts.notes,
                height: 110
            }]
        };
    },

    createToolbar: function () {
        var me = this;

        return {
            xtype: 'toolbar',
            docked: 'top',
            scrollable: 'x',
            items: Ext.Array.map(me.toolbarActions, function (action) {
                return action === '-' ? { xtype: 'spacer', width: 12 } : {
                    xtype: 'button',
                    itemId: action,
                    text: me.buttonsText[action],
                    handler: function () {
                        me.runSiteMapAction(action);
                    }
                };
            })
        };
    },

    // The text of a page in the tree: encoded, with a note when it is not in the sitemap.
    renderPageText: function (record) {
        var html = Ext.String.htmlEncode(record.get('text'));

        return record.get('inSitemap')
            ? html
            : html + ' <span class="nc-sm-hidden">' + Ext.String.htmlEncode(this.hiddenText) + '</span>';
    },

    onTreeSelectionChange: function (tree, records) {
        this.onPageSelected(records && records[0] || null);
    },

    // A field of the form changed.
    onFormChange: function (field, value) {
        this.applySiteMapProperty(field.getName(), value);
    },

    getSiteTree: function () {
        return this.tree;
    },

    getTreeSelectedNode: function () {
        var selection = this.tree && this.tree.getSelection();

        // A single selection is a record, several are an array.
        return Ext.isArray(selection) ? selection[0] || null : selection || null;
    },

    selectTreeNode: function (node) {
        var tree = this.tree;

        if (node) {
            tree.ensureVisible(node, { select: true });
        }
        else {
            tree.setSelection(null);
        }
    },

    startTreeEdit: function (node) {
        var me = this;

        // After the tree has drawn the new row.
        Ext.defer(function () {
            if (!me.destroyed && node.parentNode) {
                me.tree.findPlugin('cellediting').startEdit(node, me.tree.getColumns()[0]);
            }
        }, 50);
    },

    loadPageProperties: function (node) {
        var me = this,
            form = me.form,
            readOnly = me.getReadOnly();

        if (!form) {
            return;
        }

        Ext.Array.each(['text', 'slug', 'url', 'inSitemap', 'priority', 'changefreq', 'lastmod',
            'notes'], function (name) {
            var field = form.down('[name=' + name + ']'),
                value = node ? node.get(name) : (name === 'inSitemap' ? false : null);

            // A field that already has the value is left alone (its caret does not jump).
            if (!me.isSamePropertyValue(field.getValue(), value)) {
                field.setValue(value);
            }

            field.setDisabled(!node);

            if (field.setReadOnly) {
                field.setReadOnly(readOnly);
            }
        });
    },

    refreshSiteMapTools: function () {
        var me = this,
            states = me.getSiteMapToolStates();

        Ext.Object.each(states, function (action, enabled) {
            var button = me.down('toolbar #' + action);

            if (button) {
                button.setDisabled(!enabled);
            }
        });
    },

    applySiteMapState: function () {
        var me = this,
            column = me.tree.getColumns()[0];

        // Dragging is stopped by canDropPages (beforedrop). The cell editing plugin has no
        // disable(), but it does not edit the cells of a column that is not editable.
        if (column) {
            column.setEditable(!me.getReadOnly());
        }
    },

    setSiteMapStatus: function (text) {
        var item = this.down('#status');

        if (item) {
            item.setHtml(Ext.String.htmlEncode(text));
        }
    },

    doDestroy: function () {
        var me = this;

        if (me.treeKeyDom) {
            // native: matches the addEventListener of listenToTreeKeys
            me.treeKeyDom.removeEventListener('keydown', me.treeKeyListener, true);
            me.treeKeyDom = me.treeKeyListener = null;
        }

        this.destroySiteMap();
        this.callParent();
    }
});
