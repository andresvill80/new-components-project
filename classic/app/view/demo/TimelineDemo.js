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
            me.section('Your own template, no relative dates, not selectable', me.custom()),
            me.section('The store, the selection and 1000 items', me.lifecycle()),
            me.section('Right to left (the line and the markers swap sides)', me.themed('timeline-demo-rtl')),
            me.section('Dark background (CSS custom properties)', me.themed('timeline-demo-dark'))
        ];

        // Colors on a dark page are set with CSS custom properties (see the docs).
        Ext.util.CSS.createStyleSheet(
            '.timeline-demo-dark { background: #202124; --nc-timeline-background: #202124; ' +
            '--nc-timeline-color: #e8eaed; --nc-timeline-muted: #9aa0a6; --nc-timeline-line: #5f6368; ' +
            '--nc-timeline-card-background: #292a2d; --nc-timeline-card-border: #5f6368; ' +
            '--nc-timeline-selected-background: #394457; --nc-timeline-focus: #8ab4f8; }',
            'timeline-demo-dark-style');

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

    lifecycle: function () {
        var me = this;

        return [
            me.hint('<code>setStore()</code> with a store made from a configuration destroys the one ' +
                'it replaces. The temporary timelines are never shown: the log tells whether their ' +
                'own store was destroyed and whether a shared one was left alone. Selecting an item ' +
                'of 1000 changes only that item (the log has the time). The first timeline has an ' +
                '<code>accessibleLabel</code>: a screen reader announces it as a region.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'setStore(milestones)',
                    handler: 'onSwapMilestones'
                }, {
                    text: 'setStore(activity)',
                    handler: 'onSwapActivity'
                }, {
                    text: 'Create and destroy temporary timelines',
                    handler: 'onTemporaryTimelines'
                }, {
                    text: 'Select item 500 of 1000',
                    handler: 'onSelectBig'
                }]
            },
            {
                xtype: 'nc-timeline',
                reference: 'swap',
                accessibleLabel: 'Team activity',
                store: me.store(MyApp.util.TimelineData.getActivity().slice(0, 4)),
                groupBy: 'day'
            },
            {
                xtype: 'container',
                height: 260,
                scrollable: true,
                items: [{
                    xtype: 'nc-timeline',
                    reference: 'big',
                    accessibleLabel: 'A thousand events',
                    store: me.store(MyApp.util.TimelineData.getMany(1000)),
                    groupBy: 'day'
                }]
            }
        ];
    },

    // The same milestones, right to left or on a dark background.
    themed: function (userCls) {
        var me = this;

        return [{
            xtype: 'container',
            userCls: userCls,
            padding: 12,
            items: [{
                xtype: 'nc-timeline',
                store: me.store(MyApp.util.TimelineData.getMilestones(), 'ASC'),
                groupBy: 'month',
                align: 'alternate',
                listeners: {
                    itemselect: 'onItemSelect'
                }
            }, {
                xtype: 'nc-timeline',
                store: me.store(MyApp.util.TimelineData.getActivity().slice(0, 3)),
                listeners: {
                    itemselect: 'onItemSelect'
                }
            }]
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
