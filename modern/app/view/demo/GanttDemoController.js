/**
 * Handlers of the Gantt demo: the buttons of the toolbar (zoom, fit, today, what is shown), a change of
 * a duration that both the Gantt and the PERT chart follow, the text under the chart, and a Gantt with
 * a thousand tasks that is made when asked.
 */
Ext.define('MyApp.view.demo.GanttDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.ganttdemo',

    requires: [
        'Ext.Date',
        'Ext.String',
        'NC.schedule.Fixtures',
        'MyApp.view.demo.EventLog'
    ],

    // ---------------------------------------------------------------------------------------
    // The toolbar

    onZoomIn: function () {
        this.lookup('gantt').zoomIn();
    },

    onZoomOut: function () {
        this.lookup('gantt').zoomOut();
    },

    onZoom: function (button) {
        this.lookup('gantt').zoomTo(button.level);
    },

    onFit: function () {
        this.lookup('gantt').fitProject();
    },

    onToday: function () {
        this.lookup('gantt').scrollToDate(new Date(), true);
    },

    onToSelected: function () {
        var gantt = this.lookup('gantt'),
            task = gantt.getSelectedTask();

        if (task) {
            gantt.scrollToTask(task.getId());
        }
    },

    onToggleCritical: function () {
        var gantt = this.lookup('gantt');

        gantt.setShowCriticalPath(!gantt.getShowCriticalPath());
    },

    onToggleToday: function () {
        var gantt = this.lookup('gantt');

        gantt.setShowToday(!gantt.getShowToday());
    },

    onToggleNonWorking: function () {
        var gantt = this.lookup('gantt');

        gantt.setShowNonWorkingTime(!gantt.getShowNonWorkingTime());
    },

    onToggleLabels: function () {
        var gantt = this.lookup('gantt');

        gantt.setShowLabels(!gantt.getShowLabels());
    },

    // The Gantt and the PERT chart share the stores: both follow.
    onLonger: function () {
        var task = this.lookup('gantt').getSelectedTask();

        if (!task || task.hasChildNodes()) {
            this.lookup('info').setHtml('Select a task that has no subtasks first.');

            return;
        }

        task.set('duration', task.get('duration') + 10);
    },

    // ---------------------------------------------------------------------------------------
    // The events

    onTaskSelect: function (gantt, task) {
        var result = gantt.getScheduleResult(),
            numbers = task && result && result.tasks[String(task.getId())],
            info = this.lookup(gantt === this.lookup('gantt') ? 'info' : 'bigInfo'),
            format = function (date) {
                return Ext.Date.format(date, 'D, M j Y');
            };

        MyApp.view.demo.EventLog.log('taskselect', [gantt, task ? task.get('name') : '(none)']);

        info.setHtml(task && numbers
            ? '<b>' + Ext.String.htmlEncode(task.get('name')) + '</b>: ' + format(task.get('start')) + ' to ' +
                format(task.get('end')) + ', slack ' + numbers.totalSlack + (numbers.critical ? ', critical' : '') +
                (task.hasChildNodes() ? ' (a summary)' : '')
            : 'Click a task.');
    },

    onSchedule: function (gantt, result) {
        var info = this.lookup(gantt === this.lookup('gantt') ? 'summary' : 'bigSummary');

        if (info && result.ok) {
            info.setHtml('The project takes ' + result.duration + ' working days, until ' +
                Ext.Date.format(result.projectFinish, 'D, M j Y') + ', and ' + result.criticalPath.length +
                ' tasks are critical.');
        }
    },

    onZoomChange: function (gantt, level) {
        MyApp.view.demo.EventLog.log('zoomchange', [gantt, level]);
    },

    // ---------------------------------------------------------------------------------------
    // A thousand tasks

    onBuildBig: function () {
        var me = this,
            started = Ext.now(),
            fixture = NC.schedule.Fixtures.generateWbs(10, 10, 10, 9),
            container = me.lookup('big');

        Ext.destroy(me.bigProject && me.bigProject.taskStore, me.bigProject && me.bigProject.dependencyStore);
        container.removeAll(true);

        me.bigProject = NC.schedule.Fixtures.createProject(fixture);

        container.add({
            xtype: 'nc-gantt',
            reference: 'bigGantt',
            height: 460,
            taskStore: me.bigProject.taskStore,
            dependencyStore: me.bigProject.dependencyStore,
            projectStart: fixture.projectStart,
            zoomLevel: 'month',
            listeners: {
                taskselect: 'onTaskSelect',
                schedulechange: 'onSchedule'
            }
        });

        me.lookup('bigInfo').setHtml(fixture.title + ': the stores were made and the chart was started in ' +
            (Ext.now() - started) + ' ms. Scroll the tree or the timeline, open the phases and the groups, ' +
            'and zoom: it keeps up.');
    },

    destroy: function () {
        Ext.destroy(this.bigProject && this.bigProject.taskStore, this.bigProject && this.bigProject.dependencyStore);
        this.callParent();
    }
});
