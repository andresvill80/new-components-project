/**
 * Demo page of NC.treepicker.TreePicker (Classic). The Modern app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.TreePickerDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-treepicker',

    requires: [
        'Ext.button.Button',
        'Ext.form.Panel',
        'Ext.form.field.Text',
        'Ext.toolbar.Toolbar',
        'NC.treepicker.TreePicker',

        'MyApp.proxy.Slow',
        'MyApp.proxy.SlowTree',
        'MyApp.util.TreeData',
        'MyApp.view.demo.TreePickerDemoController'
    ],

    controller: 'treepickerdemo',

    title: 'Tree Picker Field',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('Single select: leaves only, or any node with its path', me.single()),
            me.section('Multiple select with search', me.multi()),
            me.section('A lazy tree: each level is loaded when its node opens', me.lazy()),
            me.section('A value set before the store has loaded (1.5 s)', me.beforeLoad()),
            me.section('Inside a form', me.formDemo()),
            me.section('Methods', me.methods())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'treepicker-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'treepicker-demo-hint',
            html: text
        };
    },

    /** A tree picker whose events go to the event log. */
    tree: function (config) {
        return Ext.apply({
            xtype: 'nc-treepicker',
            labelWidth: 170,
            width: 560,
            listeners: {
                change: 'onTreeChange',
                select: 'onTreeSelect'
            }
        }, config);
    },

    categories: function () {
        return {
            type: 'tree',
            root: { expanded: true, children: MyApp.util.TreeData.getCategories() }
        };
    },

    regions: function () {
        return {
            type: 'tree',
            root: { expanded: true, children: MyApp.util.TreeData.getRegions() }
        };
    },

    single: function () {
        var me = this;

        return [
            me.hint('Only the leaves can be picked: picking a folder opens or closes it. The ' +
                'picker opens on the current selection.'),
            me.tree({
                fieldLabel: 'Category',
                emptyText: 'Select a category',
                store: me.categories()
            }),
            me.tree({
                fieldLabel: 'Any region, with path',
                emptyText: 'Select a place',
                store: me.regions(),
                selectable: 'all',
                showPath: true,
                searchable: true,
                value: 'es'
            })
        ];
    },

    multi: function () {
        var me = this;

        return [
            me.hint('Check the cities. Type in the search box to filter the tree: the matches ' +
                'are marked and their ancestors stay. Only three names are shown, then "+N more".'),
            me.tree({
                fieldLabel: 'Cities',
                emptyText: 'Select cities',
                store: me.regions(),
                multiSelect: true,
                searchable: true,
                maxTagsShown: 3,
                value: ['es-madrid', 'fr-paris']
            }),
            me.tree({
                fieldLabel: 'Any node, cascade',
                emptyText: 'Select places',
                store: me.regions(),
                multiSelect: true,
                selectable: 'all',
                cascadeCheck: true,
                showPath: true,
                maxTagsShown: 2
            })
        ];
    },

    lazy: function () {
        var me = this;

        return [
            me.hint('The world is loaded one level at a time, with a pause (see the Network ' +
                'tab). The value <code>fr</code> shows as it is until Europe has been opened, ' +
                'then it is shown as "France".'),
            me.tree({
                fieldLabel: 'Country',
                emptyText: 'Select a country',
                store: {
                    type: 'tree',
                    proxy: { type: 'slowtree' },
                    root: { id: 'root', text: 'World', expanded: true }
                },
                value: 'fr'
            })
        ];
    },

    beforeLoad: function () {
        var me = this,
            slowStore = function () {
                return {
                    type: 'tree',
                    proxy: { type: 'slow', url: 'resources/data/regions.json' },
                    root: { id: 'root', text: 'Regions', expanded: true }
                };
            };

        return [
            me.hint('The values are set when the fields are created, before the tree has any ' +
                'node: the fields show the value, then the text of the nodes when they arrive.'),
            me.tree({
                fieldLabel: 'City',
                store: slowStore(),
                value: 'es-madrid',
                showPath: true
            }),
            me.tree({
                fieldLabel: 'Cities',
                store: slowStore(),
                multiSelect: true,
                value: ['es-madrid', 'jp-tokyo']
            })
        ];
    },

    formDemo: function () {
        var me = this;

        return [
            me.hint('The single field is sent as <code>category</code>, the multiple one as ' +
                '<code>cities</code> once for each city.'),
            {
                xtype: 'form',
                reference: 'form',
                items: [
                    me.tree({
                        name: 'category',
                        fieldLabel: 'Category',
                        emptyText: 'Select a category',
                        store: me.categories(),
                        allowBlank: false
                    }),
                    me.tree({
                        name: 'cities',
                        fieldLabel: 'Cities',
                        emptyText: 'Select cities',
                        store: me.regions(),
                        multiSelect: true,
                        searchable: true,
                        allowBlank: false
                    })
                ],
                buttons: [{
                    text: 'Reset',
                    handler: 'onReset'
                }, {
                    text: 'Submit',
                    handler: 'onSubmit'
                }]
            },
            {
                xtype: 'component',
                reference: 'submitted',
                padding: '8 0 0 0'
            }
        ];
    },

    methods: function () {
        var me = this;

        return [
            {
                xtype: 'toolbar',
                items: [{
                    text: "setValue('es-madrid')",
                    handler: 'onSetOne'
                }, {
                    text: 'setValue([4 cities])',
                    handler: 'onSetMany'
                }, {
                    text: 'setValue(null)',
                    handler: 'onClearValue'
                }, {
                    text: 'getSelection()',
                    handler: 'onShowSelection'
                }]
            },
            me.tree({
                reference: 'methods',
                fieldLabel: 'Controlled',
                emptyText: 'Select cities',
                store: me.regions(),
                multiSelect: true,
                searchable: true
            })
        ];
    }
});
