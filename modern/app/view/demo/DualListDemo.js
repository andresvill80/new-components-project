/**
 * Demo page of NC.duallist.DualList (Modern). The Classic app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.DualListDemo', {
    extend: 'Ext.Panel',
    xtype: 'demo-duallist',

    requires: [
        'Ext.Button',
        'Ext.form.Panel',
        'Ext.Toolbar',
        'Ext.util.CSS',
        'NC.duallist.DualList',

        'MyApp.util.DualListData',
        'MyApp.view.demo.DualListDemoController'
    ],

    controller: 'duallistdemo',

    title: 'Dual List Selector',
    scrollable: true,
    bodyPadding: 16,

    initialize: function () {
        var me = this;

        me.callParent();

        me.add([
            me.section('Permissions: search, at most 5, a value set at the start', me.permissions()),
            me.section('Column chooser: the order of the selected items is the value', me.columns()),
            me.section('Drag and drop between the lists and inside the selected one', me.dragDrop()),
            me.section('Locked items and a cancel: "Read records" is locked, "Administer users" ' +
                'is refused by a listener', me.cancelDemo()),
            me.section('Inside a form', me.formDemo()),
            me.section('Disabled and read only', me.locked()),
            me.section('The store, the limit, 5000 items and a store that loads late', me.lifecycle()),
            me.section('Right to left (the arrows swap sides)', me.themed('duallist-demo-rtl')),
            me.section('Dark background (CSS custom properties)', me.themed('duallist-demo-dark'))
        ]);

        // Colors on a dark page are set with CSS custom properties (see the docs).
        Ext.util.CSS.createStyleSheet(
            '.duallist-demo-dark { background: #202124; color: #e8eaed; --nc-dl-color: #e8eaed; ' +
            '--nc-dl-background: #292a2d; --nc-dl-muted: #9aa0a6; --nc-dl-border: #5f6368; ' +
            '--nc-dl-disabled: #80868b; --nc-dl-missing: #fdd663; --nc-dl-lock: #bdc1c6; ' +
            '--nc-dl-hover: #3c4043; --nc-dl-selected: #394457; --nc-dl-focus: #8ab4f8; ' +
            '--nc-dl-drop: #8ab4f8; --nc-dl-status: #f28b82; } ' +
            '.duallist-demo-dark .x-label-text-el, .duallist-demo-dark .x-label-el ' +
            '{ color: #e8eaed; }',
            'duallist-demo-dark-style');
    },

    // Fields that show what happens to the store, the limit and a long or late list.
    lifecycle: function () {
        var me = this;

        return [
            me.hint('<code>setStore()</code> with a store made from a configuration destroys the one ' +
                'it replaces; the temporary fields are never shown and the log says whether their own ' +
                'store was destroyed and whether a shared one was left alone. The fields have an ' +
                '<code>accessibleLabel</code>: a screen reader names the lists "Team members: ' +
                'Available". The third field starts with 5 items and a limit of 3: the line under ' +
                'the lists says so. The store of the fourth has the id 1 twice: it shows once.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'setStore(roles)',
                    handler: 'onSwapRoles'
                }, {
                    text: 'setStore(columns)',
                    handler: 'onSwapColumns'
                }, {
                    text: 'Create and destroy temporary fields',
                    handler: 'onTemporaryFields'
                }, {
                    text: 'setMaxSelections(2)',
                    handler: 'onLowerMax'
                }, {
                    text: 'Select the first 2500 of 5000',
                    handler: 'onSelectBig'
                }, {
                    text: 'Load the slow store (2 s)',
                    handler: 'onLoadSlow'
                }]
            },
            me.dual({
                reference: 'swap',
                label: 'Team members',
                accessibleLabel: 'Team members',
                store: me.store(MyApp.util.DualListData.getRoles()),
                value: [1]
            }),
            me.dual({
                reference: 'big',
                label: '5000 items',
                store: me.store(MyApp.util.DualListData.getMany(5000)),
                searchable: true,
                allowReorder: true,
                allowDragDrop: true
            }),
            me.dual({
                reference: 'limit',
                label: 'Over the limit',
                store: me.store(MyApp.util.DualListData.getRoles()),
                maxSelections: 3,
                value: [1, 2, 3, 4, 5]
            }),
            me.dual({
                label: 'The same id twice in the store',
                store: me.store([
                    { id: 1, text: 'One' },
                    { id: 1, text: 'One again' },
                    { id: 2, text: 'Two' }
                ]),
                value: [2]
            }),
            me.hint('This field has the value "read, write" and a store that is empty until it loads ' +
                '(so the values show as "Not in the list"). Click "Load the slow store": for 2 ' +
                'seconds the values are muted and the available list says "Loading...", then the real ' +
                'names appear. A second click loads it again.'),
            me.dual({
                reference: 'slow',
                label: 'A store that loads late',
                store: MyApp.util.DualListData.getSlowStoreConfig(MyApp.util.DualListData.getPermissions()),
                value: ['read', 'write']
            })
        ];
    },

    // The same field on a right to left page, or on a dark background.
    themed: function (userCls) {
        var me = this,
            rtl = userCls === 'duallist-demo-rtl';

        return [{
            xtype: 'container',
            userCls: userCls,
            padding: 12,
            listeners: {
                painted: {
                    single: true,
                    fn: function (container) {
                        if (rtl) {
                            container.element.set({ dir: 'rtl' });
                        }
                    }
                }
            },
            items: [
                me.dual({
                    label: 'Permissions',
                    store: me.store(MyApp.util.DualListData.getPermissions()),
                    searchable: true,
                    allowReorder: true,
                    allowDragDrop: true,
                    lockedValues: ['read'],
                    value: ['read', 'write', 'nothing-here']
                }),
                me.dual({
                    label: 'Disabled',
                    store: me.store(MyApp.util.DualListData.getRoles()),
                    disabled: true,
                    value: [1, 2]
                })
            ]
        }];
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'duallist-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'duallist-demo-hint',
            html: text
        };
    },

    /** A store of options (a new one for each field). */
    store: function (records) {
        return {
            fields: ['id', 'text'],
            data: records
        };
    },

    /** A dual list whose events go to the event log. */
    dual: function (config) {
        return Ext.apply({
            xtype: 'nc-duallist',
            labelAlign: 'top',
            width: 680,
            listeners: {
                change: 'onDualChange',
                beforeselectionchange: 'onBeforeSelectionChange'
            }
        }, config);
    },

    permissions: function () {
        var me = this;

        return [
            me.hint('Click an item (Ctrl or Shift for several, or Space), then use the buttons, ' +
                'press Enter, or double-click. "Add all" adds what the search shows. After five ' +
                'items the list explains why nothing more is added.'),
            me.dual({
                label: 'Permissions',
                store: me.store(MyApp.util.DualListData.getPermissions()),
                searchable: true,
                maxSelections: 5,
                value: ['read', 'write']
            })
        ];
    },

    columns: function () {
        var me = this;

        return [
            me.hint('Reorder with the arrow buttons, Ctrl+Up and Ctrl+Down, or the buttons that ' +
                'move to the top and the bottom.'),
            me.dual({
                label: 'Columns of the grid',
                store: me.store(MyApp.util.DualListData.getColumns()),
                allowReorder: true,
                value: ['name', 'email', 'status'],
                listeners: {
                    change: 'onColumnsChange',
                    beforeselectionchange: 'onBeforeSelectionChange'
                }
            }),
            {
                xtype: 'component',
                reference: 'order',
                padding: '8 0 0 0',
                html: 'Columns in this order: <code>name, email, status</code>'
            }
        ];
    },

    dragDrop: function () {
        var me = this;

        return [
            me.hint('Drag items from one list to the other. In the selected list a line shows ' +
                'where they will go. The ids of this list are numbers: the value keeps them as numbers.'),
            me.dual({
                label: 'Team roles',
                store: me.store(MyApp.util.DualListData.getRoles()),
                allowDragDrop: true,
                allowReorder: true,
                availableTitle: 'Roles',
                selectedTitle: 'This team',
                value: [2, 4]
            })
        ];
    },

    cancelDemo: function () {
        var me = this;

        return [
            me.hint('"Read records" has a padlock (<code>lockedValues</code>): the buttons, ' +
                'Enter, Delete and dragging leave it selected and the list says why. A ' +
                '<code>beforeselectionchange</code> listener refuses to add "Administer users".'),
            me.dual({
                label: 'Permissions',
                store: me.store(MyApp.util.DualListData.getPermissions()),
                value: ['read', 'comment'],
                lockedValues: ['read'],
                listeners: {
                    change: 'onDualChange',
                    beforeselectionchange: 'onProtectedBeforeChange'
                }
            })
        ];
    },

    formDemo: function () {
        var me = this;

        return [
            me.hint('The field is required: submit it empty to see the error. The value is sent ' +
                'in the order of the selected list.'),
            {
                xtype: 'formpanel',
                reference: 'form',
                items: [
                    me.dual({
                        name: 'roles',
                        label: 'Roles',
                        store: me.store(MyApp.util.DualListData.getRoles()),
                        allowReorder: true,
                        required: true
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

    locked: function () {
        var me = this;

        return [
            me.dual({
                label: 'Disabled',
                store: me.store(MyApp.util.DualListData.getRoles()),
                disabled: true,
                value: [1, 2]
            }),
            me.dual({
                label: 'Read only',
                store: me.store(MyApp.util.DualListData.getRoles()),
                readOnly: true,
                value: [3, 5]
            })
        ];
    }
});
