/**
 * Sample projects with answers that were worked out by hand, to check the scheduler. Each fixture
 * is `{ key, title, description, projectStart, calendar, tasks, dependencies, expect }`:
 *
 * - `tasks` is the data of the task tree (`children` for subtasks), `dependencies` the links.
 *   `expect` can also have `percentDone` and `durations` for summary tasks.
 * - `expect` is `{ ok: true, projectStart, projectFinish, duration, criticalPath, tasks }`, where
 *   `tasks` has `[start, end, lateStart, lateFinish, totalSlack, critical]` for each id (dates as
 *   `'Y-m-d'`), or `{ ok: false, errorTypes }` for a project with problems.
 *
 * All the dates are in January 2026, which has no holidays except where a fixture says so, and its
 * first Monday is the 5th. Counted from there in working days, the days are: 0 Jan 5, 1 Jan 6,
 * 2 Jan 7, 3 Jan 8, 4 Jan 9, 5 Jan 12, 6 Jan 13, 7 Jan 14, 8 Jan 15, 9 Jan 16, 10 Jan 19,
 * 11 Jan 20, 12 Jan 21, 13 Jan 22. The comments of each fixture show the sums.
 *
 * {@link #generate} makes a big project (of any size) with no known answers, to test the speed.
 */
Ext.define('NC.schedule.Fixtures', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Object',
        'NC.schedule.DependencyStore',
        'NC.schedule.TaskStore'
    ],

    /**
     * @property {String[]} keys
     * The keys of the fixtures, in the order they are listed.
     */
    keys: ['textbook', 'parallel', 'lags', 'snet', 'holiday', 'milestones', 'summary', 'cycle', 'invalid'],

    /**
     * Gets the fixtures.
     * @return {Object[]} New objects every time: they can be changed.
     */
    getAll: function () {
        var me = this;

        return Ext.Array.map(me.keys, function (key) {
            return me.get(key);
        });
    },

    /**
     * Gets a fixture.
     * @param {String} key One of {@link #keys}.
     * @return {Object} A new object, or `undefined` if there is none.
     */
    get: function (key) {
        var build = this.builders[key];

        return build ? Ext.apply({ key: key }, build.call(this)) : undefined;
    },

    /**
     * Makes the stores of a fixture.
     * @param {Object} fixture
     * @return {Object} `{ taskStore, dependencyStore, options }`: the options are those of
     * `NC.schedule.Scheduler.schedule`.
     */
    createProject: function (fixture) {
        var taskStore = Ext.create('NC.schedule.TaskStore');

        taskStore.loadTasks(Ext.clone(fixture.tasks));

        return {
            taskStore: taskStore,
            dependencyStore: Ext.create('NC.schedule.DependencyStore', {
                data: Ext.clone(fixture.dependencies)
            }),
            options: {
                projectStart: fixture.projectStart,
                calendar: fixture.calendar ? Ext.clone(fixture.calendar) : undefined
            }
        };
    },

    /**
     * Makes a big project to test the speed: tasks with a duration from 1 to 10 days, and links
     * that go from a task to a later one (so there are no loops). The same arguments always give the
     * same project.
     * @param {Number} taskCount
     * @param {Number} linkCount
     * @param {Number} [seed=1]
     * @return {Object} A fixture with no `expect`.
     */
    generate: function (taskCount, linkCount, seed) {
        var state = seed || 1,
            tasks = [],
            links = [],
            seen = {},
            tries = linkCount * 6,
            a, b, span, key, i;

        // A small generator that gives the same numbers on every browser.
        function next(limit) {
            state = (state * 16807) % 2147483647;

            return state % limit;
        }

        for (i = 1; i <= taskCount; i++) {
            tasks.push({ id: 't' + i, name: 'Task ' + i, duration: 1 + next(10), leaf: true });
        }

        while (links.length < linkCount && tries-- > 0 && taskCount > 1) {
            a = next(taskCount - 1);
            span = Math.min(40, taskCount - 1 - a);
            b = a + 1 + next(span);
            key = a + '>' + b;

            if (!seen[key]) {
                seen[key] = true;
                links.push({ from: 't' + (a + 1), to: 't' + (b + 1), type: 'FS', lag: 0 });
            }
        }

        return {
            key: 'generated',
            title: taskCount + ' tasks and ' + links.length + ' links',
            description: 'Made with a fixed seed: the same every time.',
            projectStart: '2026-01-05',
            tasks: tasks,
            dependencies: links
        };
    },

    /**
     * Makes a project that looks like a real one, for charts: a start milestone, then some work
     * streams that run in parallel (each is a chain of tasks), with a link now and then from a task of
     * one stream to a task a little later of the next, and a finish milestone after all of them.
     * It has `streams * length + 2` tasks. The same arguments always give the same project.
     * @param {Number} streams How many streams.
     * @param {Number} length How many tasks in each.
     * @param {Number} [seed=1]
     * @return {Object} A fixture with no `expect`.
     */
    generateStreams: function (streams, length, seed) {
        var state = seed || 1,
            tasks = [{ id: 'start', name: 'Start', duration: 0, milestone: true, leaf: true }],
            links = [],
            s, t;

        function next(limit) {
            state = (state * 16807) % 2147483647;

            return state % limit;
        }

        function id(stream, step) {
            return 's' + stream + '-' + step;
        }

        for (s = 1; s <= streams; s++) {
            for (t = 1; t <= length; t++) {
                tasks.push({ id: id(s, t), name: 'Stream ' + s + ' step ' + t, duration: 1 + next(8), leaf: true });
                links.push({ from: t === 1 ? 'start' : id(s, t - 1), to: id(s, t), type: 'FS', lag: 0 });
            }

            links.push({ from: id(s, length), to: 'finish', type: 'FS', lag: 0 });

            // Every third task helps the next stream: it is needed two steps later there.
            for (t = 3; t + 2 <= length && s < streams; t += 3) {
                links.push({ from: id(s, t), to: id(s + 1, t + 2), type: 'FS', lag: 0 });
            }
        }

        tasks.push({ id: 'finish', name: 'Finish', duration: 0, milestone: true, leaf: true });

        return {
            key: 'streams',
            title: (streams * length + 2) + ' tasks in ' + streams + ' streams',
            description: 'Parallel streams with links between them, made with a fixed seed.',
            projectStart: '2026-01-05',
            tasks: tasks,
            dependencies: links
        };
    },

    /**
     * Makes a project with a work breakdown structure, for the Gantt chart: phases that have groups
     * that have tasks (three levels of summaries), with links inside a group, between the groups of a
     * phase (some of them run side by side) and between the phases. The tasks of the first phase are
     * done, those of the second one partly. It has `phases + phases * groups` summary tasks and
     * `phases * groups * tasks` tasks. The same arguments always give the same project.
     * @param {Number} phases
     * @param {Number} groups Groups in a phase.
     * @param {Number} tasks Tasks in a group.
     * @param {Number} [seed=1]
     * @param {Boolean} [expandGroups=false] `true` to have the groups open.
     * @return {Object} A fixture with no `expect`.
     */
    generateWbs: function (phases, groups, tasks, seed, expandGroups) {
        var state = seed || 1,
            roots = [],
            links = [],
            p, g, t, phase, group, leaves;

        function next(limit) {
            state = (state * 16807) % 2147483647;

            return state % limit;
        }

        function id(phaseNumber, groupNumber, taskNumber) {
            return 'p' + phaseNumber + (groupNumber ? 'g' + groupNumber : '') + (taskNumber ? 't' + taskNumber : '');
        }

        function link(from, to) {
            links.push({ from: from, to: to, type: 'FS', lag: 0 });
        }

        for (p = 1; p <= phases; p++) {
            phase = { id: id(p), name: 'Phase ' + p, expanded: true, children: [] };

            for (g = 1; g <= groups; g++) {
                group = { id: id(p, g), name: 'Group ' + p + '.' + g, expanded: expandGroups === true, children: [] };
                leaves = group.children;

                for (t = 1; t <= tasks; t++) {
                    leaves.push({
                        id: id(p, g, t),
                        name: 'Task ' + p + '.' + g + '.' + t,
                        duration: 1 + next(8),
                        // The first phase is finished, the second one is on its way.
                        percentDone: p === 1 ? 100 : (p === 2 ? [0, 50, 100][next(3)] : 0),
                        leaf: true
                    });

                    if (t > 1) {
                        link(id(p, g, t - 1), id(p, g, t));
                    }
                }

                phase.children.push(group);

                // The second group starts when the first has done its first task; the others when the group
                // before the previous one has finished: so some run side by side.
                if (g === 2) {
                    link(id(p, 1, 1), id(p, g, 1));
                }
                else if (g > 2) {
                    link(id(p, g - 2, tasks), id(p, g, 1));
                }
            }

            // A phase starts when the last two groups of the one before have finished.
            if (p > 1) {
                link(id(p - 1, groups, tasks), id(p, 1, 1));

                if (groups > 1) {
                    link(id(p - 1, groups - 1, tasks), id(p, 1, 1));
                }
            }

            roots.push(phase);
        }

        return {
            key: 'wbs',
            title: (phases * groups * tasks) + ' tasks in ' + phases + ' phases',
            description: 'Phases, groups and tasks, with a fixed seed.',
            projectStart: '2026-01-05',
            tasks: roots,
            dependencies: links
        };
    },

    privates: {
        leaf: function (id, duration, extra) {
            return Ext.apply({ id: id, name: id, duration: duration, leaf: true }, extra);
        },

        link: function (from, to, lag) {
            return { from: from, to: to, type: 'FS', lag: lag || 0 };
        },

        // The answer for one task: [start, end, lateStart, lateFinish, totalSlack, critical].
        at: function (start, end, lateStart, lateFinish, slack, critical) {
            return [start, end, lateStart, lateFinish, slack, critical];
        },

        builders: {
            // The classic example: A -> (B -> D, C -> E) -> F.
            // Forward (ES, EF): A 0-3, B 3-7, C 3-5, D 7-12, E 5-8, F 12-14: the project takes 14 days.
            // Backward (LS, LF): F 12-14, D 7-12, E 9-12, B 3-7, C 7-9, A 0-3.
            // Slack: C and E have 4, the others none: the critical path is A, B, D, F.
            textbook: function () {
                var me = this;

                return {
                    title: 'The textbook example',
                    description: 'Two paths from A to F: A-B-D-F (14 days) and A-C-E-F (10 days). C and E have 4 days of slack.',
                    projectStart: '2026-01-05',
                    tasks: [
                        me.leaf('A', 3), me.leaf('B', 4), me.leaf('C', 2),
                        me.leaf('D', 5), me.leaf('E', 3), me.leaf('F', 2)
                    ],
                    dependencies: [
                        me.link('A', 'B'), me.link('A', 'C'), me.link('B', 'D'),
                        me.link('C', 'E'), me.link('D', 'F'), me.link('E', 'F')
                    ],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-22',
                        duration: 14,
                        criticalPath: ['A', 'B', 'D', 'F'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-07', '2026-01-05', '2026-01-07', 0, true),
                            B: me.at('2026-01-08', '2026-01-13', '2026-01-08', '2026-01-13', 0, true),
                            C: me.at('2026-01-08', '2026-01-09', '2026-01-14', '2026-01-15', 4, false),
                            D: me.at('2026-01-14', '2026-01-20', '2026-01-14', '2026-01-20', 0, true),
                            E: me.at('2026-01-12', '2026-01-14', '2026-01-16', '2026-01-20', 4, false),
                            F: me.at('2026-01-21', '2026-01-22', '2026-01-21', '2026-01-22', 0, true)
                        }
                    }
                };
            },

            // A 0-2, B and C 2-5, D 5-6: both paths take 6 days, so every task is critical.
            parallel: function () {
                var me = this;

                return {
                    title: 'Parallel paths of the same length',
                    description: 'B and C take the same time between A and D: both are critical.',
                    projectStart: '2026-01-05',
                    tasks: [me.leaf('A', 2), me.leaf('B', 3), me.leaf('C', 3), me.leaf('D', 1)],
                    dependencies: [me.link('A', 'B'), me.link('A', 'C'), me.link('B', 'D'), me.link('C', 'D')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-12',
                        duration: 6,
                        criticalPath: ['A', 'B', 'C', 'D'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-06', '2026-01-05', '2026-01-06', 0, true),
                            B: me.at('2026-01-07', '2026-01-09', '2026-01-07', '2026-01-09', 0, true),
                            C: me.at('2026-01-07', '2026-01-09', '2026-01-07', '2026-01-09', 0, true),
                            D: me.at('2026-01-12', '2026-01-12', '2026-01-12', '2026-01-12', 0, true)
                        }
                    }
                };
            },

            // A 0-2. B starts 2 days after A (lag 2): 4-6. C starts one day before B ends (lag -1): 5-8.
            // D 8-9. X, on its own, takes 10 days, so the chain has 1 day of slack.
            // Backward: D 9-10, C 6-9, B 5-7 (C's start 6 - lag -1), A 1-3 (B's start 5 - lag 2).
            lags: function () {
                var me = this;

                return {
                    title: 'Positive and negative lags',
                    description: 'A, B, C and D are a chain with a lag of +2 and of -1. X is longer, so the chain has 1 day of slack.',
                    projectStart: '2026-01-05',
                    tasks: [me.leaf('A', 2), me.leaf('B', 2), me.leaf('C', 3), me.leaf('D', 1), me.leaf('X', 10)],
                    dependencies: [me.link('A', 'B', 2), me.link('B', 'C', -1), me.link('C', 'D')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-16',
                        duration: 10,
                        criticalPath: ['X'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-06', '2026-01-06', '2026-01-07', 1, false),
                            B: me.at('2026-01-09', '2026-01-12', '2026-01-12', '2026-01-13', 1, false),
                            C: me.at('2026-01-12', '2026-01-14', '2026-01-13', '2026-01-15', 1, false),
                            D: me.at('2026-01-15', '2026-01-15', '2026-01-16', '2026-01-16', 1, false),
                            X: me.at('2026-01-05', '2026-01-16', '2026-01-05', '2026-01-16', 0, true)
                        }
                    }
                };
            },

            // B cannot start before Saturday Jan 17, which is not worked: day 10 (Monday Jan 19).
            // A 0-3, B 10-12, C 12-14. D, on its own, 0-5. The project takes 14 days, A has 7 of slack.
            snet: function () {
                var me = this;

                return {
                    title: 'A start no earlier than (SNET) constraint',
                    description: 'B cannot start before Saturday January 17, so it starts on the Monday. A has slack, B and C are critical.',
                    projectStart: '2026-01-05',
                    tasks: [
                        me.leaf('A', 3),
                        me.leaf('B', 2, { constraintType: 'SNET', constraintDate: '2026-01-17' }),
                        me.leaf('C', 2),
                        me.leaf('D', 5)
                    ],
                    dependencies: [me.link('A', 'B'), me.link('B', 'C')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-22',
                        duration: 14,
                        criticalPath: ['B', 'C'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-07', '2026-01-14', '2026-01-16', 7, false),
                            B: me.at('2026-01-19', '2026-01-20', '2026-01-19', '2026-01-20', 0, true),
                            C: me.at('2026-01-21', '2026-01-22', '2026-01-21', '2026-01-22', 0, true),
                            D: me.at('2026-01-05', '2026-01-09', '2026-01-16', '2026-01-22', 9, false)
                        }
                    }
                };
            },

            // The start is a Saturday: the project starts on Monday Jan 5. Wednesday Jan 14 is a holiday.
            // Working days: 0 Jan 5 ... 4 Jan 9, 5 Jan 12, 6 Jan 13, 7 Jan 15 (not 14), 8 Jan 16.
            // A 0-5, B 5-8 (ends on day 7: Jan 15), C 8-9.
            holiday: function () {
                var me = this;

                return {
                    title: 'Weekends and a holiday',
                    description: 'The project starts on a Saturday, and Wednesday January 14 is a holiday that B has to skip.',
                    projectStart: '2026-01-03',
                    calendar: { holidays: ['2026-01-14'] },
                    tasks: [me.leaf('A', 5), me.leaf('B', 3), me.leaf('C', 1)],
                    dependencies: [me.link('A', 'B'), me.link('B', 'C')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-16',
                        duration: 9,
                        criticalPath: ['A', 'B', 'C'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-09', '2026-01-05', '2026-01-09', 0, true),
                            B: me.at('2026-01-12', '2026-01-15', '2026-01-12', '2026-01-15', 0, true),
                            C: me.at('2026-01-16', '2026-01-16', '2026-01-16', '2026-01-16', 0, true)
                        }
                    }
                };
            },

            // A 0-2, M1 at day 2, B 2-5, M2 at day 5. A milestone is on the first day after what
            // precedes it, so the project finish is the day of M2 (Jan 12) while the work ends on Jan 9.
            milestones: function () {
                var me = this;

                return {
                    title: 'Milestones',
                    description: 'A milestone has no duration and happens at the start of its day: M2 is on Monday, after B ends on Friday.',
                    projectStart: '2026-01-05',
                    tasks: [
                        me.leaf('A', 2),
                        me.leaf('M1', 0, { milestone: true }),
                        me.leaf('B', 3),
                        me.leaf('M2', 0, { milestone: true })
                    ],
                    dependencies: [me.link('A', 'M1'), me.link('M1', 'B'), me.link('B', 'M2')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-12',
                        duration: 5,
                        criticalPath: ['A', 'M1', 'B', 'M2'],
                        tasks: {
                            A: me.at('2026-01-05', '2026-01-06', '2026-01-05', '2026-01-06', 0, true),
                            M1: me.at('2026-01-07', '2026-01-07', '2026-01-07', '2026-01-07', 0, true),
                            B: me.at('2026-01-07', '2026-01-09', '2026-01-07', '2026-01-09', 0, true),
                            M2: me.at('2026-01-12', '2026-01-12', '2026-01-12', '2026-01-12', 0, true)
                        }
                    }
                };
            },

            // S is a summary of A (3 days, 100% done) and B (2 days, 50% done): A 0-3, B 3-5, then C 5-9.
            // X, on its own, takes 1 day. S starts with A and ends with B, has no slack and is critical;
            // its percentDone is (100 * 3 + 50 * 2) / 5 = 80.
            summary: function () {
                var me = this;

                return {
                    title: 'A summary task',
                    description: 'The summary S has A and B. Its dates, slack and progress come from them.',
                    projectStart: '2026-01-05',
                    tasks: [
                        { id: 'S', name: 'S', expanded: true, children: [
                            me.leaf('A', 3, { percentDone: 100 }),
                            me.leaf('B', 2, { percentDone: 50 })
                        ] },
                        me.leaf('C', 4),
                        me.leaf('X', 1)
                    ],
                    dependencies: [me.link('A', 'B'), me.link('B', 'C')],
                    expect: {
                        ok: true,
                        projectStart: '2026-01-05',
                        projectFinish: '2026-01-15',
                        duration: 9,
                        criticalPath: ['A', 'B', 'C'],
                        percentDone: { S: 80 },
                        // Days 0 to 4 (Jan 5 to Jan 9): 5 working days.
                        durations: { S: 5 },
                        tasks: {
                            S: me.at('2026-01-05', '2026-01-09', '2026-01-05', '2026-01-09', 0, true),
                            A: me.at('2026-01-05', '2026-01-07', '2026-01-05', '2026-01-07', 0, true),
                            B: me.at('2026-01-08', '2026-01-09', '2026-01-08', '2026-01-09', 0, true),
                            C: me.at('2026-01-12', '2026-01-15', '2026-01-12', '2026-01-15', 0, true),
                            X: me.at('2026-01-05', '2026-01-05', '2026-01-15', '2026-01-15', 8, false)
                        }
                    }
                };
            },

            // A -> B -> C -> A: nothing is scheduled and the error has the loop.
            cycle: function () {
                var me = this;

                return {
                    title: 'A loop',
                    description: 'A needs B, B needs C and C needs A: it cannot be scheduled and the error says which tasks.',
                    projectStart: '2026-01-05',
                    tasks: [me.leaf('A', 3), me.leaf('B', 2), me.leaf('C', 1)],
                    dependencies: [me.link('A', 'B'), me.link('B', 'C'), me.link('C', 'A')],
                    expect: {
                        ok: false,
                        errorTypes: ['cycle'],
                        cycleIds: ['A', 'B', 'C']
                    }
                };
            },

            // Every kind of problem with a link.
            invalid: function () {
                var me = this;

                return {
                    title: 'Links with problems',
                    description: 'A link to itself, to a task that does not exist, twice the same, to a summary, and of a type that is not supported.',
                    projectStart: '2026-01-05',
                    tasks: [
                        me.leaf('A', 1),
                        me.leaf('B', 1),
                        { id: 'S', name: 'S', expanded: true, children: [me.leaf('C', 1)] }
                    ],
                    dependencies: [
                        me.link('A', 'A'),
                        me.link('A', 'Z'),
                        me.link('A', 'B'),
                        me.link('A', 'B'),
                        me.link('A', 'S'),
                        { from: 'B', to: 'A', type: 'SS', lag: 0 }
                    ],
                    expect: {
                        ok: false,
                        errorTypes: ['duplicate-link', 'self-link', 'summary-link', 'unknown-task', 'unsupported-type']
                    }
                };
            }
        }
    }
});
