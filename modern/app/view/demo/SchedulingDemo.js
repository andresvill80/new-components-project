/**
 * Demo page of the scheduling core (NC.schedule.*, Modern). There is no component to show: this
 * page runs the self test, lets you load each fixture project into a tree to see the calculated
 * dates and slack, and times the scheduler with big projects. The Classic app has the same page, and
 * both must give the same numbers.
 */
Ext.define('MyApp.view.demo.SchedulingDemo', {
    extend: 'Ext.Panel',
    xtype: 'demo-scheduling',

    requires: [
        'Ext.Button',
        'Ext.Toolbar',
        'Ext.grid.Tree',
        'Ext.grid.column.Boolean',
        'Ext.grid.column.Date',
        'NC.schedule.Fixtures',
        'NC.schedule.TaskStore',

        'MyApp.view.demo.SchedulingDemoController'
    ],

    controller: 'schedulingdemo',

    title: 'Scheduling core',
    scrollable: true,
    bodyPadding: 16,

    listeners: {
        painted: {
            fn: 'onRunSelfTest',
            single: true
        }
    },

    initialize: function () {
        var me = this;

        me.callParent();

        me.add([
            me.section('The self test', me.selfTest()),
            me.section('A fixture project', me.fixtures()),
            me.section('The speed', me.speed())
        ]);
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'scheduling-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'scheduling-demo-hint',
            html: text
        };
    },

    selfTest: function () {
        var me = this;

        return [
            me.hint('Every fixture project has answers that were worked out by hand. The test also ' +
                'checks the calendar, that the records get the results, and the speed.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Run the self test',
                    handler: 'onRunSelfTest'
                }, {
                    text: 'Show only the failures / all',
                    handler: 'onToggleFailures'
                }]
            },
            {
                xtype: 'component',
                reference: 'summary',
                padding: '8 0',
                html: ''
            },
            {
                xtype: 'component',
                reference: 'results',
                scrollable: 'x',
                html: ''
            }
        ];
    },

    fixtures: function () {
        var me = this;

        return [
            me.hint('Choose a project. The tree shows what the scheduler wrote: the start and the end, ' +
                'the late start and the late finish, the slack in working days, and which tasks are critical.'),
            {
                xtype: 'toolbar',
                scrollable: 'x',
                items: Ext.Array.map(NC.schedule.Fixtures.keys, function (key) {
                    return {
                        text: NC.schedule.Fixtures.get(key).title,
                        fixtureKey: key,
                        handler: 'onFixture'
                    };
                })
            },
            {
                xtype: 'component',
                reference: 'fixture',
                padding: '8 0',
                html: 'Choose a project.'
            },
            {
                xtype: 'tree',
                reference: 'tree',
                height: 320,
                rootVisible: false,
                store: Ext.create('NC.schedule.TaskStore'),
                columns: [
                    { xtype: 'treecolumn', text: 'Task', dataIndex: 'name', flex: 1, minWidth: 160 },
                    { text: 'Days', dataIndex: 'duration', width: 70 },
                    { xtype: 'datecolumn', text: 'Start', dataIndex: 'start', format: 'Y-m-d', width: 110 },
                    { xtype: 'datecolumn', text: 'End', dataIndex: 'end', format: 'Y-m-d', width: 110 },
                    { xtype: 'datecolumn', text: 'Late start', dataIndex: 'lateStart', format: 'Y-m-d', width: 110 },
                    { xtype: 'datecolumn', text: 'Late finish', dataIndex: 'lateFinish', format: 'Y-m-d', width: 110 },
                    { text: 'Slack', dataIndex: 'totalSlack', width: 70 },
                    { xtype: 'booleancolumn', text: 'Critical', dataIndex: 'critical', trueText: 'critical', falseText: '', width: 90 },
                    { text: '% done', dataIndex: 'percentDone', width: 80 }
                ]
            }
        ];
    },

    speed: function () {
        var me = this;

        return [
            me.hint('Makes a project with the number of tasks and links, with durations from 1 to 10 ' +
                'days and links that always go forward, and schedules it. Making the records takes ' +
                'longer than scheduling them.'),
            {
                xtype: 'toolbar',
                scrollable: 'x',
                items: [{
                    text: '500 tasks, 750 links',
                    tasks: 500,
                    links: 750,
                    handler: 'onPerformance'
                }, {
                    text: '2,000 tasks, 3,000 links',
                    tasks: 2000,
                    links: 3000,
                    handler: 'onPerformance'
                }, {
                    text: '10,000 tasks, 15,000 links',
                    tasks: 10000,
                    links: 15000,
                    handler: 'onPerformance'
                }]
            },
            {
                xtype: 'component',
                reference: 'performance',
                padding: '8 0',
                html: 'Press a button.'
            }
        ];
    }
});
