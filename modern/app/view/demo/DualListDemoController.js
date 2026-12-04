/**
 * Handlers of the dual list demo: print the events to the event log, show the order of the chosen
 * columns, cancel the removal of one permission, and submit and reset the form.
 */
Ext.define('MyApp.view.demo.DualListDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.duallistdemo',

    requires: [
        'Ext.data.Store',
        'NC.duallist.DualList',
        'MyApp.util.DualListData',
        'MyApp.view.demo.EventLog'
    ],

    onDualChange: function (field, value, oldValue) {
        MyApp.view.demo.EventLog.log('change', [field, value, oldValue]);
    },

    onBeforeSelectionChange: function (field, toAdd, toRemove) {
        MyApp.view.demo.EventLog.log('beforeselectionchange', [field,
            'add: ' + Ext.Array.pluck(Ext.Array.pluck(toAdd, 'data'), 'id').join(', '),
            'remove: ' + Ext.Array.pluck(Ext.Array.pluck(toRemove, 'data'), 'id').join(', ')]);
    },

    // "Administer users" cannot be added.
    onProtectedBeforeChange: function (field, toAdd, toRemove) {
        var blocked = Ext.Array.some(toAdd, function (record) {
            return record.getId() === 'admin';
        });

        if (blocked) {
            MyApp.view.demo.EventLog.log('beforeselectionchange', [field, 'cancelled: admin is refused']);
        }

        return !blocked;
    },

    // The value is in the order of the selected list.
    onColumnsChange: function (field, value, oldValue) {
        this.onDualChange(field, value, oldValue);
        this.lookup('order').setHtml('Columns in this order: <code>' +
            Ext.String.htmlEncode(Ext.Array.from(value).join(', ')) + '</code>');
    },

    // A store made from a configuration: the field owns it and destroys the one it replaces.
    swapStore: function (records, name) {
        var field = this.lookup('swap'),
            old = field.getStore();

        field.setStore({
            fields: ['id', 'text'],
            data: records
        });
        MyApp.view.demo.EventLog.log('setStore', [name, 'the old store is destroyed: ' + !!old.destroyed]);
    },

    onSwapRoles: function () {
        this.swapStore(MyApp.util.DualListData.getRoles(), 'roles');
    },

    onSwapColumns: function () {
        this.swapStore(MyApp.util.DualListData.getColumns(), 'columns');
    },

    // Two fields that are never shown: one has a store of its own, one shares a store.
    onTemporaryFields: function () {
        var data = MyApp.util.DualListData.getRoles(),
            shared = Ext.create('Ext.data.Store', { fields: ['id', 'text'], data: data }),
            sharing = Ext.create('NC.duallist.DualList', { store: shared }),
            owning = Ext.create('NC.duallist.DualList', { store: { fields: ['id', 'text'], data: data } }),
            own = owning.getStore();

        sharing.destroy();
        owning.destroy();

        MyApp.view.demo.EventLog.log('temporary', [
            'own store destroyed: ' + !!own.destroyed + ' (expected true)',
            'shared store destroyed: ' + !!shared.destroyed + ' (expected false)'
        ]);
        shared.destroy();
    },

    // The value has more items than the limit: the field keeps them and says so.
    onLowerMax: function () {
        this.lookup('limit').setMaxSelections(2);
    },

    // 2500 items in one move: how long the lists take to draw.
    onSelectBig: function () {
        var big = this.lookup('big'),
            values = Ext.Array.pluck(MyApp.util.DualListData.getMany(2500), 'id'),
            t0, ms;

        // native: Ext JS has no high resolution timer
        t0 = window.performance.now();
        big.setValue(values);
        ms = Math.round(window.performance.now() - t0);
        MyApp.view.demo.EventLog.log('setValue', ['2500 of 5000 selected', ms + ' ms']);
    },

    // The store answers after two seconds: until then the selected values are not "missing".
    onLoadSlow: function () {
        var store = this.lookup('slow').getStore();

        MyApp.util.DualListData.slowDown(store, 2000);

        if (!store.hasPendingLoad()) {
            store.on('load', function () {
                MyApp.view.demo.EventLog.log('load', ['the slow store has loaded']);
            }, null, { single: true });
            store.load();
            MyApp.view.demo.EventLog.log('load', ['the slow store is loading']);
        }
    },

    onSubmit: function () {
        var form = this.lookup('form'),
            values;

        if (form.validate()) {
            values = form.getSubmitValues();

            MyApp.view.demo.EventLog.log('submit', [values]);
            this.lookup('submitted').setHtml('Submitted: <code>' +
                Ext.String.htmlEncode(Ext.encode(values)) + '</code>');
        }
        else {
            MyApp.view.demo.EventLog.log('submit', ['invalid']);
            this.lookup('submitted').setHtml('The form is not valid.');
        }
    },

    onReset: function () {
        this.lookup('form').reset(true);
        this.lookup('submitted').setHtml('');
    }
});
