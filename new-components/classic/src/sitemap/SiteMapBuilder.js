/**
 * A builder of site maps for the Classic toolkit: a tree of pages (title, slug and address), a form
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
 * same in the Modern toolkit; this class only builds the Classic widgets: an `Ext.tree.Panel` with
 * the `cellediting` and `treeviewdragdrop` plugins, a form panel and toolbars. Give it a height.
 */
Ext.define('NC.sitemap.SiteMapBuilder', {
    extend: 'Ext.panel.Panel',
    xtype: 'nc-sitemapbuilder',

    mixins: [
        'NC.sitemap.SiteMapBuilderMixin'
    ],

    requires: [
        'NC.sitemap.PageNode',
        'NC.sitemap.SiteMapUtil',
        'Ext.button.Button',
        'Ext.form.Panel',
        'Ext.form.field.Checkbox',
        'Ext.form.field.ComboBox',
        'Ext.form.field.Date',
        'Ext.form.field.Display',
        'Ext.form.field.Number',
        'Ext.form.field.Text',
        'Ext.form.field.TextArea',
        'Ext.grid.plugin.CellEditing',
        'Ext.layout.container.HBox',
        'Ext.toolbar.TextItem',
        'Ext.toolbar.Toolbar',
        'Ext.tree.Column',
        'Ext.tree.Panel',
        'Ext.tree.plugin.TreeViewDragDrop',
        'Ext.window.MessageBox'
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

    // The actions, in the order of the toolbar ('-' is a separator).
    toolbarActions: ['addChild', 'addSibling', 'rename', 'remove', '-', 'up', 'down', 'indent',
        'outdent', '-', 'expandAll', 'collapseAll', '-', 'importJson', 'exportJson', 'exportXml'],

    initComponent: function () {
        var me = this,
            store = me.getSiteMapStore();

        me.items = [me.createTree(store), me.createForm()];

        me.dockedItems = Ext.Array.from(me.dockedItems).concat([me.createToolbar(), {
            xtype: 'toolbar',
            itemId: 'statusbar',
            dock: 'bottom',
            items: [{
                xtype: 'tbtext',
                itemId: 'status',
                cls: 'nc-sm-status',
                text: ''
            }]
        }]);

        me.callParent();

        me.tree = me.down('#tree');
        me.form = me.down('#properties');

        me.tree.on('selectionchange', me.onTreeSelectionChange, me);
        me.tree.getView().on('beforeitemkeydown', me.onTreeKeyDown, me);

        me.initSiteMap();
    },

    createTree: function (store) {
        var me = this;

        return {
            xtype: 'treepanel',
            itemId: 'tree',
            flex: 1,
            minWidth: 300,
            store: store,
            rootVisible: false,
            useArrows: true,
            columns: [{
                xtype: 'treecolumn',
                text: me.fieldTexts.page,
                dataIndex: 'text',
                flex: 1,
                minWidth: 160,
                sortable: false,
                editor: {
                    xtype: 'textfield',
                    allowBlank: false
                },
                renderer: function (value, metaData, record) {
                    return me.renderPageText(record);
                }
            }, {
                text: me.fieldTexts.address,
                dataIndex: 'url',
                flex: 1,
                minWidth: 160,
                sortable: false
            }],
            plugins: [{
                ptype: 'cellediting',
                pluginId: 'sitemapedit',
                clicksToEdit: 2
            }],
            viewConfig: {
                plugins: {
                    ptype: 'treeviewdragdrop',
                    pluginId: 'sitemapdrag',
                    containerScroll: true
                },
                listeners: {
                    beforedrop: function (node, data, overModel, position) {
                        return me.canDropPages(data.records, overModel, position);
                    }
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
            xtype: 'form',
            itemId: 'properties',
            title: texts.properties,
            width: 340,
            bodyPadding: 12,
            scrollable: true,
            defaults: {
                anchor: '100%',
                labelAlign: 'top',
                listeners: change
            },
            items: [{
                xtype: 'textfield',
                name: 'text',
                fieldLabel: texts.title
            }, {
                xtype: 'textfield',
                name: 'slug',
                fieldLabel: texts.slug,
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
                fieldLabel: texts.url,
                htmlEncode: true
            }, {
                xtype: 'checkbox',
                name: 'inSitemap',
                boxLabel: texts.inSitemap
            }, {
                xtype: 'numberfield',
                name: 'priority',
                fieldLabel: texts.priority,
                minValue: 0,
                maxValue: 1,
                step: 0.1,
                decimalPrecision: 1
            }, {
                xtype: 'combobox',
                name: 'changefreq',
                fieldLabel: texts.changefreq,
                store: NC.sitemap.SiteMapUtil.changeFrequencies,
                queryMode: 'local',
                editable: false,
                forceSelection: true
            }, {
                xtype: 'datefield',
                name: 'lastmod',
                fieldLabel: texts.lastmod,
                format: 'Y-m-d',
                submitFormat: 'Y-m-d'
            }, {
                xtype: 'textarea',
                name: 'notes',
                fieldLabel: texts.notes,
                height: 90
            }]
        };
    },

    createToolbar: function () {
        var me = this;

        return {
            xtype: 'toolbar',
            itemId: 'actions',
            dock: 'top',
            enableOverflow: true,
            items: Ext.Array.map(me.toolbarActions, function (action) {
                return action === '-' ? '-' : {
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

    onTreeSelectionChange: function (selModel, selected) {
        this.onPageSelected(selected && selected[0] || null);
    },

    // Listens to beforeitemkeydown: returning false stops the tree's own keyboard navigation, which
    // would otherwise move the selection (to the parent, for Alt+Left) before our shortcut runs.
    onTreeKeyDown: function (view, record, item, index, e) {
        return this.onSiteMapKeyDown(e) ? false : undefined;
    },

    // A field of the form changed.
    onFormChange: function (field, value) {
        this.applySiteMapProperty(field.getName(), value);
    },

    getSiteTree: function () {
        return this.tree;
    },

    getTreeSelectedNode: function () {
        return this.tree ? this.tree.getSelection()[0] || null : null;
    },

    selectTreeNode: function (node) {
        var me = this,
            selModel = me.tree.getSelectionModel();

        if (node) {
            selModel.select(node);
            me.tree.ensureVisible(node, { focus: false });
        }
        else {
            selModel.deselectAll();
        }
    },

    startTreeEdit: function (node) {
        var me = this;

        // After the tree has drawn the new row.
        Ext.defer(function () {
            if (!me.destroyed && node.parentNode) {
                me.tree.getPlugin('sitemapedit').startEdit(node, me.tree.getColumnManager().getHeaderAtIndex(0));
            }
        }, 50);
    },

    loadPageProperties: function (node) {
        var me = this,
            form = me.form && me.form.getForm(),
            readOnly = me.getReadOnly();

        if (!form) {
            return;
        }

        Ext.Array.each(['text', 'slug', 'url', 'inSitemap', 'priority', 'changefreq', 'lastmod',
            'notes'], function (name) {
            var field = form.findField(name),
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
            states = me.getSiteMapToolStates(),
            bar = me.getDockedComponent('actions');

        // getComponent instead of down(): a ComponentQuery here runs while the panel is still building
        Ext.Object.each(states, function (action, enabled) {
            var button = bar && bar.getComponent(action);

            if (button) {
                button.setDisabled(!enabled);
            }
        });
    },

    applySiteMapState: function () {
        var me = this,
            locked = me.getReadOnly(),
            dragPlugin = me.tree.getView().findPlugin('treeviewdragdrop'),
            noDrag = locked || !me.getAllowDragDrop();

        me.tree.getPlugin('sitemapedit')[locked ? 'disable' : 'enable']();

        if (dragPlugin) {
            Ext.Array.each([dragPlugin.dragZone, dragPlugin.dropZone], function (zone) {
                if (zone) {
                    zone[noDrag ? 'lock' : 'unlock']();
                }
            });
        }
    },

    setSiteMapStatus: function (text) {
        var bar = this.getDockedComponent('statusbar'),
            item = bar && bar.getComponent('status');

        if (item) {
            item.setText(Ext.String.htmlEncode(text));
        }
    },

    doDestroy: function () {
        this.destroySiteMap();
        this.callParent();
    }
});
