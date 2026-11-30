/**
 * Demo page of NC.timeline.Timeline (Classic). The Modern app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.TimelineDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-timeline',

    requires: [
        'Ext.button.Button',
        'Ext.toolbar.Toolbar',
        'NC.timeline.Timeline',

        'MyApp.util.TimelineData',
        'MyApp.view.demo.TimelineDemoController'
    ],

    controller: 'timelinedemo',

    title: 'Timeline',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('Activity feed: avatars, statuses and icons, grouped by day', me.feed()),
            me.section('Project milestones: the alternate layout, grouped by month', me.milestones()),
            me.section('Empty state', me.empty()),
            me.section('A narrow timeline (320px): the alternate layout is the left one, long ' +
                'text wraps', me.narrow()),
            me.section('Your own template, no relative dates, not selectable', me.custom())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'timeline-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'timeline-demo-hint',
            html: text
        };
    },

    /** A store of events (the records are copied, so the demos do not share them). */
    store: function (records, sort) {
        return {
            fields: MyApp.util.TimelineData.fields,
            data: records,
            sorters: [{
                property: 'date',
                direction: sort || 'DESC'
            }]
        };
    },

    feed: function () {
        var me = this;

        return [
            me.hint('Click an item or move with the arrow keys and press Enter. The dates of ' +
                'the last 7 days are relative and are refreshed every minute. Add an event to ' +
                'see it appear at the top.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Add event',
                    handler: 'onAddEvent'
                }, {
                    text: 'Relative dates on / off',
                    handler: 'onToggleRelative'
                }, {
                    text: 'No groups',
                    handler: 'onGroupNone'
                }, {
                    text: 'By day',
                    handler: 'onGroupDay'
                }, {
                    text: 'By month',
                    handler: 'onGroupMonth'
                }, {
                    text: 'Clear selection',
                    handler: 'onClearSelection'
                }]
            },
            {
                xtype: 'nc-timeline',
                reference: 'feed',
                store: me.store(MyApp.util.TimelineData.getActivity()),
                groupBy: 'day',
                listeners: {
                    itemselect: 'onItemSelect'
                }
            }
        ];
    },

    milestones: function () {
        var me = this;

        return [
            me.hint('The line is in the middle and the items alternate. Under 480px wide it ' +
                'becomes the left layout.'),
            {
                xtype: 'nc-timeline',
                store: me.store(MyApp.util.TimelineData.getMilestones(), 'ASC'),
                groupBy: 'month',
                align: 'alternate',
                listeners: {
                    itemselect: 'onItemSelect'
                }
            }
        ];
    },

    empty: function () {
        return [{
            xtype: 'nc-timeline',
            store: this.store([]),
            emptyText: 'No activity yet'
        }];
    },

    narrow: function () {
        var me = this;

        return [{
            xtype: 'nc-timeline',
            width: 320,
            store: me.store(MyApp.util.TimelineData.getActivity().slice(5)),
            align: 'alternate',
            groupBy: 'day'
        }];
    },

    custom: function () {
        var me = this;

        return [{
            xtype: 'nc-timeline',
            store: me.store(MyApp.util.TimelineData.getActivity().slice(0, 4)),
            relativeDates: false,
            selectable: false,
            dateFormat: 'D j M, H:i',
            itemTpl: '<div><b>{title:htmlEncode}</b></div>' +
                '<div>{dateText:htmlEncode} · {person:htmlEncode}</div>'
        }];
    }
});
