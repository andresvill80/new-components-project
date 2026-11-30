/**
 * Handlers of the timeline demo: print the events to the event log, add an event to the feed and
 * change the configs of the feed from buttons.
 */
Ext.define('MyApp.view.demo.TimelineDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.timelinedemo',

    requires: [
        'MyApp.util.TimelineData',
        'MyApp.view.demo.EventLog'
    ],

    // How many events have been added, to tell them apart.
    added: 0,

    onItemSelect: function (timeline, record) {
        MyApp.view.demo.EventLog.log('itemselect', [timeline, record]);
    },

    onAddEvent: function () {
        var me = this;

        me.added++;

        // The store is sorted by date, so the new event goes to the top.
        me.lookup('feed').getStore().add({
            date: MyApp.util.TimelineData.minutesAgo(0),
            title: 'New event ' + me.added,
            text: 'Added from the demo.',
            person: 'Demo User',
            status: 'info',
            icon: 'x-fa fa-plus'
        });
    },

    onToggleRelative: function () {
        var feed = this.lookup('feed');

        feed.setRelativeDates(!feed.getRelativeDates());
    },

    onGroupNone: function () {
        this.lookup('feed').setGroupBy(null);
    },

    onGroupDay: function () {
        this.lookup('feed').setGroupBy('day');
    },

    onGroupMonth: function () {
        this.lookup('feed').setGroupBy('month');
    },

    onClearSelection: function () {
        this.lookup('feed').setSelection(null);
    }
});
