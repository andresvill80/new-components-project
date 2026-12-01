/**
 * A link between two tasks: `to` cannot happen before `from` allows it.
 *
 * Only `'FS'` (finish to start: `to` starts when `from` finishes) is calculated for now. The field
 * also accepts `'SS'`, `'FF'` and `'SF'` so a later phase can add them, and the validator reports
 * them as not supported until then.
 *
 * `lag` is in working days and may be negative. With a lag of `0`, `to` starts on the working day
 * after `from` ends. A lag of `2` makes it start two working days later, and a lag of `-1` makes
 * it start on the day `from` ends (the two overlap by one day).
 */
Ext.define('NC.schedule.Dependency', {
    extend: 'Ext.data.Model',

    requires: [
        'Ext.data.field.Integer',
        'Ext.data.field.String'
    ],

    fields: [
        // The ids of the tasks, of any type.
        { name: 'from', type: 'auto' },
        { name: 'to', type: 'auto' },
        { name: 'type', type: 'string', defaultValue: 'FS' },
        { name: 'lag', type: 'int', defaultValue: 0 }
    ]
});
