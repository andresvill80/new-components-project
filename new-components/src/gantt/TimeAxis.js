/**
 * The time scale of a Gantt chart: how many pixels a day takes, where a date is, which date is at an
 * x, and the two rows of the header (for example months over weeks). It has no drawing: the
 * timeline asks it for numbers and for the ticks of the part of the scale that is in view.
 *
 *     var axis = Ext.create('NC.gantt.TimeAxis', {
 *         start: Ext.Date.parse('2026-01-05', 'Y-m-d'),
 *         end: Ext.Date.parse('2026-03-31', 'Y-m-d'),
 *         zoomLevel: 'week'
 *     });
 *
 *     axis.dateToX(Ext.Date.parse('2026-01-12', 'Y-m-d'));   // 98 (7 days of 14 pixels)
 *     axis.getTicks(0, 400);                                  // { top: [...], bottom: [...] }
 *
 * x is counted from the start of the scale, day `0` being {@link #start}. A date takes the whole of
 * its day: it is at `dateToX(date)` and its day ends at `dateToX(date) + dayWidth`. All dates are
 * taken at midnight.
 *
 * ## Zoom levels
 *
 * | Level | Pixels per day | Top row | Bottom row |
 * |---|---|---|---|
 * | `day` | 40 | weeks | days |
 * | `week` | 14 | months | weeks |
 * | `month` | 4 | years | months |
 * | `quarter` | 1.4 | years | quarters |
 *
 * {@link #dayWidth} can be set to any number to zoom between them (a fit to the project, for
 * example); the rows of the header then are those of {@link #getLevelFor}.
 */
