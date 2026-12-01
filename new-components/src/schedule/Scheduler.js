/**
 * Schedules a project: from the durations, the links, the constraints and the calendar it works
 * out when every task can start and end, how much it can slip (slack) and which tasks are
 * critical. This is the critical path method (CPM).
 *
 *     var result = NC.schedule.Scheduler.schedule(taskStore, dependencyStore, {
 *         projectStart: '2026-01-05',
 *         calendar: { holidays: ['2026-01-14'] }
 *     });
 *
 *     result.projectFinish;   // a Date
 *     result.criticalPath;    // the ids of the critical tasks
 *     result.errors;          // problems, and then nothing was written
 *
 * ## How it works
 *
 * Everything is counted in whole working days from the project start (day `0`), and only at the end
 * is a day number turned into a date with the calendar. That is why holidays and weekends cost
 * nothing in the algorithm. A task has these day numbers:
 *
 * - `ES` (early start): the first day it can start, `max(0, the SNET date, EF of each predecessor
 *   + lag)`.
 * - `EF` (early finish): `ES + duration`. It is the day *after* the last day worked, so a task of
 *   3 days starting on day 0 has `EF` of 3 and a successor can start on day 3.
 * - `LF` (late finish): the last `EF` it can have without delaying the project: the project
 *   finish, or `LS - lag` of each successor if that is earlier.
 * - `LS` (late start): `LF - duration`.
 * - total slack: `LS - ES` (the same as `LF - EF`). A task is critical when it is `0` or less.
 *
 * The project finish is the biggest `EF`. The dates of a task are `start` = day `ES`,
 * `end` = day `EF - 1` (the last day worked). A milestone (duration `0`) has `start` and `end` on
 * day `ES`: it happens at the beginning of that day, so after a task that ends on a Friday the
 * milestone is on Monday. `projectFinish` is the latest `end`.
 *
 * Summary tasks are not scheduled: their start is the earliest start of their subtasks, their end
 * the latest end, their slack the smallest slack, and they are critical if a subtask is.
 * `percentDone` of a summary is the average of its subtasks, weighted by their duration, and its
 * `duration` the working days from its start to its end.
 *
 * ## What it writes
 *
 * `start`, `end`, `earlyStart`, `earlyFinish`, `lateStart`, `lateFinish`, `totalSlack` and
 * `critical` of every task, and `percentDone` and `duration` of the summaries (the working days
 * from their first day to their last one). They are written at the end, all
 * together, with `dirty: false` (no record shows as modified). With an error nothing is written.
 *
 * The scheduler holds no state: the same input gives the same output. It does the sums on plain
 * arrays and only touches the records to read them and to write the results, so it takes well
 * under a second for thousands of tasks.
 */
