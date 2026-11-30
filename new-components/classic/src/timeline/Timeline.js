/**
 * A vertical timeline for the Classic toolkit: the events of a store as a line of markers with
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
 * the Modern toolkit; this class only provides the Classic root element.
 */
Ext.define('NC.timeline.Timeline', {
    extend: 'NC.timeline.TimelineBase',
    xtype: 'nc-timeline',

    // The root can take the focus, so the focus can stay inside while the items are drawn again.
    focusable: true,
    tabIndex: -1,

    initComponent: function () {
        var me = this;

        me.callParent();

        // From here on config changes can add CSS classes.
        me.timelineReady = true;
        me.refreshTimeline();
    },

    afterRender: function () {
        var me = this;

        me.callParent();

        me.timelineDomReady = true;
        me.initTimelineEvents();
        me.refreshTimeline();
    },

    getTimelineRoot: function () {
        return this.el;
    }
});
