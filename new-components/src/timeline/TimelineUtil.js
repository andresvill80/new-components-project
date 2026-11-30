/**
 * Pure helpers of {@link NC.timeline.Timeline}: the date of a record, the text of a date
 * relative to now ("3 hours ago"), the group a date belongs to ("Today", "March 2026"), and the
 * names of the CSS classes that come from record data. No DOM and no toolkit classes, so both
 * toolkits share it and give the same result for the same data.
 *
 *     var util = NC.timeline.TimelineUtil;
 *
 *     util.getRelativeText(date, now);          // '3 hours ago', or null if it is older than a week
 *     util.getGroup(date, 'day', now);          // { key: '2026-03-02', label: 'Yesterday' }
 */
Ext.define('NC.timeline.TimelineUtil', {
    singleton: true,

    requires: [
        'NC.avatar.AvatarUtil',
        'Ext.Date',
        'Ext.String'
    ],

    /**
     * @property {Object} texts
     * Texts of the dates and the groups. Override for other languages; the names of the days and
     * months come from `Ext.Date.dayNames` and `Ext.Date.monthNames`.
     */
    texts: {
        today: 'Today',
        yesterday: 'Yesterday',
        noDate: 'No date',
        justNow: 'just now',
        // {0} is the amount and its unit, "3 hours".
        ago: '{0} ago',
        minute: 'minute',
        minutes: 'minutes',
        hour: 'hour',
        hours: 'hours',
        day: 'day',
        days: 'days'
    },

    /**
     * @property {Number} relativeDays
     * Dates older than this many days are not shown as "N days ago" but with the date format.
     */
    relativeDays: 7,

    /**
     * Gets the date of a value of a record: a Date, the milliseconds of a date, or text in the
     * ISO 8601 form (`2026-03-02T10:30:00Z`), `Y-m-d H:i:s` or `Y-m-d`. Use a model field of type
     * `date` for any other form.
     * @param {Date/Number/String} value
     * @return {Date} The date, or `null` when there is none or it is not valid.
     */
    toDate: function (value) {
        var date = null,
            formats, i;

        if (Ext.isDate(value)) {
            date = value;
        }
        else if (Ext.isNumber(value)) {
            // native: Ext JS has no factory for a date from milliseconds
            date = new Date(value);
        }
        else if (Ext.isString(value) && value) {
            formats = ['c', 'Y-m-d H:i:s', 'Y-m-d'];

            for (i = 0; i < formats.length && !date; i++) {
                date = Ext.Date.parse(value, formats[i], true);
            }
        }

        return date && !isNaN(date.getTime()) ? date : null;
    },

    /**
     * Gets a date as text relative to `now`: "just now", "5 minutes ago", "3 hours ago" or
     * "2 days ago".
     * @param {Date} date
     * @param {Date} now
     * @return {String} The text, or `null` when the date is in the future or older than
     * {@link #relativeDays}: the caller shows the date itself then.
     */
    getRelativeText: function (date, now) {
        var me = this,
            texts = me.texts,
            minutes = Math.floor((now.getTime() - date.getTime()) / 60000),
            hours = Math.floor(minutes / 60),
            days;

        if (minutes < 0) {
            return null;
        }

        if (minutes < 1) {
            return texts.justNow;
        }

        if (minutes < 60) {
            return me.ago(minutes, texts.minute, texts.minutes);
        }

        if (hours < 24) {
            return me.ago(hours, texts.hour, texts.hours);
        }

        // From a day on, the days are the days of the calendar.
        days = Ext.Date.diff(Ext.Date.clearTime(date, true), Ext.Date.clearTime(now, true),
            Ext.Date.DAY);

        return days < me.relativeDays ? me.ago(Math.max(days, 1), texts.day, texts.days) : null;
    },

    /**
     * Gets the group of a date: one key for all the dates of the group (for comparing) and its
     * title.
     * @param {Date} date The date, or `null` for an item without one.
     * @param {String} groupBy `'day'` or `'month'`.
     * @param {Date} now
     * @return {Object} `{ key, label }`.
     */
    getGroup: function (date, groupBy, now) {
        var me = this,
            texts = me.texts,
            today, yesterday, key;

        if (!date) {
            return { key: 'none', label: texts.noDate };
        }

        if (groupBy === 'month') {
            return {
                key: Ext.Date.format(date, 'Y-m'),
                label: Ext.Date.format(date, 'F Y')
            };
        }

        key = Ext.Date.format(date, 'Y-m-d');
        today = Ext.Date.format(now, 'Y-m-d');
        yesterday = Ext.Date.format(Ext.Date.add(now, Ext.Date.DAY, -1), 'Y-m-d');

        if (key === today) {
            return { key: key, label: texts.today };
        }

        if (key === yesterday) {
            return { key: key, label: texts.yesterday };
        }

        return {
            key: key,
            // The year only when it is not the current one.
            label: Ext.Date.format(date, date.getFullYear() === now.getFullYear()
                ? 'l, F j'
                : 'l, F j, Y')
        };
    },

    /**
     * Gets the name of the CSS class of a status, from a value of a record: lowercase letters,
     * digits and hyphens only, so a value can never add other classes.
     * @param {String} status
     * @return {String} For example `'success'`; empty when there is no status.
     */
    getStatusName: function (status) {
        // native: no Ext JS API removes the characters that are not in a set
        return String(Ext.valueFrom(status, '')).toLowerCase().replace(/[^a-z0-9-]/g, '');
    },

    /**
     * Cleans a value that is used as CSS classes (an icon): letters, digits, hyphens,
     * underscores and spaces only.
     * @param {String} cls
     * @return {String}
     */
    getIconCls: function (cls) {
        // native: no Ext JS API removes the characters that are not in a set
        return String(Ext.valueFrom(cls, '')).replace(/[^A-Za-z0-9_\- ]/g, '');
    },

    /**
     * Gets what the avatar of a person needs: the initials and the color of the palette (the
     * same person always has the same, in both toolkits).
     * @param {String} name
     * @return {Object} `{ initials, colorIndex }`; `colorIndex` is `null` without a name.
     */
    getPersonInfo: function (name) {
        var util = NC.avatar.AvatarUtil,
            text = Ext.String.trim(String(Ext.valueFrom(name, '')));

        return {
            initials: util.getInitials(text),
            colorIndex: text ? util.getColorIndex(text) : null
        };
    },

    privates: {
        // "3 hours ago": the amount, its unit in singular or plural, and the pattern.
        ago: function (amount, singular, plural) {
            return Ext.String.format(this.texts.ago, amount + ' ' + (amount === 1 ? singular : plural));
        }
    }
});
