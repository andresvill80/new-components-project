/**
 * The working calendar of a project: which days of the week are worked and which dates are
 * holidays. All the date arithmetic of the scheduling classes goes through it, at day precision
 * (a date is always taken at midnight: `Ext.Date.clearTime`).
 *
 * A day is a working day if its weekday is in {@link #workingDays} and its date is not in
 * {@link #holidays}. Methods return new dates and never change the date they are given.
 *
 *     var calendar = Ext.create('NC.schedule.Calendar', {
 *         holidays: ['2026-12-25', new Date(2026, 0, 1)]
 *     });
 *     calendar.addWorkingDays(Ext.Date.parse('2026-01-09', 'Y-m-d'), 1);   // Monday 2026-01-12
 */
Ext.define('NC.schedule.Calendar', {
    requires: [
        'Ext.Array',
        'Ext.Date'
    ],

    config: {
        /**
         * @cfg {Number[]} workingDays
         * The weekdays that are worked, `0` (Sunday) to `6` (Saturday). Monday to Friday by default.
         * At least one is needed.
         */
        workingDays: [1, 2, 3, 4, 5],

        /**
         * @cfg {Array} holidays
         * Dates that are not worked: `Date`s or `'Y-m-d'` texts.
         */
        holidays: []
    },

    /**
     * @property {Number} maxScan
     * Most days that are looked at to find a working day. A calendar whose holidays cover a whole
     * decade has no working day to find: it raises an error instead of looping.
     */
    maxScan: 3700,

    constructor: function (config) {
        this.initConfig(config);
    },

    applyWorkingDays: function (days) {
        var me = this,
            list = Ext.Array.sort(Ext.Array.unique(Ext.Array.filter(Ext.Array.from(days), function (day) {
                return Ext.isNumber(day) && day >= 0 && day <= 6 && day === Math.floor(day);
            })));

        if (!list.length) {
            Ext.raise('NC.schedule.Calendar needs at least one working day');
        }

        // One flag for each weekday: the dates are checked many times.
        me.weekMask = [false, false, false, false, false, false, false];

        Ext.Array.each(list, function (day) {
            me.weekMask[day] = true;
        });

        return list;
    },

    applyHolidays: function (holidays) {
        var me = this,
            map = {},
            list = [];

        Ext.Array.each(Ext.Array.from(holidays), function (holiday) {
            var date = me.toDate(holiday),
                key = date && me.toKey(date);

            if (key && !map[key]) {
                map[key] = true;
                list.push(key);
            }
        });

        me.holidayMap = map;

        return list;
    },

    /**
     * Reads a date at midnight.
     * @param {Date/String} value A `Date`, or a `'Y-m-d'` text.
     * @return {Date} A new date, or `null` if it cannot be read.
     */
    toDate: function (value) {
        var date = null;

        if (Ext.isDate(value)) {
            date = Ext.Date.clearTime(value, true);
        }
        else if (Ext.isString(value)) {
            date = Ext.Date.parse(value, 'Y-m-d');
        }

        return date && !isNaN(date.getTime()) ? date : null;
    },

    /**
     * Gets the `'Y-m-d'` text of a date.
     * @param {Date} date
     * @return {String}
     */
    toKey: function (date) {
        return Ext.Date.format(date, 'Y-m-d');
    },

    /**
     * Tells whether a date is worked.
     * @param {Date} date
     * @return {Boolean}
     */
    isWorkingDay: function (date) {
        return this.weekMask[date.getDay()] && !this.holidayMap[this.toKey(date)];
    },

    /**
     * Gets the first working day on or after a date.
     * @param {Date} date
     * @return {Date} A new date.
     */
    nextWorkingDay: function (date) {
        return this.scan(date, 1);
    },

    /**
     * Gets the last working day on or before a date.
     * @param {Date} date
     * @return {Date} A new date.
     */
    previousWorkingDay: function (date) {
        return this.scan(date, -1);
    },

    /**
     * Moves a number of working days. With `n` of `0` or more the count starts at the first working
     * day on or after the date (so a Saturday and `0` is the Monday, and a Saturday and `1` is the
     * Tuesday); with a negative `n` it starts at the last working day on or before it.
     *
     *     // Friday and Monday are worked, a Wednesday is a holiday
     *     calendar.addWorkingDays(friday, 1);     // the next Monday
     *     calendar.addWorkingDays(monday, -1);    // the Friday before
     *
     * @param {Date} date
     * @param {Number} n Working days to add (it may be negative).
     * @return {Date} A new date.
     */
    addWorkingDays: function (date, n) {
        var me = this,
            step = n < 0 ? -1 : 1,
            left = Math.abs(n),
            current = me.scan(date, step);

        while (left > 0) {
            current = me.scan(Ext.Date.add(current, Ext.Date.DAY, step), step);
            left--;
        }

        return current;
    },

    /**
     * Counts the working days from a date up to another one, which is not counted: the days `d`
     * with `a <= d < b`. It is negative when `b` is before `a`.
     * @param {Date} a
     * @param {Date} b
     * @return {Number}
     */
    workingDaysBetween: function (a, b) {
        var me = this,
            from = Ext.Date.clearTime(a, true),
            to = Ext.Date.clearTime(b, true),
            sign = 1,
            count = 0,
            swap;

        if (from > to) {
            swap = from;
            from = to;
            to = swap;
            sign = -1;
        }

        while (from < to) {
            if (me.isWorkingDay(from)) {
                count++;
            }

            from = Ext.Date.add(from, Ext.Date.DAY, 1);
        }

        return sign * count;
    },

    /**
     * Gets consecutive working days, the first one being the first working day on or after a date.
     * @param {Date} start
     * @param {Number} count How many.
     * @return {Date[]}
     */
    getWorkingDays: function (start, count) {
        var me = this,
            days = [],
            current = me.nextWorkingDay(start);

        while (days.length < count) {
            days.push(current);
            current = me.scan(Ext.Date.add(current, Ext.Date.DAY, 1), 1);
        }

        return days;
    },

    // The first working day from a date, going forward (1) or backward (-1).
    scan: function (date, step) {
        var me = this,
            current = Ext.Date.clearTime(date, true),
            guard = me.maxScan;

        while (!me.isWorkingDay(current)) {
            if (--guard < 0) {
                Ext.raise('NC.schedule.Calendar found no working day: check workingDays and holidays');
            }

            current = Ext.Date.add(current, Ext.Date.DAY, step);
        }

        return current;
    }
});
