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

        this.lookup('gantt').applyTaskChanges(task, { duration: task.get('duration') + 10 });
    },

    onToggleReadOnly: function () {
        var gantt = this.lookup('gantt');

        gantt.setReadOnly(!gantt.getReadOnly());
        this.lookup('info').setHtml('The chart is ' + (gantt.getReadOnly() ? 'read only: nothing can be dragged or edited.' : 'editable.'));
    },

    onToggleSnap: function () {
        var gantt = this.lookup('gantt');

        gantt.setSnapToDay(!gantt.getSnapToDay());
        this.lookup('info').setHtml('Snap to working days: ' + (gantt.getSnapToDay() ? 'on' : 'off') + '.');
    },

    // A rule of the demo, to show beforetaskchange: nothing of the first phase can change.
    onToggleLock: function () {
        this.lockFirstPhase = !this.lockFirstPhase;
        this.lookup('info').setHtml('The first phase is ' + (this.lockFirstPhase ? 'locked: a change to its tasks is cancelled.' : 'free.'));
    },

    onClearConstraint: function () {
        var gantt = this.lookup('gantt'),
            task = gantt.getSelectedTask();

        if (task) {
            gantt.clearTaskConstraint(task);
        }
        else {
            this.lookup('info').setHtml('Select a task first.');
        }
    },

    // ---------------------------------------------------------------------------------------
    // Links

    onAddPredecessor: function () {
        var gantt = this.lookup('gantt'),
            task = gantt.getSelectedTask();

        if (task) {
            gantt.startLinkFrom(task, 'predecessor');
        }
        else {
            this.lookup('info').setHtml('Select a task first.');
        }
    },

    // The second link of a loop: from the task that follows the selected one back to it.
    onTryLoop: function () {
        var gantt = this.lookup('gantt'),
            task = gantt.getSelectedTask(),
            id = task ? String(task.getId()) : null,
            index = task ? gantt.getDependencyStore().findBy(function (record) {
                return String(record.get('from')) === id;
            }) : -1,
            link;

        if (index > -1) {
            link = gantt.getDependencyStore().getAt(index);
            gantt.addDependency(link.get('to'), task);
        }
        else {
            this.lookup('info').setHtml('Select a task that has a link going out of it first.');
        }
    },

    onEditLag: function () {
        var gantt = this.lookup('gantt'),
            link = gantt.getSelectedDependency();

        if (link) {
            gantt.editDependencyLag(link);
        }
        else {
            this.lookup('info').setHtml('Click a link first.');
        }
    },

    onDeleteLink: function () {
        var gantt = this.lookup('gantt'),
            link = gantt.getSelectedDependency();

        if (link) {
            gantt.removeDependency(link);
        }
        else {
            this.lookup('info').setHtml('Click a link first.');
        }
    },

    onToggleLinkRule: function () {
        this.noLinksIntoFirst = !this.noLinksIntoFirst;
        this.lookup('info').setHtml('Links into the first phase are ' + (this.noLinksIntoFirst ? 'cancelled in beforedependencyadd.' : 'allowed.'));
    },

    // A rule of the demo: a link to a task of the first phase is cancelled.
    onBeforeDependencyAdd: function (gantt, from, to, data) {
        var node = to,
            first = gantt.getTaskStore().getRoot().firstChild;

        while (node.parentNode && !node.parentNode.isRoot()) {
            node = node.parentNode;
        }

        MyApp.view.demo.EventLog.log('beforedependencyadd', [gantt, from.get('name') + ' > ' + to.get('name')]);

        if (this.noLinksIntoFirst && node === first) {
            this.lookup('info').setHtml('The link was cancelled in <b>beforedependencyadd</b>: no links into the first phase.');

            return false;
        }
    },

    logDependency: function (name, gantt, link, changes) {
        var store = gantt.getTaskStore(),
            from = store.getNodeById(link.get('from')),
            to = store.getNodeById(link.get('to'));

        MyApp.view.demo.EventLog.log(name, [gantt, (from ? from.get('name') : '?') + ' > ' +
            (to ? to.get('name') : '?') + ', lag ' + link.get('lag') + (changes ? ' ' + Ext.encode(changes) : '')]);
    },

    onDependencyAdd: function (gantt, link) {
        this.logDependency('dependencyadd', gantt, link);
    },

    onDependencyRemove: function (gantt, link) {
        this.logDependency('dependencyremove', gantt, link);
    },

    onDependencyChange: function (gantt, link, changes) {
        this.logDependency('dependencychange', gantt, link, changes);
    },

    onDependencyReject: function (gantt, from, to, message) {
        MyApp.view.demo.EventLog.log('dependencyreject', [gantt, message]);
    },

    onDependencySelect: function (gantt, link) {
        MyApp.view.demo.EventLog.log('dependencyselect', [gantt, link ? 'a link' : '(none)']);
    },

    // ---------------------------------------------------------------------------------------
    // Changes of the tasks

    onBeforeTaskChange: function (gantt, task, changes) {
        var node = task,
            first = gantt.getTaskStore().getRoot().firstChild;

        while (node.parentNode && !node.parentNode.isRoot()) {
            node = node.parentNode;
        }

        if (this.lockFirstPhase && node === first) {
            MyApp.view.demo.EventLog.log('beforetaskchange', [gantt, task.get('name') + ': cancelled (the first phase is locked)']);
            this.lookup('info').setHtml('The first phase is locked: the change was cancelled in <b>beforetaskchange</b>.');

            return false;
        }

        MyApp.view.demo.EventLog.log('beforetaskchange', [gantt, task.get('name') + ' ' + Ext.encode(changes)]);
    },

    onTaskChange: function (gantt, task, changes) {
        MyApp.view.demo.EventLog.log('taskchange', [gantt, task.get('name') + ': now ' +
            Ext.Date.format(task.get('start'), 'M j') + ' to ' + Ext.Date.format(task.get('end'), 'M j') + ', ' +
            task.get('duration') + ' days, ' + Math.round(task.get('percentDone')) + '%']);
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
