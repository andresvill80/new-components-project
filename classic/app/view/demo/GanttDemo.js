/**
 * Demo page of NC.gantt.Gantt (Classic). The Modern app has the same sections so both toolkits can be
 * compared side by side: a project of 155 tasks with three levels of summaries, the same project in the
 * PERT chart (both use the same stores, so a change shows in both), and a Gantt of a thousand tasks.
 */
Ext.define('MyApp.view.demo.GanttDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-gantt',

    requires: [
        'Ext.button.Button',
        'Ext.toolbar.Toolbar',
        'NC.gantt.Gantt',
        'NC.pert.PertChart',
        'NC.schedule.Fixtures',

        'MyApp.view.demo.GanttDemoController'
    ],

    controller: 'ganttdemo',

    title: 'Gantt Chart',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        // One project, used by the Gantt and by the PERT chart.
        me.fixture = NC.schedule.Fixtures.generateWbs(5, 5, 5, 4);
        me.project = NC.schedule.Fixtures.createProject(me.fixture);

        me.items = [
            me.section('A project of 155 tasks: 5 phases, 25 groups, 125 tasks', me.gantt()),
            me.section('The same project in the PERT chart', me.pert()),
            me.section('A thousand tasks', me.big())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'gantt-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'gantt-demo-hint',
            html: text
        };
    },

    holidays: ['2026-02-16', '2026-04-03'],

    gantt: function () {
        var me = this;

        return [
            me.hint('The tree on the left and the bars on the right have the same rows and scroll together. ' +
                'Open a phase or a group with its arrow: a link to a task that is hidden goes to its group. ' +
                'Drag the background of the timeline to move, or use the wheel (Shift and the wheel go ' +
                'sideways, Ctrl and the wheel zoom). The critical path is red, the weekends and two ' +
                'holidays are shaded, and the red line is today. ' +
                '<b>Editing:</b> drag a bar to move it (it gets a "start no earlier than" constraint), drag ' +
                'the right end of a bar to change its days, and drag the little triangle under a bar to ' +
                'set its progress (Esc gives the drag up). Double click a name, a start, the days or the ' +
                '% done in the tree to edit them; an empty start takes the constraint away. The PERT chart ' +
                'below follows every change. <b>Links:</b> select or point at a bar and drag from the ' +
                'circle at its end to another bar (green: it can be made, red: it would make a loop, or the ' +
                'link is there already, or it goes to a summary). Click a link to select it: Delete removes ' +
                'it, a double click or the right click menu changes its lag. Right click a row of the tree ' +
                'for "Add predecessor...".'),
            {
                xtype: 'toolbar',
                enableOverflow: true,
                items: [{
                    text: 'Zoom out',
                    handler: 'onZoomOut'
                }, {
                    text: 'Zoom in',
                    handler: 'onZoomIn'
                }, {
                    text: 'Day',
                    level: 'day',
                    handler: 'onZoom'
                }, {
                    text: 'Week',
                    level: 'week',
                    handler: 'onZoom'
                }, {
                    text: 'Month',
                    level: 'month',
                    handler: 'onZoom'
                }, {
                    text: 'Quarter',
                    level: 'quarter',
                    handler: 'onZoom'
                }, '-', {
                    text: 'Fit project',
                    handler: 'onFit'
                }, {
                    text: 'Today',
                    handler: 'onToday'
                }, {
                    text: 'Go to the selected task',
                    handler: 'onToSelected'
                }, '-', {
                    text: 'Critical path on / off',
                    handler: 'onToggleCritical'
                }, {
                    text: 'Today line on / off',
                    handler: 'onToggleToday'
                }, {
                    text: 'Non-working days on / off',
                    handler: 'onToggleNonWorking'
                }, {
                    text: 'Names on / off',
                    handler: 'onToggleLabels'
                }, '-', {
                    text: 'Make the selected task 10 days longer',
                    handler: 'onLonger'
                }]
            },
            {
                xtype: 'toolbar',
                enableOverflow: true,
                items: [{
                    text: 'Read only on / off',
                    handler: 'onToggleReadOnly'
                }, {
                    text: 'Snap to working days on / off',
                    handler: 'onToggleSnap'
                }, {
                    text: 'Lock the first phase on / off',
                    handler: 'onToggleLock'
                }, {
                    text: 'Clear the constraint of the selected task',
                    handler: 'onClearConstraint'
                }, '-', {
                    text: 'Add a predecessor to the selected task',
                    handler: 'onAddPredecessor'
                }, {
                    text: 'Try to make a loop with the selected task',
                    handler: 'onTryLoop'
                }, {
                    text: 'Edit the lag of the selected link',
                    handler: 'onEditLag'
                }, {
                    text: 'Delete the selected link',
                    handler: 'onDeleteLink'
                }, {
                    text: 'No links into the first phase on / off',
                    handler: 'onToggleLinkRule'
                }]
            },
            {
                xtype: 'component',
                reference: 'summary',
                padding: '8 0 0 0',
                html: ''
            },
            {
                xtype: 'component',
                reference: 'info',
                padding: '0 0 8 0',
                html: 'Click a task.'
            },
            {
                xtype: 'nc-gantt',
                reference: 'gantt',
                height: 520,
                taskStore: me.project.taskStore,
                dependencyStore: me.project.dependencyStore,
                projectStart: me.fixture.projectStart,
                calendar: { holidays: me.holidays },
                zoomLevel: 'week',
                listeners: {
                    taskselect: 'onTaskSelect',
                    schedulechange: 'onSchedule',
                    zoomchange: 'onZoomChange',
                    beforetaskchange: 'onBeforeTaskChange',
                    taskchange: 'onTaskChange',
                    beforedependencyadd: 'onBeforeDependencyAdd',
                    dependencyadd: 'onDependencyAdd',
                    dependencyremove: 'onDependencyRemove',
                    dependencychange: 'onDependencyChange',
                    dependencyreject: 'onDependencyReject',
                    dependencyselect: 'onDependencySelect'
                }
            }
        ];
    },

    pert: function () {
        var me = this;

        return [
            me.hint('The PERT chart of the phases that are open, on the same stores as the Gantt chart. ' +
                'Select a task above and press "Make the selected task 10 days longer": both charts change.'),
            {
                xtype: 'nc-pertchart',
                height: 340,
                taskStore: me.project.taskStore,
                dependencyStore: me.project.dependencyStore,
                projectStart: me.fixture.projectStart,
                calendar: { holidays: me.holidays }
            }
        ];
    },

    big: function () {
        var me = this;

        return [
            me.hint('Makes a project of 1,000 tasks in 10 phases of 10 groups, and its Gantt chart. Only the ' +
                'rows and the dates that are in view are drawn, so it keeps up.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Make the Gantt chart of 1,000 tasks',
                    handler: 'onBuildBig'
                }]
            },
            {
                xtype: 'component',
                reference: 'bigSummary',
                padding: '8 0 0 0',
                html: ''
            },
            {
                xtype: 'component',
                reference: 'bigInfo',
                padding: '0 0 8 0',
                html: 'Press the button.'
            },
            {
                xtype: 'container',
                reference: 'big'
            }
        ];
    }
});
