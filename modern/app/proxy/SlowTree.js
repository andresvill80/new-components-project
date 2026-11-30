/**
 * Demo proxy for a lazy tree: an Ajax proxy that waits before it sends the request and that
 * loads the children of a node from `resources/data/lazy-<node id>.json`, to simulate a server
 * that returns one level at a time.
 */
Ext.define('MyApp.proxy.SlowTree', {
    extend: 'Ext.data.proxy.Ajax',
    alias: 'proxy.slowtree',

    config: {
        /**
         * @cfg {Number} delay
         * Milliseconds to wait before the request is sent.
         */
        delay: 700
    },

    doRequest: function (operation) {
        var me = this;

        Ext.defer(function () {
            if (!me.destroyed) {
                me.superclass.doRequest.call(me, operation);
            }
        }, me.getDelay());
    },

    // The id of the node that is being loaded is a parameter of the request.
    buildUrl: function (request) {
        var node = request.getParams()[this.getIdParam()];

        request.setUrl('resources/data/lazy-' + node + '.json');

        return this.callParent([request]);
    }
});
