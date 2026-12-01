/**
 * Checks the scheduling classes: the calendar, every fixture of {@link NC.schedule.Fixtures}
 * against the answers that were worked out by hand, that the results are written to the records
 * (and that they are not marked as modified), that a loop writes nothing, and the speed with a
 * big project. It has no user interface: it returns what it found, so any page can show it.
 *
 *     var report = NC.schedule.SelfTest.run();
 *
 *     report.ok;         // true if everything passed
 *     report.results;    // [{ group, name, expected, actual, ok }]
 *
 * It uses only core classes, so it gives the same result in Classic and Modern.
 */
Ext.define('NC.schedule.SelfTest', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.Object',
        'NC.schedule.Calendar',
        'NC.schedule.Fixtures',
        'NC.schedule.Scheduler'
    ],

    /**
     * @property {Number} maxMilliseconds
     * The time that the big project may take to be scheduled.
     */
    maxMilliseconds: 1000,

    /**
     * Runs the checks.
     * @param {Object} [options]
     * @param {Boolean} [options.performance=true] `false` to skip the big project.
     * @return {Object} `{ ok, total, passed, failed, elapsed, results, performance }`. `results` has
     * `{ group, name, expected, actual, ok }` for every check, as text. `performance` is
     * `{ tasks, links, buildMs, scheduleMs }`, or `null`.
     */
    run: function (options) {
        var me = this,
            started = Ext.now(),
            opts = options || {},
            results = [],
            report;

        me.testCalendar(results);

        Ext.Array.each(NC.schedule.Fixtures.getAll(), function (fixture) {
            me.testFixture(fixture, results);
        });

        me.testWriting(results);

        report = {
            performance: opts.performance === false ? null : me.testPerformance(results)
        };

        report.results = results;
        report.total = results.length;
        report.failed = Ext.Array.filter(results, function (result) {
            return !result.ok;
        }).length;
        report.passed = report.total - report.failed;
        report.ok = report.failed === 0;
        report.elapsed = Ext.now() - started;

        return report;
    },

    // Compares two values as text and adds the result.
    check: function (results, group, name, actual, expected) {
        var a = this.text(actual),
            e = this.text(expected);

        results.push({ group: group, name: name, expected: e, actual: a, ok: a === e });
    },

    text: function (value) {
        if (Ext.isDate(value)) {
            return Ext.Date.format(value, 'Y-m-d');
        }

        if (Ext.isArray(value)) {
            return Ext.Array.map(value, this.text, this).join(', ');
        }

        return value === null || value === undefined ? 'null' : String(value);
    },

    date: function (text) {
        return Ext.Date.parse(text, 'Y-m-d');
    },

    // ---------------------------------------------------------------------------------------

    testCalendar: function (results) {
        var me = this,
            group = 'Calendar',
            plain = Ext.create('NC.schedule.Calendar'),
            holiday = Ext.create('NC.schedule.Calendar', { holidays: ['2026-01-14'] }),
            custom = Ext.create('NC.schedule.Calendar', { workingDays: [0, 1, 2, 3, 4] }),
            d = me.date;

        // January 2026: the 9th is a Friday, the 10th a Saturday, the 11th a Sunday, the 12th a Monday.
        me.check(results, group, 'Friday is a working day', plain.isWorkingDay(d('2026-01-09')), true);
        me.check(results, group, 'Saturday is not', plain.isWorkingDay(d('2026-01-10')), false);
        me.check(results, group, 'Sunday is not', plain.isWorkingDay(d('2026-01-11')), false);
        me.check(results, group, 'A holiday is not', holiday.isWorkingDay(d('2026-01-14')), false);
        me.check(results, group, 'The day after the holiday is', holiday.isWorkingDay(d('2026-01-15')), true);
        me.check(results, group, 'nextWorkingDay of a Saturday', plain.nextWorkingDay(d('2026-01-10')), '2026-01-12');
        me.check(results, group, 'nextWorkingDay of a working day is the same day', plain.nextWorkingDay(d('2026-01-12')), '2026-01-12');
        me.check(results, group, 'nextWorkingDay of a holiday', holiday.nextWorkingDay(d('2026-01-14')), '2026-01-15');
        me.check(results, group, 'previousWorkingDay of a Sunday', plain.previousWorkingDay(d('2026-01-11')), '2026-01-09');
        me.check(results, group, 'addWorkingDays: Friday + 1', plain.addWorkingDays(d('2026-01-09'), 1), '2026-01-12');
        me.check(results, group, 'addWorkingDays: Saturday + 0', plain.addWorkingDays(d('2026-01-10'), 0), '2026-01-12');
        me.check(results, group, 'addWorkingDays: Saturday + 1', plain.addWorkingDays(d('2026-01-10'), 1), '2026-01-13');
        me.check(results, group, 'addWorkingDays: Monday - 1', plain.addWorkingDays(d('2026-01-12'), -1), '2026-01-09');
        me.check(results, group, 'addWorkingDays: Monday + 2 over a holiday', holiday.addWorkingDays(d('2026-01-12'), 2), '2026-01-15');
        me.check(results, group, 'addWorkingDays: Monday + 10', plain.addWorkingDays(d('2026-01-12'), 10), '2026-01-26');
        me.check(results, group, 'workingDaysBetween: Friday to Monday', plain.workingDaysBetween(d('2026-01-09'), d('2026-01-12')), 1);
        me.check(results, group, 'workingDaysBetween: the same day', plain.workingDaysBetween(d('2026-01-12'), d('2026-01-12')), 0);
        me.check(results, group, 'workingDaysBetween with a holiday', holiday.workingDaysBetween(d('2026-01-09'), d('2026-01-16')), 4);
        me.check(results, group, 'workingDaysBetween backwards is negative', holiday.workingDaysBetween(d('2026-01-16'), d('2026-01-09')), -4);
        me.check(results, group, 'getWorkingDays skips the weekend',
            Ext.Array.map(plain.getWorkingDays(d('2026-01-09'), 3), function (day) {
                return me.text(day);
            }), ['2026-01-09', '2026-01-12', '2026-01-13']);
        me.check(results, group, 'A week of Sunday to Thursday: Friday is not worked', custom.isWorkingDay(d('2026-01-09')), false);
        me.check(results, group, 'A week of Sunday to Thursday: Sunday is', custom.isWorkingDay(d('2026-01-11')), true);
        me.check(results, group, 'A date is not changed', (function () {
            var date = d('2026-01-10');

            plain.addWorkingDays(date, 3);

            return me.text(date);
        }()), '2026-01-10');
    },

    // ---------------------------------------------------------------------------------------

    testFixture: function (fixture, results) {
        var me = this,
            group = fixture.title,
            expect = fixture.expect,
            project = NC.schedule.Fixtures.createProject(fixture),
            result = NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, project.options),
            types;

        me.check(results, group, 'Scheduled with no errors', result.ok, expect.ok);

        if (!expect.ok) {
            types = Ext.Array.sort(Ext.Array.unique(Ext.Array.pluck(result.errors, 'type')));

            me.check(results, group, 'The errors', types, expect.errorTypes);

            if (expect.cycleIds) {
                me.check(results, group, 'The loop names its tasks',
                    Ext.Array.sort(Ext.Array.unique(Ext.Array.pluck(result.errors, 'ids')[0])), expect.cycleIds);
            }

            me.check(results, group, 'Nothing was written', me.countWritten(project.taskStore), 0);

            return;
        }

        me.check(results, group, 'Project start', result.projectStart, expect.projectStart);
        me.check(results, group, 'Project finish', result.projectFinish, expect.projectFinish);
        me.check(results, group, 'Duration in working days', result.duration, expect.duration);
        me.check(results, group, 'Critical path', result.criticalPath, expect.criticalPath);

        Ext.Object.each(expect.tasks, function (id, answer) {
            me.check(results, group, 'Task ' + id + ': start, end, late start, late finish, slack, critical',
                me.describe(result.tasks[id]), me.describe({
                    start: answer[0],
                    end: answer[1],
                    lateStart: answer[2],
                    lateFinish: answer[3],
                    totalSlack: answer[4],
                    critical: answer[5]
                }));
        });

        if (expect.percentDone) {
            Ext.Object.each(expect.percentDone, function (id, value) {
                me.check(results, group, 'Task ' + id + ': percent done', result.tasks[id].percentDone, value);
            });
        }

        if (expect.durations) {
            Ext.Object.each(expect.durations, function (id, value) {
                me.check(results, group, 'Task ' + id + ': duration of the summary', result.tasks[id].duration, value);
                me.check(results, group, 'Task ' + id + ': duration written to the record',
                    project.taskStore.getNodeById(id).get('duration'), value);
            });
        }

        me.check(results, group, 'The records have what the result says', me.compareRecords(project.taskStore, result), 'same');
        me.check(results, group, 'No record is marked as modified', me.countModified(project.taskStore), 0);
        me.check(results, group, 'Scheduling again gives the same answer',
            me.describeAll(NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, project.options)),
            me.describeAll(result));
    },

    // The answer of a task as one line of text.
    describe: function (info) {
        var me = this;

        return me.text(info.start) + ' to ' + me.text(info.end) + ', late ' + me.text(info.lateStart) +
            ' to ' + me.text(info.lateFinish) + ', slack ' + info.totalSlack + ', ' +
            (info.critical ? 'critical' : 'not critical');
    },

    describeAll: function (result) {
        var me = this;

        return Ext.Array.map(result.order, function (key) {
            return key + ': ' + me.describe(result.tasks[key]);
        }).join(' | ');
    },

    // Does every task record have the dates the result says? Returns `'same'` or the first difference.
    compareRecords: function (taskStore, result) {
        var me = this,
            difference = 'same';

        taskStore.getRoot().cascade(function (node) {
            var info, expected, actual;

            if (node.isRoot() || difference !== 'same') {
                return;
            }

            info = result.tasks[String(node.getId())];
            expected = me.describe(info);
            actual = me.describe({
                start: node.get('start'),
                end: node.get('end'),
                lateStart: node.get('lateStart'),
                lateFinish: node.get('lateFinish'),
                totalSlack: node.get('totalSlack'),
                critical: node.get('critical')
            });

            if (actual !== expected) {
                difference = node.getId() + ': ' + actual + ' (result: ' + expected + ')';
            }
            else if (me.text(node.get('earlyStart')) !== me.text(info.start) ||
                me.text(node.get('earlyFinish')) !== me.text(info.end)) {
                difference = node.getId() + ': earlyStart or earlyFinish is not start or end';
            }
        });

        return difference;
    },

    // Records that have a calculated date.
    countWritten: function (taskStore) {
        var count = 0;

        taskStore.getRoot().cascade(function (node) {
            if (!node.isRoot() && node.get('start')) {
                count++;
            }
        });

        return count;
    },

    // Records the store says were changed.
    countModified: function (taskStore) {
        var count = 0;

        taskStore.getRoot().cascade(function (node) {
            if (!node.isRoot() && (node.dirty || !Ext.Object.isEmpty(node.modified))) {
                count++;
            }
        });

        return count;
    },

    // ---------------------------------------------------------------------------------------

    testWriting: function (results) {
        var me = this,
            group = 'Writing the results',
            fixture = NC.schedule.Fixtures.get('textbook'),
            project = NC.schedule.Fixtures.createProject(fixture),
            options = Ext.apply({ write: false }, project.options),
            result = NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, options),
            updates = 0,
            listener;

        me.check(results, group, 'With write: false nothing is written', me.countWritten(project.taskStore), 0);
        me.check(results, group, 'With write: false the result is there', result.projectFinish, '2026-01-22');

        // One batch: the store tells its listeners about the start and the end of the update.
        listener = project.taskStore.on({
            beginupdate: function () {
                updates++;
            },
            destroyable: true
        });

        NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, project.options);
        Ext.destroy(listener);

        me.check(results, group, 'The records are written inside one update of the store', updates >= 1, true);
        me.check(results, group, 'With silent: true no event is fired', (function () {
            var other = NC.schedule.Fixtures.createProject(fixture),
                fired = 0,
                handle = other.taskStore.on({
                    update: function () {
                        fired++;
                    },
                    destroyable: true
                });

            NC.schedule.Scheduler.schedule(other.taskStore, other.dependencyStore,
                Ext.apply({ silent: true }, other.options));
            Ext.destroy(handle);

            return fired;
        }()), 0);
    },

    // ---------------------------------------------------------------------------------------

    testPerformance: function (results) {
        var me = this,
            group = 'A big project',
            fixture = NC.schedule.Fixtures.generate(2000, 3000, 7),
            buildStarted = Ext.now(),
            project = NC.schedule.Fixtures.createProject(fixture),
            buildMs = Ext.now() - buildStarted,
            scheduleStarted = Ext.now(),
            result = NC.schedule.Scheduler.schedule(project.taskStore, project.dependencyStore, project.options),
            scheduleMs = Ext.now() - scheduleStarted,
            bad = 0,
            critical = 0,
            latest = 0;

        me.check(results, group, fixture.tasks.length + ' tasks and ' + fixture.dependencies.length + ' links are scheduled with no errors',
            result.ok, true);
        me.check(results, group, 'Scheduling takes less than ' + me.maxMilliseconds + ' ms (took ' + scheduleMs + ' ms)',
            scheduleMs < me.maxMilliseconds, true);

        if (result.ok) {
            // Does the answer hold? Every task starts after what it follows, and nothing has less than 0 slack.
            Ext.Array.each(fixture.dependencies, function (link) {
                var from = result.tasks[link.from],
                    to = result.tasks[link.to];

                if (to.esIndex < from.efIndex + link.lag) {
                    bad++;
                }
            });

            Ext.Object.each(result.tasks, function (key, info) {
                if (info.totalSlack < 0 || info.lfIndex > result.duration) {
                    bad++;
                }

                if (info.critical) {
                    critical++;
                }

                latest = Math.max(latest, info.efIndex);
            });

            me.check(results, group, 'Every task starts after the tasks it follows, and none has negative slack', bad, 0);
            me.check(results, group, 'The project takes as long as the latest task', result.duration, latest);
            me.check(results, group, 'There is a critical path', critical > 0 && result.criticalPath.length === critical, true);
        }

        return {
            tasks: fixture.tasks.length,
            links: fixture.dependencies.length,
            buildMs: buildMs,
            scheduleMs: scheduleMs
        };
    }
});
