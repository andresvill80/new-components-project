/**
 * The store of the links between the tasks of a project, of {@link NC.schedule.Dependency}.
 *
 *     var links = Ext.create('NC.schedule.DependencyStore', {
 *         data: [{ from: 1, to: 2, lag: 1 }]
 *     });
 */
Ext.define('NC.schedule.DependencyStore', {
    extend: 'Ext.data.Store',

    requires: [
        'Ext.data.proxy.Memory',
        'NC.schedule.Dependency'
    ],

    model: 'NC.schedule.Dependency',

    proxy: {
        type: 'memory'
    }
});
