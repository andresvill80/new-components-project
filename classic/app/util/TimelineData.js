/**
 * Demo data for the timeline demos. The dates are relative to the moment the demo opens, so
 * "Today" and "Yesterday" and "3 hours ago" always show up.
 */
Ext.define('MyApp.util.TimelineData', {
    singleton: true,

    requires: [
        'Ext.Date',
        'Ext.String'
    ],

    /** The fields of the records, with the date as a date. */
    fields: [
        'title', 'text', 'person', 'status', 'icon',
        { name: 'date', type: 'date' }
    ],

    /**
     * Gets a date some minutes before now.
     * @param {Number} minutes
     * @return {Date}
     */
    minutesAgo: function (minutes) {
        // native: Ext JS has no factory for the current date
        return Ext.Date.add(new Date(), Ext.Date.MINUTE, -minutes);
    },

    /**
     * Gets a date some days from today (negative: before), at a time of the day.
     * @param {Number} days
     * @param {Number} hours
     * @param {Number} [minutes]
     * @return {Date}
     */
    daysFrom: function (days, hours, minutes) {
        // native: Ext JS has no factory for the current date
        var date = Ext.Date.clearTime(Ext.Date.add(new Date(), Ext.Date.DAY, days), true);

        return Ext.Date.add(Ext.Date.add(date, Ext.Date.HOUR, hours), Ext.Date.MINUTE, minutes || 0);
    },

    /** Activity of a team: avatars, statuses, icons and different ages. */
    getActivity: function () {
        var me = this;

        return [{
            date: me.minutesAgo(2),
            title: 'Deployment finished',
            text: 'Version 2.4.1 is live in production.',
            person: 'Ana López',
            status: 'success',
            icon: 'x-fa fa-check'
        }, {
            date: me.minutesAgo(25),
            title: 'New comment on "Billing report"',
            text: 'Could we split the totals by region? The finance team asked for it.',
            person: 'Juan Pérez',
            status: 'info',
            icon: 'x-fa fa-comment'
        }, {
            date: me.minutesAgo(190),
            title: 'Build failed',
            text: 'Unit tests failed on the payments module (3 errors).',
            person: 'CI Bot',
            status: 'error',
            icon: 'x-fa fa-times'
        }, {
            date: me.minutesAgo(360),
            title: 'Invoice 2026-114 is overdue',
            text: 'The customer has 14 days of delay.',
            person: 'María José López Hernández',
            status: 'warning',
            icon: 'x-fa fa-exclamation'
        }, {
            date: me.daysFrom(-1, 15, 30),
            title: 'Meeting notes added',
            text: 'Text with <b>tags</b> & "quotes" is shown as text, never as markup.',
            person: 'Ana López',
            status: null,
            icon: 'x-fa fa-file-text-o'
        }, {
            date: me.daysFrom(-1, 9, 5),
            title: 'Task assigned',
            text: 'Review the new onboarding flow.',
            person: 'Juan Pérez',
            status: 'info',
            icon: 'x-fa fa-user'
        }, {
            date: me.daysFrom(-3, 11),
            title: 'Customer onboarded',
            text: 'Acme Corporation completed the setup.',
            person: 'Sofía Ramírez',
            status: 'success',
            icon: 'x-fa fa-check'
        }, {
            date: me.daysFrom(-12, 10, 15),
            title: 'Contract signed',
            text: 'A very long text: ' + Ext.String.repeat('Supercalifragilisticexpialidocious ', 4) +
                'and an address https://example.com/a/very/long/path/that/has/no/spaces/at/all/and/keeps/going/on',
            person: 'Pedro Gómez',
            status: 'success',
            icon: 'x-fa fa-pencil'
        }, {
            date: me.daysFrom(-45, 16),
            title: 'Project created',
            text: '',
            person: '',
            status: null,
            icon: ''
        }];
    },

    /** A lot of events, one an hour back from now, for the size and speed checks. */
    getMany: function (count) {
        var me = this,
            statuses = ['success', 'info', 'warning', 'error', null],
            people = ['Ana López', 'Juan Pérez', 'CI Bot', 'Sofía Ramírez'],
            records = [],
            i;

        for (i = 0; i < count; i++) {
            records.push({
                date: me.minutesAgo(i * 60),
                title: 'Event ' + (i + 1),
                text: 'Generated event number ' + (i + 1) + '.',
                person: people[i % people.length],
                status: statuses[i % statuses.length],
                icon: ''
            });
        }

        return records;
    },

    /** Milestones of a project: past and upcoming, in order. */
    getMilestones: function () {
        var me = this;

        return [{
            date: me.daysFrom(-40, 9),
            title: 'Kick-off',
            text: 'The team and the scope are defined.',
            status: 'success',
            icon: 'x-fa fa-flag'
        }, {
            date: me.daysFrom(-20, 9),
            title: 'Design approved',
            text: 'The mock-ups were accepted by the customer.',
            status: 'success',
            icon: 'x-fa fa-flag'
        }, {
            date: me.daysFrom(-2, 9),
            title: 'First beta',
            text: 'Delayed by a week because of the payments integration.',
            status: 'warning',
            icon: 'x-fa fa-flag'
        }, {
            date: me.daysFrom(15, 9),
            title: 'Public beta',
            text: 'Open to the first 500 users.',
            status: 'info',
            icon: 'x-fa fa-flag'
        }, {
            date: me.daysFrom(35, 9),
            title: 'Release candidate',
            text: 'Feature freeze.',
            status: 'info',
            icon: 'x-fa fa-flag'
        }, {
            date: me.daysFrom(60, 9),
            title: 'Launch',
            text: 'Version 1.0 for everyone.',
            status: 'info',
            icon: 'x-fa fa-rocket'
        }];
    }
});