Ext.define('NC.schedule.Scheduler', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Date',
        'NC.schedule.Calendar',
        'NC.schedule.Validator'
    ],

    /**
     * Schedules the tasks of a store with the links of another.
     *
     * @param {NC.schedule.TaskStore} taskStore
     * @param {NC.schedule.DependencyStore} dependencyStore May be `null` (no links).
     * @param {Object} [options]
     * @param {Date/String} [options.projectStart] The date the project starts (a `Date` or
     * `'Y-m-d'`); if it is not a working day, the next one. Today by default.
     * @param {NC.schedule.Calendar/Object} [options.calendar] A calendar, or the config of one.
     * Monday to Friday with no holidays by default.
     * @param {Boolean} [options.write=true] `false` to only calculate.
     * @param {Boolean} [options.silent=false] `true` to write the records without firing events.
     * @return {Object} The result of {@link #scheduleData}, plus `elapsed`, the milliseconds taken.
     */
    schedule: function (taskStore, dependencyStore, options) {
        var me = this,
            started = Ext.now(),
            opts = options || {},
            tasks = me.readTasks(taskStore),
            result = me.scheduleData(tasks, me.readLinks(dependencyStore), opts);

        if (result.ok && opts.write !== false) {
            me.writeResults(taskStore, tasks, result, opts);
        }

        result.elapsed = Ext.now() - started;

        return result;
    },

    /**
     * Schedules plain data: no stores, no records. Use it to calculate without records, or to test.
     *
     * @param {Object[]} tasks In tree order (a task before its subtasks), each one
     * `{ id, key, name, parentKey, summary, duration, milestone, constraintType, constraintDate,
     * percentDone }`: `key` is the id as text and `parentKey` the key of the summary it is in
     * (`null` at the top).
     * @param {Object[]} links Each one `{ fromKey, toKey, type, lag }`.
     * @param {Object} [options] As in {@link #schedule}.
     * @return {Object} The result:
     *
     * - `ok`: `false` if there are errors (then the rest is empty).
     * - `errors`: `{ type, message, ids }` each, see {@link NC.schedule.Validator}.
     * - `projectStart`, `projectFinish`: dates.
     * - `duration`: working days of the project (the biggest `EF`).
     * - `criticalPath`: the ids of the critical tasks (not the summaries) by early start.
     * - `tasks`: the numbers and dates of each task by its key: `start`, `end`, `earlyStart`,
     *   `earlyFinish`, `lateStart`, `lateFinish`, `totalSlack`, `critical`, `percentDone`,
     *   `summary` and the day numbers `esIndex`, `efIndex`, `lsIndex`, `lfIndex`.
     * - `order`: the keys of the scheduled tasks in the order they were calculated.
     */
    scheduleData: function (tasks, links, options) {
        var me = this,
            started = Ext.now(),
            opts = options || {},
            calendar = me.getCalendar(opts.calendar),
            errors = NC.schedule.Validator.validate(tasks, links),
            start, result;

        if (errors.length) {
            return {
                ok: false,
                errors: errors,
                projectStart: null,
                projectFinish: null,
                duration: null,
                criticalPath: [],
                tasks: {},
                order: [],
                elapsed: Ext.now() - started
            };
        }

        start = calendar.nextWorkingDay(calendar.toDate(opts.projectStart) || new Date());
        result = me.calculate(tasks, links, calendar, start);
        result.elapsed = Ext.now() - started;

        return result;
    },

    /**
     * Gets a calendar.
     * @param {NC.schedule.Calendar/Object} [value] A calendar or its config.
     * @return {NC.schedule.Calendar}
     */
    getCalendar: function (value) {
        return value instanceof NC.schedule.Calendar ? value : Ext.create('NC.schedule.Calendar', value || {});
    },

    // ---------------------------------------------------------------------------------------
    // Reading and writing the records

    readTasks: function (taskStore) {
        var root = taskStore && taskStore.getRoot(),
            tasks = [];

        if (root) {
            root.cascade(function (node) {
                if (node.isRoot()) {
                    return;
                }

                tasks.push({
                    id: node.getId(),
                    key: String(node.getId()),
                    name: node.get('name'),
                    parentKey: node.parentNode && !node.parentNode.isRoot() ? String(node.parentNode.getId()) : null,
                    summary: node.hasChildNodes(),
                    duration: node.get('duration'),
                    milestone: node.get('milestone'),
                    constraintType: node.get('constraintType'),
                    constraintDate: node.get('constraintDate'),
                    percentDone: node.get('percentDone'),
                    record: node
                });
            });
        }

        return tasks;
    },

    readLinks: function (dependencyStore) {
        return Ext.Array.map(dependencyStore ? dependencyStore.getRange() : [], function (record) {
            return {
                id: record.getId(),
                fromKey: String(record.get('from')),
                toKey: String(record.get('to')),
                type: record.get('type'),
                lag: record.get('lag')
            };
        });
    },

    // One batch: the store is told once at the end, and no record is marked as modified.
    writeResults: function (taskStore, tasks, result, opts) {
        var setOptions = { dirty: false, silent: opts.silent === true };

        taskStore.beginUpdate();

        try {
            Ext.Array.each(tasks, function (task) {
                var info = result.tasks[task.key],
                    values = {
                        start: Ext.Date.clone(info.start),
                        end: Ext.Date.clone(info.end),
                        earlyStart: Ext.Date.clone(info.earlyStart),
                        earlyFinish: Ext.Date.clone(info.earlyFinish),
                        lateStart: Ext.Date.clone(info.lateStart),
                        lateFinish: Ext.Date.clone(info.lateFinish),
                        totalSlack: info.totalSlack,
                        critical: info.critical
                    };

                if (task.summary) {
                    values.percentDone = info.percentDone;
                    values.duration = info.duration;
                }

                task.record.set(values, setOptions);
            });
        }
        finally {
            taskStore.endUpdate();
        }
    },

    // ---------------------------------------------------------------------------------------
    // The calculation

    calculate: function (tasks, links, calendar, projectStart) {
        var me = this,
            leaves = [],
            leafOf = {},
            count, dur, preds, succs, inDegree, order, position, es, ef, ls, lf, finish, dates, info;

        Ext.Array.each(tasks, function (task) {
            if (!task.summary) {
                leafOf[task.key] = leaves.length;
                leaves.push(task);
            }
        });

        count = leaves.length;
        dur = [];
        preds = [];
        succs = [];
        inDegree = [];

        Ext.Array.each(leaves, function (task, i) {
            dur[i] = task.milestone ? 0 : task.duration;
            preds[i] = [];
            succs[i] = [];
            inDegree[i] = 0;
        });

        Ext.Array.each(links, function (link) {
            var from = leafOf[link.fromKey],
                to = leafOf[link.toKey];

            succs[from].push({ i: to, lag: link.lag });
            preds[to].push({ i: from, lag: link.lag });
            inDegree[to]++;
        });

        // The order in which a task comes after all that it depends on (Kahn's algorithm). The
        // validator has already made sure there is no loop.
        order = me.sortTasks(count, succs, inDegree);
        position = [];

        Ext.Array.each(order, function (i, pos) {
            position[i] = pos;
        });

        // Forward pass: the earliest every task can start and end.
        es = [];
        ef = [];
        finish = 0;

        Ext.Array.each(order, function (i) {
            var task = leaves[i],
                value = 0,
                list = preds[i],
                j, candidate;

            if (task.constraintType === 'SNET') {
                value = me.getDayNumber(calendar, projectStart, task.constraintDate);
            }

            for (j = 0; j < list.length; j++) {
                candidate = ef[list[j].i] + list[j].lag;

                if (candidate > value) {
                    value = candidate;
                }
            }

            es[i] = value;
            ef[i] = value + dur[i];

            if (ef[i] > finish) {
                finish = ef[i];
            }
        });

        // Backward pass: the latest they can start and end without delaying the project.
        ls = [];
        lf = [];

        Ext.Array.each(order.slice().reverse(), function (i) {
            var value = finish,
                list = succs[i],
                j, candidate;

            for (j = 0; j < list.length; j++) {
                candidate = ls[list[j].i] - list[j].lag;

                if (candidate < value) {
                    value = candidate;
                }
            }

            lf[i] = value;
            ls[i] = value - dur[i];
        });

        // Day numbers to dates. A milestone at the very end is on day `finish`.
        dates = calendar.getWorkingDays(projectStart, finish + 2);
        info = me.collectInfo(tasks, leaves, leafOf, dur, es, ef, ls, lf, dates);

        return me.buildResult(tasks, leaves, order, position, info, es, finish, dates, projectStart);
    },

    // Kahn's algorithm: the tasks in an order where each comes after the ones that precede it.
    sortTasks: function (count, succs, inDegree) {
        var degree = inDegree.slice(),
            queue = [],
            head = 0,
            i, list, j;

        for (i = 0; i < count; i++) {
            if (!degree[i]) {
                queue.push(i);
            }
        }

        while (head < queue.length) {
            i = queue[head++];
            list = succs[i];

            for (j = 0; j < list.length; j++) {
                if (--degree[list[j].i] === 0) {
                    queue.push(list[j].i);
                }
            }
        }

        return queue;
    },

    // The number of the working day that a date is on, or the first one after it, counting the
    // start of the project as 0. A date before the start is day 0.
    getDayNumber: function (calendar, projectStart, date) {
        var day = calendar.nextWorkingDay(date);

        return day <= projectStart ? 0 : calendar.workingDaysBetween(projectStart, day);
    },

    // The numbers and the dates of every task, summaries included.
    collectInfo: function (tasks, leaves, leafOf, dur, es, ef, ls, lf, dates) {
        var info = {},
            children = {},
            i;

        Ext.Array.each(tasks, function (task) {
            if (task.parentKey !== null) {
                (children[task.parentKey] = children[task.parentKey] || []).push(task.key);
            }
        });

        for (i = 0; i < leaves.length; i++) {
            info[leaves[i].key] = this.makeLeafInfo(leaves[i], dur[i], es[i], ef[i], ls[i], lf[i], dates);
        }

        // A summary comes before its subtasks in `tasks`, so backwards its subtasks come first.
        Ext.Array.each(tasks.slice().reverse(), function (task) {
            if (task.summary) {
                info[task.key] = this.makeSummaryInfo(task, Ext.Array.map(children[task.key], function (key) {
                    return info[key];
                }), dates);
            }
        }, this);

        return info;
    },

    makeLeafInfo: function (task, duration, es, ef, ls, lf, dates) {
        var worked = duration > 0,
            slack = ls - es;

        return {
            id: task.id,
            key: task.key,
            summary: false,
            weight: duration,
            percentDone: task.percentDone,
            esIndex: es,
            efIndex: ef,
            lsIndex: ls,
            lfIndex: lf,
            startIndex: es,
            endIndex: worked ? ef - 1 : es,
            lateStartIndex: ls,
            lateEndIndex: worked ? lf - 1 : ls,
            start: dates[es],
            end: dates[worked ? ef - 1 : es],
            earlyStart: dates[es],
            earlyFinish: dates[worked ? ef - 1 : es],
            lateStart: dates[ls],
            lateFinish: dates[worked ? lf - 1 : ls],
            totalSlack: slack,
            critical: slack <= 0
        };
    },

    makeSummaryInfo: function (task, parts, dates) {
        var slack = Infinity,
            critical = false,
            weight = 0,
            weighted = 0,
            sum = 0,
            es = Infinity,
            ef = -Infinity,
            ls = Infinity,
            lf = -Infinity,
            start = Infinity,
            end = -Infinity,
            lateStart = Infinity,
            lateEnd = -Infinity;

        Ext.Array.each(parts, function (part) {
            es = Math.min(es, part.esIndex);
            ef = Math.max(ef, part.efIndex);
            ls = Math.min(ls, part.lsIndex);
            lf = Math.max(lf, part.lfIndex);
            start = Math.min(start, part.startIndex);
            end = Math.max(end, part.endIndex);
            lateStart = Math.min(lateStart, part.lateStartIndex);
            lateEnd = Math.max(lateEnd, part.lateEndIndex);
            slack = Math.min(slack, part.totalSlack);
            critical = critical || part.critical;
            weight += part.weight;
            weighted += part.percentDone * part.weight;
            sum += part.percentDone;
        });

        return {
            id: task.id,
            key: task.key,
            summary: true,
            // The working days from the first day to the last one (0 if all are milestones).
            duration: weight ? end - start + 1 : 0,
            weight: weight,
            percentDone: weight ? weighted / weight : sum / parts.length,
            esIndex: es,
            efIndex: ef,
            lsIndex: ls,
            lfIndex: lf,
            startIndex: start,
            endIndex: end,
            lateStartIndex: lateStart,
            lateEndIndex: lateEnd,
            start: dates[start],
            end: dates[end],
            earlyStart: dates[start],
            earlyFinish: dates[end],
            lateStart: dates[lateStart],
            lateFinish: dates[lateEnd],
            totalSlack: slack,
            critical: critical
        };
    },

    buildResult: function (tasks, leaves, order, position, info, es, finish, dates, projectStart) {
        var critical = [],
            last = projectStart;

        Ext.Array.each(order, function (i) {
            var entry = info[leaves[i].key];

            if (entry.critical) {
                critical.push({ entry: entry, es: es[i], position: position[i] });
            }

            if (entry.end > last) {
                last = entry.end;
            }
        });

        critical.sort(function (a, b) {
            return a.es === b.es ? a.position - b.position : a.es - b.es;
        });

        return {
            ok: true,
            errors: [],
            projectStart: Ext.Date.clone(projectStart),
            projectFinish: Ext.Date.clone(last),
            duration: finish,
            criticalPath: Ext.Array.pluck(Ext.Array.pluck(critical, 'entry'), 'id'),
            tasks: info,
            order: Ext.Array.map(order, function (i) {
                return leaves[i].key;
            })
        };
    }
});
