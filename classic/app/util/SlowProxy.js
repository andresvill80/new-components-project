/**
 * A memory proxy that answers after a delay, to show loading states (like the skeleton of the
 * Kanban board) with no server. `{ type: 'slowmemory', data: [...], delay: 1500 }`.
 */
Ext.define('MyApp.util.SlowProxy', {
    extend: 'Ext.data.proxy.Memory',
    alias: 'proxy.slowmemory',

    /**
     * @cfg {Number} delay
     * Milliseconds before a read is answered.
     */
    delay: 1500,

    read: function (operation, callback, scope) {
        var me = this,
            read = MyApp.util.SlowProxy.superclass.read;

        Ext.defer(function () {
            if (!me.destroyed) {
                read.call(me, operation, callback, scope);
            }
        }, me.delay);
    }
});
