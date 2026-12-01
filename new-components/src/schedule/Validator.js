/**
 * Checks the tasks and the links of a project before it is scheduled. It works on plain data (see
 * {@link #validate}), so it has no cost from records and can be used on its own.
 *
 * What it reports (the `type` of each error):
 *
 * - `duplicate-id`: two tasks have the same id.
 * - `bad-duration`: the duration of a task is not a whole number of days, or is negative.
 * - `bad-constraint` and `unsupported-constraint`: `SNET` without a date, or another constraint.
 * - `unknown-task`: a link names a task that is not there.
 * - `self-link`: a task is linked to itself.
 * - `summary-link`: a link goes to or from a summary task (it has subtasks).
 * - `unsupported-type`: a link is not `'FS'`.
 * - `bad-lag`: the lag of a link is not a whole number.
 * - `duplicate-link`: the same `from`, `to` and `type` twice.
 * - `cycle`: the links make a loop. `ids` is the path, with the first task repeated at the end.
 *
 * The texts of the messages are in {@link #texts}.
 */
Ext.define('NC.schedule.Validator', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.String'
    ],

    /**
     * @property {Object} texts
     * The messages, with `{0}` and `{1}` filled in. Override for other languages.
     */
    texts: {
        'duplicate-id': 'There are two tasks with the id {0}',
        'bad-duration': 'The duration of "{0}" must be a whole number of days, 0 or more',
        'bad-constraint': 'The task "{0}" needs a date for its constraint',
        'unsupported-constraint': 'The constraint "{1}" of "{0}" is not supported',
        'unknown-task': 'A link names the task {0}, which does not exist',
        'self-link': 'The task "{0}" is linked to itself',
        'summary-link': 'The task "{0}" has subtasks: link its subtasks instead',
        'unsupported-type': 'The link from "{0}" to "{1}" is of the type {2}, and only FS is supported',
        'bad-lag': 'The lag of the link from "{0}" to "{1}" must be a whole number of days',
        'duplicate-link': 'There are two {2} links from "{0}" to "{1}"',
        'cycle': 'The links make a loop: {0}'
    },

    /**
     * Checks a project.
     *
     * @param {Object[]} tasks Each one `{ key, name, summary, duration, milestone, constraintType,
     * constraintDate }`: `key` is the id as text, and `summary` tells whether it has subtasks.
     * @param {Object[]} links Each one `{ fromKey, toKey, type, lag }`.
     * @return {Object[]} The problems, `{ type, message, ids }` each (`ids` are the keys of the
     * tasks that are involved). Empty when all is right.
     */
    validate: function (tasks, links) {
        var me = this,
            errors = [],
            byKey = {},
            clean = [];

        Ext.Array.each(tasks, function (task) {
            if (byKey[task.key]) {
                errors.push(me.error('duplicate-id', [task.key], [task.key]));
            }

            byKey[task.key] = task;
            me.checkTask(task, errors);
        });

        Ext.Array.each(links, function (link) {
            if (me.checkLink(link, byKey, errors)) {
                clean.push(link);
            }
        });

        // Duplicates are looked for among the links that have no other problem.
        errors = errors.concat(me.findDuplicates(clean, byKey));
        clean = me.withoutDuplicates(clean);

        return errors.concat(me.findCycle(clean, byKey));
    },

    checkTask: function (task, errors) {
        var me = this,
            duration = task.duration;

        if (!task.summary && !task.milestone &&
            (!Ext.isNumber(duration) || duration < 0 || duration !== Math.floor(duration))) {
            errors.push(me.error('bad-duration', [task.name || task.key], [task.key]));
        }

        if (!Ext.isEmpty(task.constraintType)) {
            if (task.constraintType !== 'SNET') {
                errors.push(me.error('unsupported-constraint', [task.name || task.key, task.constraintType],
                    [task.key]));
            }
            else if (!Ext.isDate(task.constraintDate)) {
                errors.push(me.error('bad-constraint', [task.name || task.key], [task.key]));
            }
        }
    },

    // Reports what is wrong with a link. Returns `true` if it has nothing wrong.
    checkLink: function (link, byKey, errors) {
        var me = this,
            from = byKey[link.fromKey],
            to = byKey[link.toKey],
            ok = true;

        function name(task, key) {
            return task ? (task.name || task.key) : key;
        }

        if (!from || !to) {
            Ext.Array.each([[from, link.fromKey], [to, link.toKey]], function (pair) {
                if (!pair[0]) {
                    errors.push(me.error('unknown-task', [pair[1]], [pair[1]]));
                }
            });

            return false;
        }

        if (link.fromKey === link.toKey) {
            errors.push(me.error('self-link', [name(from)], [link.fromKey]));

            return false;
        }

        Ext.Array.each([from, to], function (task) {
            if (task.summary) {
                errors.push(me.error('summary-link', [name(task)], [task.key]));
                ok = false;
            }
        });

        if (link.type !== 'FS') {
            errors.push(me.error('unsupported-type', [name(from), name(to), link.type],
                [link.fromKey, link.toKey]));
            ok = false;
        }

        if (!Ext.isNumber(link.lag) || link.lag !== Math.floor(link.lag)) {
            errors.push(me.error('bad-lag', [name(from), name(to)], [link.fromKey, link.toKey]));
            ok = false;
        }

        return ok;
    },

    findDuplicates: function (links, byKey) {
        var me = this,
            seen = {},
            errors = [];

        Ext.Array.each(links, function (link) {
            var key = link.fromKey + '\u0000' + link.toKey + '\u0000' + link.type;

            if (seen[key]) {
                errors.push(me.error('duplicate-link', [byKey[link.fromKey].name || link.fromKey,
                    byKey[link.toKey].name || link.toKey, link.type], [link.fromKey, link.toKey]));
            }

            seen[key] = true;
        });

        return errors;
    },

    // A repeated link is only counted once when the loops are looked for.
    withoutDuplicates: function (links) {
        var seen = {};

        return Ext.Array.filter(links, function (link) {
            var key = link.fromKey + '\u0000' + link.toKey + '\u0000' + link.type,
                repeated = seen[key];

            seen[key] = true;

            return !repeated;
        });
    },

    /**
     * Looks for a loop among the links. Takes away every task that has no links in (again and again);
     * those that remain are in a loop or after one, and walking back from any of them along a link
     * that remains always ends in a loop.
     *
     * @param {Object[]} links Links that have nothing wrong, `{ fromKey, toKey }`.
     * @param {Object} byKey The tasks by their key.
     * @return {Object[]} An array with the error of one loop, or an empty one.
     * @private
     */
    findCycle: function (links, byKey) {
        var me = this,
            incoming = {},
            outgoing = {},
            degree = {},
            queue = [],
            removed = {},
            left = [],
            head = 0,
            key, path, names, seen, current;

        Ext.Array.each(links, function (link) {
            (outgoing[link.fromKey] = outgoing[link.fromKey] || []).push(link.toKey);
            (incoming[link.toKey] = incoming[link.toKey] || []).push(link.fromKey);
            degree[link.toKey] = (degree[link.toKey] || 0) + 1;
        });

        Ext.Object.each(outgoing, function (from) {
            if (!degree[from]) {
                queue.push(from);
            }
        });

        while (head < queue.length) {
            key = queue[head++];
            removed[key] = true;

            Ext.Array.each(outgoing[key] || [], function (next) {
                if (--degree[next] === 0) {
                    queue.push(next);
                }
            });
        }

        Ext.Object.each(degree, function (task, count) {
            if (count > 0 && !removed[task]) {
                left.push(task);
            }
        });

        if (!left.length) {
            return [];
        }

        // Walk back along links between the tasks that remain until a task repeats: that is a loop.
        seen = {};
        current = left[0];
        path = [];

        while (!seen[current]) {
            seen[current] = path.length + 1;
            path.push(current);

            // A task that remains always has a link in from another one that remains.
            current = Ext.Array.findBy(incoming[current] || [], function (from) {
                return !removed[from];
            });
        }

        // The path is backwards and may start before the loop: keep the loop, in the order of the links.
        path = path.slice(seen[current] - 1).reverse();
        path.push(path[0]);

        names = Ext.Array.map(path, function (id) {
            return '"' + (byKey[id].name || id) + '"';
        });

        return [me.error('cycle', [names.join(' > ')], path)];
    },

    error: function (type, args, ids) {
        return {
            type: type,
            message: Ext.String.format.apply(Ext.String, [this.texts[type]].concat(args)),
            ids: ids
        };
    }
});
