/**
 * The tree store of the tasks of a project, of {@link NC.schedule.Task}.
 *
 *     var store = Ext.create('NC.schedule.TaskStore');
 *
 *     store.loadTasks([
 *         { id: 1, name: 'Design', duration: 3, leaf: true },
 *         { id: 2, name: 'Build', expanded: true, children: [
 *             { id: 3, name: 'Backend', duration: 5, leaf: true }
 *         ] }
 *     ]);
 *
 * A task with `children` is a summary. A task with no children should say `leaf: true`, or a tree
 * will show it as a folder.
 */
Ext.define('NC.schedule.TaskStore', {
    extend: 'Ext.data.TreeStore',

    requires: [
        'Ext.data.proxy.Memory',
        'NC.schedule.Task'
    ],

    model: 'NC.schedule.Task',

    // Everything is in memory: nothing is loaded when a node is expanded.
    proxy: {
        type: 'memory'
    },

    /**
     * Replaces the tasks.
     * @param {Object[]} tasks The data of the tasks, with `children` for the subtasks.
     */
    loadTasks: function (tasks) {
        this.setRoot({
            expanded: true,
            children: tasks || []
        });
    }
});