Ext.define('NC.gantt.TimeAxis', {
    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.String'
    ],

    config: {
        /**
         * @cfg {Date} start
         * The date at x = 0.
         */
        start: null,

        /**
         * @cfg {Date} end
         * The last date of the scale (it is part of it). {@link #getWidth} is up to its end.
         */
        end: null,

        /**
         * @cfg {String} zoomLevel
         * `'day'`, `'week'`, `'month'` or `'quarter'`: the pixels per day and the rows of the header.
         */
        zoomLevel: 'week',

        /**
         * @cfg {Number} dayWidth
         * Pixels per day, to use instead of the one of the zoom level. `null` for the one of the level.
         */
        dayWidth: null,

        /**
         * @cfg {Number} weekStartDay
         * The first day of a week, `0` (Sunday) to `6`. Monday by default.
         */
        weekStartDay: 1
    },

    /**
     * @property {Object} levels
     * The zoom levels: `dayWidth` pixels per day and the units of the top and bottom rows.
     */
    levels: {
        day: { dayWidth: 40, top: 'week', bottom: 'day' },
        week: { dayWidth: 14, top: 'month', bottom: 'week' },
        month: { dayWidth: 4, top: 'year', bottom: 'month' },
        quarter: { dayWidth: 1.4, top: 'year', bottom: 'quarter' }
    },

    /**
     * @property {String[]} levelOrder
     * The levels from the most zoomed out to the most zoomed in.
     */
    levelOrder: ['quarter', 'month', 'week', 'day'],

    /**
     * @property {Object} formats
     * The `Ext.Date` format of the label of each unit (`quarter` has no format: it is "Q1" to "Q4").
     */
    formats: {
        day: 'D j',
        week: 'M j',
        month: 'M',
        year: 'Y',
        topWeek: 'M j',
        topMonth: 'F Y',
        topYear: 'Y'
    },

    constructor: function (config) {
        this.initConfig(config);
    },

    applyStart: function (date) {
        return date ? Ext.Date.clearTime(date, true) : null;
    },

    applyEnd: function (date) {
        return date ? Ext.Date.clearTime(date, true) : null;
    },

    /**
     * Gets the pixels per day: {@link #dayWidth} or the one of the zoom level.
     * @return {Number}
     */
    getDayPixels: function () {
        return this.getDayWidth() || this.levels[this.getZoomLevel()].dayWidth;
    },

    /**
     * Gets the level whose rows suit a number of pixels per day: `day` from 28, `week` from 8,
     * `month` from 2.5, and `quarter` below that.
     * @param {Number} dayWidth
     * @return {String}
     */
    getLevelFor: function (dayWidth) {
        if (dayWidth >= 28) {
            return 'day';
        }

        if (dayWidth >= 8) {
            return 'week';
        }

        return dayWidth >= 2.5 ? 'month' : 'quarter';
    },

    /**
     * Gets the level next to the current one.
     * @param {Number} step `1` to zoom in (towards days), `-1` to zoom out.
     * @return {String} The same level if there is none beyond.
     */
    getNextLevel: function (step) {
        var order = this.levelOrder,
            index = Ext.Array.indexOf(order, this.getZoomLevel()) + step;

        return order[Math.max(0, Math.min(order.length - 1, index))];
    },

    /**
     * Counts the days from the start of the scale to a date (negative before it).
     * @param {Date} date
     * @return {Number}
     */
    dayIndex: function (date) {
        return Ext.Date.diff(this.getStart(), Ext.Date.clearTime(date, true), Ext.Date.DAY);
    },

    /**
     * Gets the x of the start of a day.
     * @param {Date} date
     * @return {Number}
     */
    dateToX: function (date) {
        return this.dayIndex(date) * this.getDayPixels();
    },

    /**
     * Gets the date of the day that an x is in.
     * @param {Number} x
     * @return {Date}
     */
    xToDate: function (x) {
        return Ext.Date.add(this.getStart(), Ext.Date.DAY, Math.floor(x / this.getDayPixels()));
    },

    /**
     * Gets the width of the whole scale, from its start to the end of its last day.
     * @return {Number}
     */
    getWidth: function () {
        return (this.dayIndex(this.getEnd()) + 1) * this.getDayPixels();
    },

    // ---------------------------------------------------------------------------------------
    // The header

    /**
     * Gets the ticks of the two rows of the header for the part of the scale between two x. Each tick is
     * `{ label, x, width, date }`; the first one of a row may start before `fromX` and the last one may
     * end after `toX`.
     * @param {Number} fromX
     * @param {Number} toX
     * @return {Object} `{ top: [...], bottom: [...] }`
     */
    getTicks: function (fromX, toX) {
        var level = this.levels[this.getLevelFor(this.getDayPixels())];

        return {
            top: this.getRowTicks(level.top, fromX, toX, true),
            bottom: this.getRowTicks(level.bottom, fromX, toX, false)
        };
    },

    getRowTicks: function (unit, fromX, toX, top) {
        var me = this,
            ticks = [],
            date = me.getUnitStart(me.xToDate(Math.max(0, fromX)), unit),
            next, x;

        // A guard: a unit is at least a day, so there are at most this many ticks.
        while (ticks.length < 2000) {
            next = me.getUnitNext(date, unit);
            x = me.dateToX(date);

            if (x > toX) {
                break;
            }

            ticks.push({
                label: me.getUnitLabel(date, unit, top),
                // A shorter label for when the full one does not fit in the unit ("30" for "Wed 30").
                shortLabel: me.getUnitShortLabel(date, unit, top),
                x: x,
                width: me.dateToX(next) - x,
                date: date
            });

            date = next;
        }

        return ticks;
    },

    /**
     * Gets the first day of the unit (day, week, month, quarter or year) that a date is in.
     * @param {Date} date
     * @param {String} unit
     * @return {Date}
     */
    getUnitStart: function (date, unit) {
        var day = Ext.Date.clearTime(date, true),
            month;

        switch (unit) {
            case 'week':
                return Ext.Date.add(day, Ext.Date.DAY, -((day.getDay() - this.getWeekStartDay() + 7) % 7));
            case 'month':
                return Ext.Date.getFirstDateOfMonth(day);
            case 'quarter':
                month = day.getMonth();

                return Ext.Date.add(Ext.Date.getFirstDateOfMonth(day), Ext.Date.MONTH, -(month % 3));
            case 'year':
                return Ext.Date.add(Ext.Date.getFirstDateOfMonth(day), Ext.Date.MONTH, -day.getMonth());
            default:
                return day;
        }
    },

    /**
     * Gets the first day of the unit that follows the one that starts on a date.
     * @param {Date} date The first day of a unit.
     * @param {String} unit
     * @return {Date}
     */
    getUnitNext: function (date, unit) {
        switch (unit) {
            case 'week':
                return Ext.Date.add(date, Ext.Date.DAY, 7);
            case 'month':
                return Ext.Date.add(date, Ext.Date.MONTH, 1);
            case 'quarter':
                return Ext.Date.add(date, Ext.Date.MONTH, 3);
            case 'year':
                return Ext.Date.add(date, Ext.Date.YEAR, 1);
            default:
                return Ext.Date.add(date, Ext.Date.DAY, 1);
        }
    },

    /**
     * Gets a shorter label of a unit: the number of the day or of the month. The top row and the
     * quarters have none (`null`).
     * @param {Date} date The first day of the unit.
     * @param {String} unit
     * @param {Boolean} top `true` for the top row.
     * @return {String}
     */
    getUnitShortLabel: function (date, unit, top) {
        if (top) {
            return null;
        }

        switch (unit) {
            case 'day':
            case 'week':
                return Ext.Date.format(date, 'j');
            case 'month':
                return Ext.Date.format(date, 'n');
            default:
                return null;
        }
    },

    getUnitLabel: function (date, unit, top) {
        var formats = this.formats;

        if (unit === 'quarter') {
            return 'Q' + (Math.floor(date.getMonth() / 3) + 1);
        }

        return Ext.Date.format(date, formats[top ? 'top' + Ext.String.capitalize(unit) : unit]);
    }
});
