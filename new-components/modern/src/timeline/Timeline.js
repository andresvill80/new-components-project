/**
 * A vertical timeline for the Modern toolkit: the events of a store as a line of markers with
 * cards, optionally in groups ("Today", "March 2026"), with relative dates ("3 hours ago") that
 * stay up to date.
 *
 *     Ext.create('NC.timeline.Timeline', {
 *         renderTo: Ext.getBody(),
 *         store: store,
 *         groupBy: 'day',
 *         listeners: {
 *             itemselect: function (timeline, record) { Ext.toast(record.get('title')); }
 *         }
 *     });
 *
 * All configs, methods and events live in {@link NC.timeline.TimelineBase} and are the same in
 * the Classic toolkit; this class only provides the Modern root element.
 */
Ext.define('NC.timeline.Timeline', {
    extend: 'NC.timeline.TimelineBase',
    xtype: 'nc-timeline',

    // The root can take the focus, so the focus can stay inside while the items are drawn again.
    tabIndex: -1,

    config: {
        // Modern components do not let the text be selected by default; the text of the events
        // can be, as in Classic.
        userSelectable: true
    },

    initialize: function () {
        var me = this;

        me.callParent();

        // The element exists now.
        me.timelineReady = true;
        me.timelineDomReady = true;
        me.initTimelineEvents();
        me.refreshTimeline();
    },

    getTimelineRoot: function () {
        return this.element;
    }
});
