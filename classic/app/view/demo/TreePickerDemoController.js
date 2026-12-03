/**
 * Handlers of the tree picker demo: print the events to the event log, submit and reset the form,
 * and call the methods of the field from buttons.
 */
Ext.define('MyApp.view.demo.TreePickerDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.treepickerdemo',

    requires: [
        'Ext.data.TreeStore',
        'NC.treepicker.TreePicker',
        'MyApp.util.TreeData',
        'MyApp.view.demo.EventLog'
    ],

    // The dark colors are on the page body: leaving the demo takes them off.
    destroy: function () {
        Ext.getBody().removeCls('treepicker-demo-dark-page');
        this.callParent();
    },

    onTreeChange: function (field, value, oldValue) {
        MyApp.view.demo.EventLog.log('change', [field, value, oldValue]);
    },

    // The selection is a node, or an array of nodes: the log shows their ids.
    onTreeSelect: function (field, selection) {
        MyApp.view.demo.EventLog.log('select', [field, Ext.Array.map(Ext.Array.from(selection),
            function (node) {
                return node.getId();
            }).join(', ')]);
    },

    onSubmit: function () {
        var form = this.lookup('form').getForm(),
            values;

        if (form.isValid()) {
            values = form.getValues();

            MyApp.view.demo.EventLog.log('submit', [values]);
            this.lookup('submitted').update('Submitted: <code>' +
                Ext.String.htmlEncode(Ext.encode(values)) + '</code>');
        }
        else {
            MyApp.view.demo.EventLog.log('submit', ['invalid']);
            this.lookup('submitted').update('The form is not valid.');
        }
    },

    onReset: function () {
        this.lookup('form').getForm().reset();
        this.lookup('submitted').update('');
    },

    onSetOne: function () {
        this.lookup('methods').setValue('es-madrid');
    },

    onSetMany: function () {
        this.lookup('methods').setValue(['fr-paris', 'jp-tokyo', 'mx-cdmx', 'us-austin']);
    },

    onClearValue: function () {
        this.lookup('methods').setValue(null);
    },

    onSwapCategories: function () {
        this.swapStore(MyApp.util.TreeData.getCategories(), 'categories');
    },

    onSwapRegions: function () {
        this.swapStore(MyApp.util.TreeData.getRegions(), 'regions');
    },

    // A store made from a configuration: the field owns it, and destroys the one it replaces.
    swapStore: function (children, name) {
        var field = this.lookup('swap'),
            old = field.getStore();

        field.setStore({ type: 'tree', root: { expanded: true, children: children } });
        MyApp.view.demo.EventLog.log('setStore', [name, 'the old store is destroyed: ' + !!old.destroyed]);
    },

    // Two fields that never open: one searches a shared store, one made its own.
    onTemporaryFields: function () {
        var data = MyApp.util.TreeData.getRegions(),
            shared = Ext.create('Ext.data.TreeStore', { root: { expanded: true, children: data } }),
            sharing = Ext.create('NC.treepicker.TreePicker', { store: shared, searchable: true }),
            owning = Ext.create('NC.treepicker.TreePicker', {
                store: { type: 'tree', root: { expanded: true, children: data } }
            }),
            own = owning.getStore();

        // The search of a field whose picker is open (protected method, called by the search box).
        sharing.onTreeSearchChange('a');
        MyApp.view.demo.EventLog.log('temporary', ['filters while searching: ' + shared.getFilters().getCount()]);

        sharing.destroy();
        owning.destroy();

        MyApp.view.demo.EventLog.log('temporary', [
            'shared store: filters ' + shared.getFilters().getCount() + ' (expected 0), destroyed ' +
                !!shared.destroyed + ' (expected false)',
            'own store destroyed: ' + !!own.destroyed + ' (expected true)'
        ]);
        shared.destroy();
    },

    onToggleDark: function (button, pressed) {
        Ext.getBody().toggleCls('treepicker-demo-dark-page', pressed);
    },

    onShowSelection: function () {
        var selection = this.lookup('methods').getSelection();

        MyApp.view.demo.EventLog.log('getSelection', [Ext.Array.map(Ext.Array.from(selection),
            function (node) {
                return node.get('text');
            }).join(', ') || '(none)']);
    }
});
