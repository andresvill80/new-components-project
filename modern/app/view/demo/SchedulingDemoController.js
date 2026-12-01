/**
 * Handlers of the scheduling demo: run the self test and show what it found, load a fixture into
 * the tree and schedule it, and time the scheduler with big generated projects.
 */
Ext.define('MyApp.view.demo.SchedulingDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.schedulingdemo',

    requires: [
        'Ext.Date',
        'Ext.String',
        'NC.schedule.DependencyStore',
        'NC.schedule.Fixtures',
        'NC.schedule.Scheduler',
        'NC.schedule.SelfTest'
    ],

    onlyFailures: false,

    // ---------------------------------------------------------------------------------------
    // The self test

    onRunSelfTest: function () {
        this.report = NC.schedule.SelfTest.run();
        this.showReport();
    },

    onToggleFailures: function () {
        this.onlyFailures = !this.onlyFailures;
        this.showReport();
    },

    showReport: function () {
        var me = this,
            report = me.report,
            perf = report.performance,
            encode = Ext.String.htmlEncode,
            rows = Ext.Array.filter(report.results, function (result) {
                return !me.onlyFailures || !result.ok;
            });

        me.lookup('summary').setHtml(
            '<div class="scheduling-demo-' + (report.ok ? 'ok' : 'bad') + '">' +
                (report.ok
                    ? 'All ' + report.total + ' checks passed'
                    : report.failed + ' of ' + report.total + ' checks failed') +
                ' (' + report.elapsed + ' ms).</div>' +
            (perf
                ? '<div>A project of ' + perf.tasks + ' tasks and ' + perf.links + ' links: made in ' +
                    perf.buildMs + ' ms, scheduled in <b>' + perf.scheduleMs + ' ms</b>.</div>'
                : ''));

        me.lookup('results').setHtml('<table class="scheduling-demo-table"><tr><th></th><th>Group</th>' +
            '<th>Check</th><th>Expected</th><th>Actual</th></tr>' +
            Ext.Array.map(rows, function (result) {
                return '<tr class="scheduling-demo-' + (result.ok ? 'pass' : 'fail') + '"><td>' +
                    (result.ok ? 'pass' : 'FAIL') + '</td><td>' + encode(result.group) + '</td><td>' +
                    encode(result.name) + '</td><td>' + encode(result.expected) + '</td><td>' +
                    encode(result.actual) + '</td></tr>';
            }).join('') + '</table>');
    },

    // ---------------------------------------------------------------------------------------
    // A fixture in the tree

    onFixture: function (button) {
        this.showFixture(button.fixtureKey);
    },

    showFixture: function (key) {
        var me = this,
            fixture = NC.schedule.Fixtures.get(key),
            tree = me.lookup('tree'),
            store = tree.getStore(),
            dependencies = Ext.create('NC.schedule.DependencyStore', { data: fixture.dependencies }),
            result, options;

        Ext.destroy(me.dependencies);
        me.dependencies = dependencies;

        store.loadTasks(fixture.tasks);

        options = {
            projectStart: fixture.projectStart,
            calendar: fixture.calendar
        };

        result = NC.schedule.Scheduler.schedule(store, dependencies, options);

        me.lookup('fixture').setHtml(me.describeFixture(fixture, dependencies, result));
        tree.expandAll();
    },

    describeFixture: function (fixture, dependencies, result) {
        var encode = Ext.String.htmlEncode,
            format = function (date) {
                return Ext.Date.format(date, 'D, M j Y');
            },
            links = dependencies.getRange();

        return '<div><b>' + encode(fixture.title) + '</b>. ' + encode(fixture.description) + '</div>' +
            (result.ok
                ? '<div>It starts on ' + format(result.projectStart) + ' and finishes on ' +
                    format(result.projectFinish) + ': ' + result.duration + ' working days. The critical path is ' +
                    encode(result.criticalPath.join(' > ')) + '.</div>'
                : '<div class="scheduling-demo-bad">It cannot be scheduled:</div><ul>' +
                    Ext.Array.map(result.errors, function (error) {
                        return '<li>' + encode(error.message) + '</li>';
                    }).join('') + '</ul>') +
            '<div>Links: ' + (links.length ? Ext.Array.map(links, function (link) {
                var lag = link.get('lag');

                return encode(link.get('from') + ' > ' + link.get('to') +
                    (link.get('type') !== 'FS' ? ' (' + link.get('type') + ')' : '') +
                    (lag ? ' (lag ' + lag + ')' : ''));
            }).join(', ') : 'none') + '</div>';
    },

    // ---------------------------------------------------------------------------------------
    // The speed

    onPerformance: function (button) {
        var me = this,
            tasks = button.tasks,
            links = button.links,
            output = me.lookup('performance');

        output.setHtml('Working on ' + tasks + ' tasks and ' + links + ' links...');

        // After the browser shows the message.
        Ext.defer(function () {
            var fixture = NC.schedule.Fixtures.generate(tasks, links, 7),
                built = Ext.now(),
                project = NC.schedule.Fixtures.createProject(fixture),
                scheduled = Ext.now(),
                result = NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, project.options),
                done = Ext.now();

            output.setHtml('<b>' + fixture.title + '</b>: the records were made in ' + (scheduled - built) +
                ' ms and scheduled in <b>' + (done - scheduled) + ' ms</b> (' + (result.ok
                    ? 'the project takes ' + result.duration + ' working days and ' + result.criticalPath.length +
                        ' tasks are critical'
                    : 'it has errors') + ').');

            Ext.destroy(project.taskStore, project.dependencyStore);
        }, 50);
    },

    destroy: function () {
        Ext.destroy(this.dependencies);
        this.callParent();
    }
});
