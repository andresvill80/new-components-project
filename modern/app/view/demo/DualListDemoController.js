/**
 * Handlers of the dual list demo: print the events to the event log, show the order of the chosen
 * columns, cancel the removal of one permission, and submit and reset the form.
 */
Ext.define('MyApp.view.demo.DualListDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.duallistdemo',

    requires: [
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
