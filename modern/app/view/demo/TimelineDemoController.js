/**
 * Handlers of the timeline demo: print the events to the event log, add an event to the feed and
 * change the configs of the feed from buttons.
 */
Ext.define('MyApp.view.demo.TimelineDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.timelinedemo',

    requires: [
        'Ext.data.Store',
        'NC.timeline.Timeline',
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

    onSwapMilestones: function () {
        this.swapStore(MyApp.util.TimelineData.getMilestones(), 'milestones');
    },

    onSwapActivity: function () {
        this.swapStore(MyApp.util.TimelineData.getActivity(), 'activity');
    },

    // A store made from a configuration: the timeline owns it and destroys the one it replaces.
    swapStore: function (records, name) {
        var timeline = this.lookup('swap'),
            old = timeline.getStore();

        timeline.setStore({
            fields: MyApp.util.TimelineData.fields,
            data: records,
            sorters: [{ property: 'date', direction: 'DESC' }]
        });
        MyApp.view.demo.EventLog.log('setStore', [name, 'the old store is destroyed: ' + !!old.destroyed]);
    },

    // Two timelines that are never shown: one has a store of its own, one shares a store.
    onTemporaryTimelines: function () {
        var data = MyApp.util.TimelineData.getActivity(),
            shared = Ext.create('Ext.data.Store', { fields: MyApp.util.TimelineData.fields, data: data }),
            sharing = Ext.create('NC.timeline.Timeline', { store: shared }),
            owning = Ext.create('NC.timeline.Timeline', {
                store: { fields: MyApp.util.TimelineData.fields, data: data }
            }),
            own = owning.getStore();

        sharing.destroy();
        owning.destroy();

        MyApp.view.demo.EventLog.log('temporary', [
            'own store destroyed: ' + !!own.destroyed + ' (expected true)',
            'shared store destroyed: ' + !!shared.destroyed + ' (expected false)'
        ]);
        shared.destroy();
    },

    // Selecting an item of 1000 changes that item only.
    onSelectBig: function () {
        var big = this.lookup('big'),
            record = big.getStore().getAt(499),
            t0, ms, el;

        // native: Ext JS has no high resolution timer
        t0 = window.performance.now();
        big.setSelection(record);
        ms = Math.round(window.performance.now() - t0);
        MyApp.view.demo.EventLog.log('setSelection', ['item 500 of ' + big.getStore().getCount(), ms + ' ms']);

        el = big.getTimelineRoot().down('.nc-tl-selected');

        if (el) {
            // native: the element has to be shown in a container that scrolls
            el.dom.scrollIntoView({ block: 'center' });
        }
    },

    onClearSelection: function () {
        this.lookup('feed').setSelection(null);
    }
});
