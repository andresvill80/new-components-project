/**
 * Shared behavior of {@link NC.gantt.Gantt} for both toolkits: the configs, the scheduling of the
 * project when the tasks or the links change, the selection (a row of the tree and its bar are the same
 * task), the zoom, and keeping the tree and the {@link NC.gantt.Timeline} together.
 *
 * The toolkit class makes the tree (a tree panel in Classic, a tree grid in Modern) and the splitter
 * between the two, and implements the small methods that tell how the tree is scrolled, how high its
 * rows and its header are, and which row is selected. Those are listed at the end of this class.
 *
 * ## How the two sides stay together
 *
 * - Both have the same rows: the rows of the tree are the nodes that its store has in its flat data,
 *   and the timeline reads the same list.
 * - The tree scrolls vertically and tells the timeline how far ({@link NC.gantt.Timeline#setScrollTop});
 *   the wheel and the drag on the timeline are sent to the tree. The timeline scrolls horizontally by
 *   itself.
 * - `rowHeight` and the height of the header are set on the tree with a style sheet and then
 *   measured, and the timeline gets the measured numbers, so the bars are in line with the rows
 *   whatever the theme adds to a row (a border, for example).
 */
Ext.define('NC.gantt.GanttMixin', {
    mixinId: 'ganttchart',

    requires: [
        'Ext.Array',
        'Ext.Function',
        'Ext.Object',
        'Ext.String',
        'Ext.data.StoreManager',
        'Ext.util.CSS',
        'NC.gantt.Timeline',
        'NC.schedule.Scheduler',
        'NC.schedule.Validator'
    ],

    /**
     * @event taskselect
     * Fires when a task is selected, in the tree or by clicking its bar, or with {@link #selectTask}.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Task} task The task, or `null` when the selection was cleared.
     */

    /**
     * @event zoomchange
     * Fires after the zoom changed.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {String} level The zoom level.
     */

    /**
     * @event beforetaskchange
     * Fires before the user (or {@link #applyTaskChanges}) changes a task: a bar was moved, resized or
     * given another progress, or a cell of the tree was edited. Return `false` to not change it. The
     * `changes` can be adjusted by the listener.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Task} task The task.
     * @param {Object} changes The fields that are going to change, with their new values: `name`,
     * `duration`, `percentDone`, or `constraintType` and `constraintDate` (a task that is moved, or whose
     * start is edited, gets a "start no earlier than" constraint; an empty start clears it).
     */

    /**
     * @event taskchange
     * Fires after a task changed, once the project has been scheduled again, so the dates of the task
     * (and of the others) are the new ones.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Task} task The task.
     * @param {Object} changes The fields that changed, as they were set.
     */

    /**
     * @event beforedependencyadd
     * Fires before a link is added (dragged from the bar of a task to another one, from the menu of a
     * task, or with {@link #addDependency}). Return `false` to not add it. Only links that the validator
     * accepts get here.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Task} from The task that the link starts at.
     * @param {NC.schedule.Task} to The task that it goes to.
     * @param {Object} data The fields of the new link: `from`, `to`, `type` and `lag`. The listener can
     * change the lag.
     */

    /**
     * @event dependencyadd
     * Fires after a link was added to the dependency store.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Dependency} dependency The new link.
     */

    /**
     * @event dependencyremove
     * Fires after a link was removed (Delete, the menu of a link, or {@link #removeDependency}).
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Dependency} dependency The link that was removed.
     */

    /**
     * @event dependencychange
     * Fires after the lag of a link was changed.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Dependency} dependency The link.
     * @param {Object} changes `{ lag }`.
     */

    /**
     * @event dependencyreject
     * Fires when a link cannot be made: it would make a loop, it is there already, or it goes to or from
     * a summary.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Task} from The task that the link would start at.
     * @param {NC.schedule.Task} to The task that it would go to.
     * @param {String} message Why.
     */

    /**
     * @event dependencyselect
     * Fires when a link is selected (by a click on it), or when the selection is cleared.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {NC.schedule.Dependency} dependency The link, or `null`.
     */

    /**
     * @event schedulechange
     * Fires after the project was scheduled again.
     * @param {NC.gantt.Gantt} gantt This chart.
     * @param {Object} result The result of `NC.schedule.Scheduler.schedule`.
     */

    // The fields of a task that make the schedule change when they change.
    ganttInputFields: ['name', 'duration', 'milestone', 'constraintType', 'constraintDate', 'percentDone'],

    config: {
        /**
         * @cfg {NC.schedule.TaskStore} taskStore
         * The tasks. A task with subtasks is a summary.
         */
        taskStore: null,

        /**
         * @cfg {NC.schedule.DependencyStore} dependencyStore
         * The links between the tasks. Only `'FS'` links are drawn.
         */
        dependencyStore: null,

        /**
         * @cfg {NC.schedule.Calendar/Object} calendar
         * The working calendar (Monday to Friday by default): the days that are not worked are shaded.
         */
        calendar: null,

        /**
         * @cfg {Date/String} projectStart
         * The start of the project, for the scheduler (today by default: pass it for a result that is
         * the same every day).
         */
        projectStart: null,

        /**
         * @cfg {Number} rowHeight
         * Height of a row of the tree and of the timeline.
         */
        rowHeight: 28,

        /**
         * @cfg {String} zoomLevel
         * `'day'`, `'week'`, `'month'` or `'quarter'`.
         */
        zoomLevel: 'week',

        /**
         * @cfg {Object[]} columns
         * The columns of the tree. The default is the name, the start, the end, the duration and the
         * progress of a task.
         */
        columns: null,

        /**
         * @cfg {Boolean} showCriticalPath
         * `true` to draw the critical tasks and links in red.
         */
        showCriticalPath: true,

        /**
         * @cfg {Boolean} showToday
         * `true` to draw a line at today.
         */
        showToday: true,

        /**
         * @cfg {Boolean} showNonWorkingTime
         * `true` to shade the days that are not worked.
         */
        showNonWorkingTime: true,

        /**
         * @cfg {Boolean} showLabels
         * `true` to write the name of a task next to its bar when there is room.
         */
        showLabels: true,

        /**
         * @cfg {Boolean} readOnly
         * `true` to not let the user change anything: the bars cannot be dragged and the cells of the
         * tree cannot be edited. {@link #applyTaskChanges} and the other methods still work, as the
         * `setValue` of a field does.
         */
        readOnly: false,

        /**
         * @cfg {Boolean} snapToDay
         * `true` to make a task that is moved start on a working day (the nearest one in the direction
         * of the move). With `false` it can be put on any day, though the scheduler still does not
         * start a task on a day that is not worked.
         */
        snapToDay: true,

        /**
         * @cfg {Boolean} showDependencyErrors
         * `true` to show a message with the reason when a link cannot be made (a loop, for example). The
         * {@link #event-dependencyreject} event fires either way.
         */
        showDependencyErrors: true,

        /**
         * @cfg {Boolean} autoSchedule
         * `true` to run the scheduler (and write the results to the records) whenever the tasks or the
         * links change. With `false` the chart only draws what the records have.
         */
        autoSchedule: true,

        /**
         * @cfg {Number} treeWidth
         * The width of the tree, in pixels (the user can drag the splitter).
         */
        treeWidth: 540,

        /**
         * @cfg {Object} styles
         * The colors of the timeline (see {@link NC.gantt.Timeline#cfg-styles}).
         */
        styles: {}
    },

    applyTaskStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyDependencyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    updateTaskStore: function (store) {
        var me = this;

        Ext.destroy(me.ganttTaskListeners);
        me.ganttTaskListeners = null;

        if (store) {
            me.ganttTaskListeners = store.on({
                nodeappend: 'requestGanttSchedule',
                nodeinsert: 'requestGanttSchedule',
                noderemove: 'requestGanttSchedule',
                rootchange: 'requestGanttSchedule',
                load: 'requestGanttSchedule',
                update: 'onGanttTaskUpdate',
                scope: me,
                destroyable: true
            });
        }

        me.requestGanttSchedule();
    },

    updateDependencyStore: function (store) {
        var me = this;

        Ext.destroy(me.ganttLinkListeners);
        me.ganttLinkListeners = null;

        if (store) {
            me.ganttLinkListeners = store.on({
                datachanged: 'requestGanttSchedule',
                refresh: 'requestGanttSchedule',
                update: 'requestGanttSchedule',
                scope: me,
                destroyable: true
            });
        }

        me.requestGanttSchedule();
    },

    updateCalendar: function (calendar) {
        this.requestGanttSchedule();

        if (this.ganttTimeline) {
            this.ganttTimeline.setCalendar(calendar);
        }
    },

    updateProjectStart: function () {
        this.requestGanttSchedule();
    },

    updateAutoSchedule: function () {
        this.requestGanttSchedule();
    },

    updateRowHeight: function () {
        if (this.ganttReady) {
            this.syncGanttSizes();
        }
    },

    updateShowCriticalPath: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setShowCriticalPath(value);
        }
    },

    updateShowToday: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setShowToday(value);
        }
    },

    updateShowNonWorkingTime: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setShowNonWorkingTime(value);
        }
    },

    updateShowLabels: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setShowLabels(value);
        }
    },

    updateReadOnly: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setReadOnly(value);
        }

        // The cells of the tree ask whether they can be edited each time (see canEditGanttCell).
    },

    updateSnapToDay: function (value) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setSnapToDay(value);
        }
    },

    updateStyles: function (styles) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setStyles(styles);
        }
    },

    updateZoomLevel: function (level) {
        // Not when it is the timeline that changed it (a fit to the project, for example).
        if (this.ganttTimeline && !this.ganttZoomSync) {
            this.ganttTimeline.zoomTo(level);
        }
    },

    // ---------------------------------------------------------------------------------------
    // Building

    /**
     * Makes the timeline, with the configs that it shares with the chart.
     * @return {Object} Its config.
     * @protected
     */
    createGanttTimeline: function () {
        var me = this;

        return {
            xtype: 'nc-gantttimeline',
            itemId: 'timeline',
            flex: 1,
            taskStore: me.getTaskStore(),
            dependencyStore: me.getDependencyStore(),
            calendar: me.getCalendar(),
            rowHeight: me.getRowHeight(),
            zoomLevel: me.getZoomLevel(),
            showCriticalPath: me.getShowCriticalPath(),
            showToday: me.getShowToday(),
            showNonWorkingTime: me.getShowNonWorkingTime(),
            showLabels: me.getShowLabels(),
            styles: me.getStyles(),
            readOnly: me.getReadOnly(),
            snapToDay: me.getSnapToDay(),
            linkValidator: Ext.bind(me.validateDependency, me),
            listeners: {
                linkcreate: me.onGanttLinkCreate,
                linkselect: me.onGanttLinkSelect,
                linkedit: me.onGanttLinkEdit,
                linkdelete: me.onGanttLinkDelete,
                linkmenu: me.onGanttLinkMenu,
                linkpick: me.onGanttLinkPick,
                taskedit: me.onGanttTimelineEdit,
                rowselect: me.onGanttRowSelect,
                verticalscroll: me.onGanttVerticalScroll,
                zoomrequest: me.onGanttZoomRequest,
                zoomchange: me.onGanttZoomChange,
                scope: me
            }
        };
    },

    /**
     * Gets the columns of the tree.
     * @return {Object[]}
     * @protected
     */
    getGanttColumns: function () {
        var me = this;

        // With the columns of the user, what can be edited is up to them (an `editor` in a column), and
        // the edits are still sent through the chart.
        return me.getColumns() || [
            { xtype: 'treecolumn', text: 'Task', dataIndex: 'name', flex: 1, minWidth: 150, editable: true, editor: me.getGanttEditor('text') },
            { xtype: 'datecolumn', text: 'Start', dataIndex: 'start', format: 'Y-m-d', width: 96, editable: true, editor: me.getGanttEditor('date') },
            { xtype: 'datecolumn', text: 'End', dataIndex: 'end', format: 'Y-m-d', width: 96 },
            { text: 'Days', dataIndex: 'duration', width: 64, editable: true, editor: me.getGanttEditor('days') },
            // The progress of a summary is an average: shown without decimals.
            { text: '% done', dataIndex: 'percentDone', width: 76, formatter: 'number("0")', editable: true, editor: me.getGanttEditor('percent') }
        ];
    },

    /**
     * Starts the chart once the tree and the timeline are drawn: sizes, scrolling, selection.
     * Called by the toolkit class.
     * @protected
     */
    initGantt: function () {
        var me = this;

        me.ganttTimeline = me.getGanttTimeline();
        me.ganttReady = true;

        me.syncGanttSizes();
        me.bindGanttTree();
        me.refresh();
    },

    getGanttTimeline: function () {
        return this.ganttTimeline;
    },

    /**
     * Gives the tree the height of a row and of the header, measures what it got, and tells the
     * timeline. Called at the start and when `rowHeight` changes.
     * @protected
     */
    syncGanttSizes: function (attempt) {
        var me = this,
            timeline = me.ganttTimeline,
            rowHeight = me.getRowHeight(),
            headerHeight = 48,
            fix = me.ganttFix = me.ganttFix || { row: 0, header: 0 };

        me.applyGanttTreeSizes(rowHeight + fix.row, headerHeight + fix.header);

        // After the tree has drawn its rows with the new style sheet.
        Ext.defer(function () {
            var row, header;

            if (me.destroyed || !timeline || timeline.destroyed) {
                return;
            }

            row = me.measureGanttRow();
            header = me.measureGanttHeader();

            // A theme can add a border or a padding to what the style sheet asks for: the difference is
            // taken away once, so the rows get the height that was asked.
            if (!attempt && ((row && row !== rowHeight) || (header && header !== headerHeight))) {
                fix.row += row ? rowHeight - row : 0;
                fix.header += header ? headerHeight - header : 0;
                me.syncGanttSizes(1);

                return;
            }

            timeline.setRowHeight(row || rowHeight);
            timeline.setHeaderHeight(header || headerHeight);
            timeline.setScrollTop(me.getGanttScrollTop());
        }, attempt ? 250 : 60);
    },

    // ---------------------------------------------------------------------------------------
    // Scheduling

    onGanttTaskUpdate: function (store, record, operation, modifiedFieldNames) {
        var me = this;

        if (me.ganttScheduling) {
            return;
        }

        if (!me.getAutoSchedule() || !modifiedFieldNames ||
            Ext.Array.intersect(modifiedFieldNames, me.ganttInputFields).length) {
            me.requestGanttSchedule();
        }
    },

    /**
     * Asks for the project to be scheduled a moment from now (changes that come together make one).
     * @private
     */
    requestGanttSchedule: function () {
        var me = this;

        if (me.ganttReady && !me.destroyed) {
            me.ganttBuffered = me.ganttBuffered || Ext.Function.createBuffered(me.refresh, 60, me);
            me.ganttBuffered();
        }
    },

    /**
     * Schedules the project (if {@link #autoSchedule} is on) and draws it again. This happens by
     * itself when the tasks or the links change; call it after a change that the chart cannot see (a
     * record changed with `silent: true`).
     */
    refresh: function () {
        var me = this,
            result;

        if (!me.ganttReady || me.destroyed) {
            return;
        }

        // The scheduler writes to the records, which must not start another round.
        me.ganttScheduling = true;

        try {
            result = NC.schedule.Scheduler.schedule(me.getTaskStore(), me.getDependencyStore(), {
                projectStart: me.getProjectStart(),
                calendar: me.getCalendar() || undefined,
                write: me.getAutoSchedule()
            });
        }
        finally {
            me.ganttScheduling = false;
        }

        me.ganttResult = result;
        me.ganttTimeline.setScheduleResult(result);
        me.fireEvent('schedulechange', me, result);
        me.flushGanttChanges();
    },

    // ---------------------------------------------------------------------------------------
    // Editing

    /**
     * Changes a task. This is what dragging a bar and editing a cell of the tree do, and it can be used
     * from code too: {@link #beforetaskchange} fires (and can cancel it), the fields are set, the
     * project is scheduled again a moment later, and then {@link #taskchange} fires.
     *
     *     gantt.applyTaskChanges(task, { duration: 5, percentDone: 40 });
     *
     * @param {NC.schedule.Task/String/Number} task The task, or its id.
     * @param {Object} changes The fields to set (`name`, `duration`, `percentDone`, `constraintType`,
     * `constraintDate`). A field that already has that value is left out.
     * @return {Boolean} `false` if a listener of `beforetaskchange` cancelled it, `true` otherwise (also
     * when there was nothing to change).
     */
    applyTaskChanges: function (task, changes) {
        var me = this,
            record = task && task.isModel ? task : me.getTaskStore().getNodeById(task),
            actual = {},
            changed = false;

        if (!record) {
            return false;
        }

        Ext.Object.each(changes, function (name, value) {
            var current = record.get(name);

            if (Ext.isDate(current) || Ext.isDate(value) ? !Ext.Date.isEqual(current, value) : current !== value) {
                actual[name] = value;
                changed = true;
            }
        });

        if (!changed) {
            return true;
        }

        if (me.fireEvent('beforetaskchange', me, record, actual) === false) {
            return false;
        }

        me.ganttPending = me.ganttPending || [];
        me.ganttPending.push({ task: record, changes: actual });

        // One update of the record: the store tells us (and the timeline) once, and the scheduler runs
        // a moment later, for this and for what else changed meanwhile.
        record.set(actual);
        me.requestGanttSchedule();

        return true;
    },

    // The project was scheduled again: the changes that waited for it are told.
    flushGanttChanges: function () {
        var me = this,
            pending = me.ganttPending;

        if (pending && pending.length) {
            me.ganttPending = [];

            Ext.Array.each(pending, function (item) {
                me.fireEvent('taskchange', me, item.task, item.changes);
            });
        }
    },

    /**
     * Moves a task so it starts on a date. The task gets a "start no earlier than" constraint (the
     * scheduler may still start it later if what it follows ends later). With {@link #snapToDay} the
     * date is moved to a working day first.
     * @param {NC.schedule.Task/String/Number} task The task, or its id.
     * @param {Date} date
     * @return {Boolean} See {@link #applyTaskChanges}.
     */
    moveTask: function (task, date) {
        return this.applyTaskChanges(task, this.ganttTimeline.getMoveChanges(date, 1));
    },

    /**
     * Changes the duration of a task so it ends on a day: the working days from its start to that day.
     * @param {NC.schedule.Task/String/Number} task The task, or its id.
     * @param {Date} endDate
     * @return {Boolean} See {@link #applyTaskChanges}.
     */
    resizeTask: function (task, endDate) {
        var record = task && task.isModel ? task : this.getTaskStore().getNodeById(task),
            start = record && record.get('start');

        return start ? this.applyTaskChanges(record, this.ganttTimeline.getResizeChanges(start, endDate)) : false;
    },

    /**
     * Removes the "start no earlier than" constraint of a task (the one that moving it put).
     * @param {NC.schedule.Task/String/Number} task The task, or its id.
     * @return {Boolean} See {@link #applyTaskChanges}.
     */
    clearTaskConstraint: function (task) {
        return this.applyTaskChanges(task, { constraintType: null, constraintDate: null });
    },

    // A bar was dragged.
    onGanttTimelineEdit: function (timeline, record, changes) {
        this.applyTaskChanges(record, changes);
    },

    /**
     * Tells whether a cell of the tree can be edited now: not when the chart is read only, and not the
     * start, the duration or the progress of a summary (the scheduler works them out) or the duration or
     * progress of a milestone.
     * @param {NC.schedule.Task} record
     * @param {String} field The `dataIndex` of the column.
     * @return {Boolean}
     * @protected
     */
    canEditGanttCell: function (record, field) {
        var me = this;

        if (me.getReadOnly() || !record) {
            return false;
        }

        if (field === 'name') {
            return true;
        }

        if (record.hasChildNodes()) {
            return false;
        }

        return field === 'start' || (!record.get('milestone') && (field === 'duration' || field === 'percentDone'));
    },

    /**
     * Gets what an edit of a cell changes, in the fields of the task.
     * @param {NC.schedule.Task} record
     * @param {String} field The `dataIndex` of the column.
     * @param {Object} value What the user entered.
     * @return {Object} The changes (empty if the value is not usable).
     * @private
     */
    getGanttCellChanges: function (record, field, value) {
        var me = this,
            number;

        switch (field) {
            case 'name':
                value = Ext.String.trim(String(value === null || value === undefined ? '' : value));

                return value ? { name: value } : {};
            case 'start':
                // No date takes the constraint away: the task starts when the scheduler says.
                return Ext.isDate(value) ? me.ganttTimeline.getMoveChanges(value, 1) : { constraintType: null, constraintDate: null };
            case 'duration':
                number = parseInt(value, 10);

                return number >= 1 ? { duration: number } : {};
            case 'percentDone':
                number = parseFloat(value);

                return isNaN(number) ? {} : { percentDone: Math.max(0, Math.min(100, number)) };
            default:
                return {};
        }
    },

    /**
     * Sends the edit of a cell of the tree through {@link #applyTaskChanges}. The toolkit class calls it
     * when the editor is done, and does not let the editor write to the record by itself (the start, for
     * one, is not a field to write: it becomes a constraint).
     * @param {NC.schedule.Task} record
     * @param {String} field The `dataIndex` of the column.
     * @param {Object} value What the user entered.
     * @protected
     */
    completeGanttCellEdit: function (record, field, value) {
        this.applyTaskChanges(record, this.getGanttCellChanges(record, field, value));
    },

    /**
     * Gets the schedule that was calculated the last time.
     * @return {Object} The result of `NC.schedule.Scheduler.schedule`.
     */
    getScheduleResult: function () {
        return this.ganttResult || null;
    },

    // ---------------------------------------------------------------------------------------
    // Dependencies

    getGanttTask: function (task) {
        return task && task.isModel ? task : this.getTaskStore().getNodeById(task);
    },

    /**
     * Tells why a link from one task to another cannot be made (a loop, a summary, a link that is there
     * already), using `NC.schedule.Validator` on the project with the new link added.
     * @param {NC.schedule.Task/String/Number} from The task that the link starts at, or its id.
     * @param {NC.schedule.Task/String/Number} to The task that it goes to, or its id.
     * @return {String} The reason, or `null` if the link can be made.
     */
    validateDependency: function (from, to) {
        var me = this,
            validator = NC.schedule.Validator,
            scheduler = NC.schedule.Scheduler,
            source = me.getGanttTask(from),
            target = me.getGanttTask(to),
            tasks, links, known, errors, found = null;

        if (!source || !target) {
            return 'Both tasks are needed';
        }

        tasks = scheduler.readTasks(me.getTaskStore());
        links = scheduler.readLinks(me.getDependencyStore());

        // What was wrong already (if anything) is not the fault of the new link.
        known = {};
        Ext.Array.each(validator.validate(tasks, links), function (error) {
            known[error.message] = true;
        });

        links.push({ fromKey: String(source.getId()), toKey: String(target.getId()), type: 'FS', lag: 0 });
        errors = validator.validate(tasks, links);

        Ext.Array.each(errors, function (error) {
            if (!known[error.message]) {
                found = error.message;

                return false;
            }
        });

        return found;
    },

    /**
     * Makes a finish-to-start link from one task to another, if the project allows it.
     * {@link #beforedependencyadd} fires first (and can cancel it or change the lag), then the link is
     * added, the project is scheduled again and {@link #dependencyadd} fires. A link that the validator
     * rejects fires {@link #dependencyreject} (and shows the reason if {@link #showDependencyErrors} is
     * on).
     *
     * @param {NC.schedule.Task/String/Number} from The task that the link starts at, or its id.
     * @param {NC.schedule.Task/String/Number} to The task that it goes to, or its id.
     * @param {Number} [lag=0] Working days between the end of the first and the start of the second
     * (negative for an overlap).
     * @return {NC.schedule.Dependency} The new link, or `null` if it was not made.
     */
    addDependency: function (from, to, lag) {
        var me = this,
            source = me.getGanttTask(from),
            target = me.getGanttTask(to),
            message = me.validateDependency(source, target),
            data;

        if (message) {
            me.fireEvent('dependencyreject', me, source, target, message);

            if (me.getShowDependencyErrors()) {
                Ext.Msg.alert('The link was not made', Ext.String.htmlEncode(message));
            }

            return null;
        }

        data = { from: source.getId(), to: target.getId(), type: 'FS', lag: lag || 0 };

        if (me.fireEvent('beforedependencyadd', me, source, target, data) === false) {
            return null;
        }

        data = me.getDependencyStore().add(data)[0];
        me.fireEvent('dependencyadd', me, data);
        me.selectDependency(data);

        return data;
    },

    /**
     * Removes a link.
     * @param {NC.schedule.Dependency/String/Number} dependency The link, or its id.
     * @return {Boolean} `true` if it was removed.
     */
    removeDependency: function (dependency) {
        var me = this,
            store = me.getDependencyStore(),
            record = dependency && dependency.isModel ? dependency : store.getById(dependency);

        if (!record) {
            return false;
        }

        if (me.ganttLinkId === record.getId()) {
            me.selectDependency(null);
        }

        store.remove(record);
        me.fireEvent('dependencyremove', me, record);

        return true;
    },

    /**
     * Removes all the links that start or end at a task.
     * @param {NC.schedule.Task/String/Number} task The task, or its id.
     * @return {Number} How many were removed.
     */
    removeTaskDependencies: function (task) {
        var me = this,
            id = String(me.getGanttTask(task).getId()),
            found = me.getDependencyStore().queryBy(function (link) {
                return String(link.get('from')) === id || String(link.get('to')) === id;
            }).getRange();

        Ext.Array.each(found, function (link) {
            me.removeDependency(link);
        });

        return found.length;
    },

    /**
     * Selects a link (it is drawn thicker); Delete removes it.
     * @param {NC.schedule.Dependency} dependency The link, or `null` to select none.
     */
    selectDependency: function (dependency) {
        var me = this,
            id = dependency ? dependency.getId() : null;

        if (id !== me.ganttLinkId) {
            me.ganttLinkId = id;
            me.ganttTimeline.setSelectedLinkId(id);
            me.fireEvent('dependencyselect', me, dependency || null);
        }
    },

    /**
     * Gets the link that is selected.
     * @return {NC.schedule.Dependency} `null` if there is none.
     */
    getSelectedDependency: function () {
        var id = this.ganttLinkId;

        return id === null || id === undefined ? null : this.getDependencyStore().getById(id);
    },

    /**
     * Asks for the lag of a link (working days, negative for an overlap) and changes it.
     * @param {NC.schedule.Dependency} dependency
     */
    editDependencyLag: function (dependency) {
        var me = this,
            store = me.getTaskStore(),
            from = store.getNodeById(dependency.get('from')),
            to = store.getNodeById(dependency.get('to'));

        Ext.Msg.prompt('Lag of the link',
            'Working days from the end of "' + Ext.String.htmlEncode(from ? from.get('name') : dependency.get('from')) +
            '" to the start of "' + Ext.String.htmlEncode(to ? to.get('name') : dependency.get('to')) +
            '" (negative: they overlap)', function (button, text) {
                var value = Ext.String.trim(String(text));

                if (button !== 'ok' || me.destroyed) {
                    return;
                }

                if (!/^-?\d+$/.test(value)) {
                    Ext.Msg.alert('The lag was not changed', 'The lag has to be a whole number of days.');

                    return;
                }

                me.applyDependencyLag(dependency, parseInt(value, 10));
            }, me, false, String(dependency.get('lag')));
    },

    /**
     * Changes the lag of a link: {@link #dependencychange} fires and the project is scheduled again.
     * @param {NC.schedule.Dependency} dependency
     * @param {Number} lag Working days.
     */
    applyDependencyLag: function (dependency, lag) {
        var me = this;

        if (dependency.get('lag') !== lag) {
            dependency.set('lag', lag);
            me.fireEvent('dependencychange', me, dependency, { lag: lag });
        }
    },

    // ---- What the timeline tells

    // A link was dragged from the end of a bar and let go over another one.
    onGanttLinkCreate: function (timeline, from, to) {
        this.addDependency(from, to);
    },

    onGanttLinkSelect: function (timeline, dependency) {
        this.selectDependency(dependency);
    },

    onGanttLinkEdit: function (timeline, dependency) {
        this.selectDependency(dependency);
        this.editDependencyLag(dependency);
    },

    onGanttLinkDelete: function (timeline, dependency) {
        this.removeDependency(dependency);
    },

    onGanttLinkMenu: function (timeline, dependency, xy) {
        var me = this;

        if (!me.getReadOnly()) {
            me.showGanttMenu([{
                text: 'Edit the lag...',
                handler: function () {
                    me.editDependencyLag(dependency);
                }
            }, {
                text: 'Delete the link',
                handler: function () {
                    me.removeDependency(dependency);
                }
            }], xy);
        }
    },

    // The menu of a task of the tree. Also what the context menu key opens, so linking can be done
    // without the mouse.
    showGanttTaskMenu: function (task, xy) {
        var me = this;

        if (me.getReadOnly() || !task) {
            return;
        }

        me.showGanttMenu([{
            text: 'Add predecessor...',
            handler: function () {
                me.startLinkFrom(task, 'predecessor');
            }
        }, {
            text: 'Add successor...',
            handler: function () {
                me.startLinkFrom(task, 'successor');
            }
        }, {
            text: 'Remove all the links of this task',
            handler: function () {
                me.removeTaskDependencies(task);
            }
        }], xy);
    },

    // ---- Picking the other task

    /**
     * Asks the user to click the other task of a link: a message is shown over the timeline, and the
     * next click on a bar or on a row of the tree makes the link. Esc gives it up.
     * @param {NC.schedule.Task/String/Number} task The task that has the link.
     * @param {String} role What the task that is picked is to it: `'predecessor'` (the link goes from the
     * picked task to this one) or `'successor'`.
     */
    startLinkFrom: function (task, role) {
        var me = this,
            record = me.getGanttTask(task);

        if (!record) {
            return;
        }

        me.cancelLink();
        me.ganttPick = { task: record, role: role };
        me.ganttTimeline.setPickText('Click the ' + role + ' of "' + Ext.String.ellipsis(String(record.get('name') || ''), 30) +
            '" (Esc cancels)');
        Ext.getDoc().on('keydown', me.onGanttPickKey, me);
    },

    /**
     * Gives up the picking that {@link #startLinkFrom} started.
     */
    cancelLink: function () {
        var me = this;

        if (me.ganttPick) {
            me.ganttPick = null;
            Ext.getDoc().un('keydown', me.onGanttPickKey, me);

            if (me.ganttTimeline && !me.ganttTimeline.destroyed) {
                me.ganttTimeline.setPickText(null);
            }
        }
    },

    onGanttPickKey: function (e) {
        if (e.getKey() === e.ESC) {
            this.cancelLink();
        }
    },

    // The task that was picked: the link is made, and the picking is over.
    completeGanttPick: function (other) {
        var me = this,
            pick = me.ganttPick;

        if (!pick || other === pick.task) {
            return;
        }

        me.cancelLink();

        if (pick.role === 'predecessor') {
            me.addDependency(other, pick.task);
        }
        else {
            me.addDependency(pick.task, other);
        }
    },

    onGanttLinkPick: function (timeline, task) {
        this.completeGanttPick(task);
    },

    // ---------------------------------------------------------------------------------------
    // Selection

    /**
     * Gets the task that is selected.
     * @return {NC.schedule.Task} `null` if there is none.
     */
    getSelectedTask: function () {
        return this.getGanttTreeSelection();
    },

    /**
     * Selects a task: its row is selected in the tree and its bar is marked.
     * @param {String/Number} id The id of the task, or `null` to select nothing.
     */
    selectTask: function (id) {
        var store = this.getTaskStore(),
            node = id === null || id === undefined ? null : store.getNodeById(id);

        this.selectGanttTreeNode(node);
    },

    // The tree selected a row.
    onGanttTreeSelect: function (record) {
        var me = this;

        me.ganttTimeline.setSelectedId(record ? record.getId() : null);
        me.fireEvent('taskselect', me, record || null);

        // Asked for the other task of a link: a row of the tree is an answer too.
        if (me.ganttPick && record) {
            me.completeGanttPick(record);
        }
    },

    // A bar or a row of the timeline was clicked.
    onGanttRowSelect: function (timeline, record) {
        this.selectGanttTreeNode(record);
    },

    // ---------------------------------------------------------------------------------------
    // Scrolling and zoom

    // The tree scrolled: the timeline follows.
    onGanttTreeScroll: function (scroller, x, y) {
        if (this.ganttTimeline) {
            this.ganttTimeline.setScrollTop(y);
        }
    },

    // The user scrolled on the timeline: the tree does it.
    onGanttVerticalScroll: function (timeline, distance) {
        this.scrollGanttTreeBy(distance);
    },

    onGanttZoomRequest: function (timeline, step) {
        if (step > 0) {
            this.zoomIn();
        }
        else {
            this.zoomOut();
        }
    },

    // The timeline zoomed: the config follows it (the level, or the nearest one after a fit).
    onGanttZoomChange: function (timeline, level) {
        var me = this;

        me.ganttZoomSync = true;
        me.setZoomLevel(level);
        me.ganttZoomSync = false;

        me.fireEvent('zoomchange', me, level);
    },

    /**
     * Zooms in a step (days are wider).
     */
    zoomIn: function () {
        this.ganttTimeline.zoomTo(this.ganttTimeline.getAxis().getNextLevel(1));
    },

    /**
     * Zooms out a step.
     */
    zoomOut: function () {
        this.ganttTimeline.zoomTo(this.ganttTimeline.getAxis().getNextLevel(-1));
    },

    /**
     * Zooms to a level, keeping the date in the middle of the view where it is.
     * @param {String} level `'day'`, `'week'`, `'month'` or `'quarter'`.
     */
    zoomTo: function (level) {
        this.ganttTimeline.zoomTo(level);
    },

    /**
     * Zooms and scrolls so the whole project is in view.
     */
    fitProject: function () {
        this.ganttTimeline.fitProject();
    },

    /**
     * Scrolls the timeline so a date is at its left edge, or in its middle.
     * @param {Date} date
     * @param {Boolean} [center=false]
     */
    scrollToDate: function (date, center) {
        this.ganttTimeline.scrollToDate(date, center);
    },

    /**
     * Scrolls so a task is in view, in the tree and in the timeline.
     * @param {String/Number} id The id of the task.
     */
    scrollToTask: function (id) {
        var node = this.getTaskStore().getNodeById(id);

        if (node) {
            node.bubble(function (ancestor) {
                if (ancestor !== node && !ancestor.isRoot() && !ancestor.isExpanded()) {
                    ancestor.expand();
                }
            });

            this.ensureGanttVisible(node);

            if (node.get('start')) {
                this.ganttTimeline.scrollToDate(node.get('start'), true);
            }
        }
    },

    /**
     * Gets the timeline (an `nc-gantttimeline`).
     * @return {NC.gantt.Timeline}
     */
    getTimeline: function () {
        return this.ganttTimeline;
    },

    destroyGantt: function () {
        var me = this;

        me.cancelLink();
        Ext.destroy(me.ganttMenu);
        me.ganttMenu = null;
        me.ganttReady = false;
        Ext.destroy(me.ganttTaskListeners, me.ganttLinkListeners, me.ganttScrollListener);
        me.ganttTaskListeners = me.ganttLinkListeners = me.ganttScrollListener = null;

        if (me.ganttSheet) {
            Ext.util.CSS.removeStyleSheet(me.ganttSheet);
            me.ganttSheet = null;
        }
    }

    // ---------------------------------------------------------------------------------------
    // What the toolkit class has to implement:
    //
    // bindGanttTree()                  listen to the scroll and the selection of the tree
    // applyGanttTreeSizes(row, header) give the tree rows and a header of that height
    // measureGanttRow()                the height of a row of the tree, as it is
    // measureGanttHeader()             the distance from the top of the chart to the top of the first
    //                                  row (the header and what is around it), as it is
    // getGanttScrollTop()              how far the tree is scrolled
    // scrollGanttTreeBy(distance)      scroll the tree
    // getGanttTreeSelection()          the selected task
    // selectGanttTreeNode(node)        select a task
    // ensureGanttVisible(node)         scroll the tree to a task
    // getGanttEditor(kind)             the editor of a column: kind is 'text', 'date', 'days' or 'percent'
    // showGanttMenu(items, xy)         show a menu of `{ text, handler }` items at a place of the page
    //                                  (and call showGanttTaskMenu(task, xy) from the context menu of a
    //                                  row of the tree)
    //
    // and, to let the cells be edited: ask canEditGanttCell(record, dataIndex) before an edit starts, and
    // when it is done call completeGanttCellEdit(record, dataIndex, value) and stop the editor from
    // writing the value itself.
});
