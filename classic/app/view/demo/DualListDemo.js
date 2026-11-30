/**
 * Demo page of NC.duallist.DualList (Classic). The Modern app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.DualListDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-duallist',

    requires: [
        'Ext.button.Button',
        'Ext.form.Panel',
        'NC.duallist.DualList',

        'MyApp.util.DualListData',
        'MyApp.view.demo.DualListDemoController'
    ],

    controller: 'duallistdemo',

    title: 'Dual List Selector',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('Permissions: search, at most 5, a value set at the start', me.permissions()),
            me.section('Column chooser: the order of the selected items is the value', me.columns()),
            me.section('Drag and drop between the lists and inside the selected one', me.dragDrop()),
            me.section('Locked items and a cancel: "Read records" is locked, "Administer users" ' +
                'is refused by a listener', me.cancelDemo()),
            me.section('Inside a form', me.formDemo()),
            me.section('Disabled and read only', me.locked())
        ];

        me.callParent();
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
                fieldLabel: 'Permissions',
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
                fieldLabel: 'Columns of the grid',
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
                fieldLabel: 'Team roles',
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
                fieldLabel: 'Permissions',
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
                xtype: 'form',
                reference: 'form',
                items: [
                    me.dual({
                        name: 'roles',
                        fieldLabel: 'Roles',
                        store: me.store(MyApp.util.DualListData.getRoles()),
                        allowReorder: true,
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

    locked: function () {
        var me = this;

        return [
            me.dual({
                fieldLabel: 'Disabled',
                store: me.store(MyApp.util.DualListData.getRoles()),
                disabled: true,
                value: [1, 2]
            }),
            me.dual({
                fieldLabel: 'Read only',
                store: me.store(MyApp.util.DualListData.getRoles()),
                readOnly: true,
                value: [3, 5]
            })
        ];
    }
});
