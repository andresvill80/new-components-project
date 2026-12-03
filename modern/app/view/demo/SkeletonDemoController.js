/**
 * Handlers of the skeleton demo: reload the demo stores (also to fail) and drive the plugin.
 */
Ext.define('MyApp.view.demo.SkeletonDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.skeletondemo',

    requires: [
        'MyApp.store.People'
    ],

    replacedCount: 0,

    onReloadGrid: function () {
        this.lookup('hostGrid').getStore().load();
    },

    onFailGrid: function () {
        var store = this.lookup('hostGrid').getStore();

        store.getProxy().setFailNext(true);
        store.load();
    },

    // Gives the grid another store that is already loading: the plugin must follow it.
    onReplaceGridStore: function () {
        var me = this;

        me.replacedCount++;
        me.lookup('hostGrid').setStore(Ext.create('MyApp.store.People', {
            autoLoad: true,
            storeLabel: Ext.String.format('grid (new store {0})', me.replacedCount)
        }));
    },

    // Another listener cancels the load (returning false from beforeload): the store never fires
    // load, and the skeleton must still go away.
    onCancelGrid: function () {
        var store = this.lookup('hostGrid').getStore();

        store.on('beforeload', function () {
            return false;
        }, this, { single: true });
        store.load();
    },

    onReloadList: function () {
        this.lookup('hostList').getStore().load();
    },

    // Scrolls first: the skeleton must cover the part of the list that is in view.
    onScrollReloadList: function () {
        var list = this.lookup('hostList');

        list.getScrollable().scrollBy(0, 120);
        list.getStore().load();
    },

    // The form has no store, so the plugin follows the store of the view model.
    onProfileFormReady: function (form) {
        var store = this.getViewModel().getStore('profile');

        form.findPlugin('nc-skeleton').setStore(store);
        store.on('load', this.onProfileLoad, this);
        store.load();
    },

    onProfileLoad: function (store, records, successful) {
        if (successful && records.length) {
            this.lookup('profileForm').setValues(records[0].getData());
        }
    },

    onReloadProfile: function () {
        this.getViewModel().getStore('profile').load();
    },

    onShowManual: function () {
        this.lookup('manualPanel').findPlugin('nc-skeleton').show();
    },

    onHideManual: function () {
        this.lookup('manualPanel').findPlugin('nc-skeleton').hide();
    }
});
