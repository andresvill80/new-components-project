/**
 * A task of a project: a node of the task tree. A task with children is a summary: it is not
 * scheduled itself, its dates come from its children.
 *
 * The fields you set are `name`, `duration`, `percentDone`, `milestone`, `constraintType` and
 * `constraintDate`. The others are calculated by {@link NC.schedule.Scheduler}, which writes them
 * with `dirty: false` (so they never show as modified and are never saved: `persist` is `false`).
 *
 * `duration` is in working days. A milestone has no duration: it is scheduled as if `duration`
 * were `0`. `start` is the first working day of the task and `end` the last one, so a task of
 * one day starts and ends on the same date. A milestone happens at the start of its day: `start`
 * and `end` are that date.
 */
Ext.define('NC.schedule.Task', {
    extend: 'Ext.data.TreeModel',

    requires: [
        'Ext.data.field.Boolean',
        'Ext.data.field.Date',
        'Ext.data.field.Integer',
        'Ext.data.field.Number',
        'Ext.data.field.String'
    ],

    fields: [
        // What you set.
        { name: 'name', type: 'string' },
        { name: 'duration', type: 'int', defaultValue: 1 },
        { name: 'percentDone', type: 'number', defaultValue: 0 },
        { name: 'milestone', type: 'boolean', defaultValue: false },

        // `null` or `'SNET'` (start no earlier than `constraintDate`).
        { name: 'constraintType', type: 'string', allowNull: true, defaultValue: null },
        { name: 'constraintDate', type: 'date', dateFormat: 'Y-m-d', allowNull: true, defaultValue: null },

        // What the scheduler calculates.
        { name: 'start', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'end', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'earlyStart', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'earlyFinish', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'lateStart', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'lateFinish', type: 'date', dateFormat: 'Y-m-d', persist: false, allowNull: true, defaultValue: null },
        { name: 'totalSlack', type: 'int', persist: false, allowNull: true, defaultValue: null },
        { name: 'critical', type: 'boolean', persist: false, defaultValue: false }
    ],

    /**
     * Tells whether the task has subtasks.
     * @return {Boolean}
     */
    isSummary: function () {
        return this.hasChildNodes();
    },

    /**
     * Gets the duration the scheduler uses: `0` for a milestone, `duration` for the others.
     * @return {Number}
     */
    getEffectiveDuration: function () {
        return this.get('milestone') ? 0 : this.get('duration');
    }
});
