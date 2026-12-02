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
        'Ext.data.StoreManager',
        'Ext.util.CSS',
        'NC.gantt.Timeline',
        'NC.schedule.Scheduler'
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
         * `true` to not let the user change anything. (This stage of the chart only shows the project,
         * so nothing can be changed yet.)
         */
        readOnly: false,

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
            listeners: {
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
        return this.getColumns() || [
            { xtype: 'treecolumn', text: 'Task', dataIndex: 'name', flex: 1, minWidth: 150 },
            { xtype: 'datecolumn', text: 'Start', dataIndex: 'start', format: 'Y-m-d', width: 96 },
            { xtype: 'datecolumn', text: 'End', dataIndex: 'end', format: 'Y-m-d', width: 96 },
            { text: 'Days', dataIndex: 'duration', width: 64 },
            // The progress of a summary is an average: shown without decimals.
            { text: '% done', dataIndex: 'percentDone', width: 76, formatter: 'number("0")' }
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
    },

    /**
     * Gets the schedule that was calculated the last time.
     * @return {Object} The result of `NC.schedule.Scheduler.schedule`.
     */
    getScheduleResult: function () {
        return this.ganttResult || null;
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
});
