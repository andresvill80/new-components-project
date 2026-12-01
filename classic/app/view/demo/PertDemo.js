/**
 * Demo page of NC.pert.PertChart (Classic). The Modern app has the same sections so both toolkits
 * can be compared side by side: the textbook project of the scheduling core, a project of 58 tasks
 * with a tree where a duration can be edited, and a loop that is added on purpose.
 */
Ext.define('MyApp.view.demo.PertDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-pert',

    requires: [
        'Ext.button.Button',
        'Ext.form.field.Number',
        'Ext.grid.column.Boolean',
        'Ext.grid.plugin.CellEditing',
        'Ext.toolbar.Toolbar',
        'Ext.tree.Panel',
        'NC.pert.PertChart',
        'NC.schedule.Fixtures',

        'MyApp.view.demo.PertDemoController'
    ],

    controller: 'pertdemo',

    title: 'PERT Chart',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        // The projects are made once: both charts and the tree use the same stores.
        me.textbook = NC.schedule.Fixtures.createProject(NC.schedule.Fixtures.get('textbook'));
        me.big = NC.schedule.Fixtures.createProject(NC.schedule.Fixtures.generateStreams(4, 14, 5));

        me.items = [
            me.section('The textbook project (a loop can be added on purpose)', me.textbookChart()),
            me.section('A project of 58 tasks: edit a duration and watch the critical path', me.bigChart())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'pert-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'pert-demo-hint',
            html: text
        };
    },

    chart: function (reference, project, config) {
        return Ext.apply({
            xtype: 'nc-pertchart',
            reference: reference,
            cls: 'pert-demo-chart',
            taskStore: project.taskStore,
            dependencyStore: project.dependencyStore,
            projectStart: '2026-01-05',
            listeners: {
                taskselect: 'onTaskSelect',
                layoutchange: 'onLayoutChange'
            }
        }, config);
    },

    textbookChart: function () {
        var me = this;

        return [
            me.hint('Each box has the early start, the duration and the early finish on top, the name ' +
                'in the middle, and the late start, the slack and the late finish below. The critical ' +
                'path is red. Drag the background to pan, turn the wheel to zoom, hover a box to ' +
                'highlight its neighbors, click it to select it. With the chart focused, the arrows ' +
                'move the selection, + and - zoom, and 0 fits.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Fit',
                    handler: 'onFit'
                }, {
                    text: 'Zoom in',
                    handler: 'onZoomIn'
                }, {
                    text: 'Zoom out',
                    handler: 'onZoomOut'
                }, {
                    text: 'Save as image',
                    handler: 'onExport'
                }, '-', {
                    text: 'Add a loop',
                    handler: 'onAddLoop'
                }, {
                    text: 'Remove the loop',
                    handler: 'onRemoveLoop'
                }]
            },
            me.chart('textbook', me.textbook, { height: 360 }),
            {
                xtype: 'component',
                reference: 'info',
                padding: '8 0',
                html: 'Click a task.'
            }
        ];
    },

    bigChart: function () {
        var me = this;

        return [
            me.hint('The tree on the left is the list of tasks. Click a number of days and type another: ' +
                'the schedule is calculated again and the chart is drawn again, with the new critical ' +
                'path. The chart has 16 columns: turn the wheel to zoom in and drag to move. Zoom out far enough and the texts are hidden.'),
            {
                xtype: 'container',
                height: 480,
                layout: {
                    type: 'hbox',
                    align: 'stretch'
                },
                items: [{
                    xtype: 'treepanel',
                    reference: 'bigTree',
                    width: 360,
                    margin: '0 8 0 0',
                    rootVisible: false,
                    store: me.big.taskStore,
                    plugins: [{
                        ptype: 'cellediting',
                        clicksToEdit: 1
                    }],
                    columns: [
                        { xtype: 'treecolumn', text: 'Task', dataIndex: 'name', flex: 1 },
                        {
                            text: 'Days',
                            dataIndex: 'duration',
                            width: 70,
                            editor: { xtype: 'numberfield', allowDecimals: false, minValue: 0, allowBlank: false }
                        },
                        { text: 'Slack', dataIndex: 'totalSlack', width: 70 },
                        { xtype: 'booleancolumn', text: 'Critical', dataIndex: 'critical', trueText: 'critical', falseText: '', width: 80 }
                    ]
                }, me.chart('big', me.big, { flex: 1, nodeWidth: 120, nodeHeight: 60, layerGap: 30, rowGap: 12 })]
            },
            {
                xtype: 'component',
                reference: 'bigInfo',
                padding: '8 0',
                html: 'Click a task.'
            }
        ];
    }
});
