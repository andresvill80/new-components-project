/**
 * Demo data for the dual list demos: permissions, the columns of a grid and some roles. Every
 * call returns new records, so the demos do not share them.
 */
Ext.define('MyApp.util.DualListData', {
    singleton: true,

    requires: [
        'Ext.String',
        'Ext.data.proxy.Memory'
    ],

    /** Permissions of an application. */
    getPermissions: function () {
        return [
            { id: 'read', text: 'Read records' },
            { id: 'write', text: 'Create and edit records' },
            { id: 'delete', text: 'Delete records' },
            { id: 'comment', text: 'Comment' },
            { id: 'share', text: 'Share with other teams' },
            { id: 'export', text: 'Export data' },
            { id: 'import', text: 'Import data' },
            { id: 'approve', text: 'Approve requests' },
            { id: 'audit', text: 'View the audit log' },
            { id: 'billing', text: 'Manage billing' },
            { id: 'settings', text: 'Change settings' },
            { id: 'admin', text: 'Administer users' },
            { id: 'long', text: 'A permission with a very long name that does not fit in one line of the list' },
            { id: 'html', text: '<b>Not bold</b> & "quoted"' }
        ];
    },

    /** The columns a user can choose for a grid. */
    getColumns: function () {
        return [
            { id: 'name', text: 'Name' },
            { id: 'email', text: 'Email' },
            { id: 'phone', text: 'Phone' },
            { id: 'company', text: 'Company' },
            { id: 'city', text: 'City' },
            { id: 'country', text: 'Country' },
            { id: 'created', text: 'Created' },
            { id: 'status', text: 'Status' },
            { id: 'owner', text: 'Owner' },
            { id: 'revenue', text: 'Revenue' }
        ];
    },

    /** Roles of a team, with numeric ids (the value keeps them as numbers). */
    getRoles: function () {
        return [
            { id: 1, text: 'Designer' },
            { id: 2, text: 'Developer' },
            { id: 3, text: 'Product owner' },
            { id: 4, text: 'Tester' },
            { id: 5, text: 'Scrum master' },
            { id: 6, text: 'Support' }
        ];
    },

    /** Many items, to see how the lists cope with a long store. */
    getMany: function (count) {
        var records = [],
            i;

        for (i = 1; i <= count; i++) {
            records.push({ id: i, text: 'Item ' + Ext.String.leftPad(String(i), 5, '0') });
        }

        return records;
    },

    /**
     * The configuration of a store that does not load by itself: the demo makes it answer late (see
     * `slowDown`), to show what the lists do while a remote store is on its way.
     */
    getSlowStoreConfig: function (records) {
        return {
            fields: ['id', 'text'],
            autoLoad: false,
            proxy: {
                type: 'memory',
                data: records
            }
        };
    },

    /**
     * Makes the memory proxy of a store answer `delay` milliseconds after `load()`. Ext JS does not
     * allow a method to be replaced in a proxy's configuration, so it is done on the instance.
     */
    slowDown: function (store, delay) {
        var proxy = store.getProxy();

        if (!proxy.slowedDown) {
            proxy.slowedDown = true;
            proxy.read = function (operation) {
                Ext.defer(function () {
                    if (!proxy.destroyed) {
                        Ext.data.proxy.Memory.prototype.read.call(proxy, operation);
                    }
                }, delay);
            };
        }
    }
});
