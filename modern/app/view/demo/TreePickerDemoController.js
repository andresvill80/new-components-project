/**
 * Handlers of the tree picker demo: print the events to the event log, submit and reset the form,
 * and call the methods of the field from buttons.
 */
Ext.define('MyApp.view.demo.TreePickerDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.treepickerdemo',

    requires: [
        'MyApp.view.demo.EventLog'
    ],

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

    onShowSelection: function () {
        var selection = this.lookup('methods').getSelection();

        MyApp.view.demo.EventLog.log('getSelection', [Ext.Array.map(Ext.Array.from(selection),
            function (node) {
                return node.get('text');
            }).join(', ') || '(none)']);
    }
});
