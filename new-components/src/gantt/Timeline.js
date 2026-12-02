/**
 * The right half of a Gantt chart: a two-row time header, a bar for every task, and the links between
 * them, drawn with `Ext.draw`. It is the same class in Classic and Modern. {@link NC.gantt.Gantt}
 * puts it next to the task tree and keeps the two together; it can also be used on its own with a
 * list of rows of its own height.
 *
 * ## Which rows
 *
 * The rows are the nodes that the tree store has in its flat data (the ones whose parents are open):
 * row `i` is `taskStore.getAt(i)`, the same as the row `i` of a tree that shows that store. A row is
 * `rowHeight` pixels high, under a header that is `headerHeight` pixels high. The timeline does not
 * scroll the rows itself: it is told how far they are scrolled with {@link #setScrollTop}, and it
 * asks for more with the {@link #event-verticalscroll} event when the user turns the wheel or drags
 * on it. Horizontally it scrolls itself, with a scrollbar of its own under the bars.
 *
 * ## What is drawn
 *
 * Only what is in view: the rows between the top and the bottom, and the dates between the left and
 * the right, which makes it as quick with a thousand tasks as with ten. It is drawn again, at most
 * once every few milliseconds, when the scroll or the data change.
 *
 * - **Bars** go from the `start` to the `end` of a task (the fields that `NC.schedule.Scheduler`
 *   writes), with the part that is done in a darker color. A summary task is a bracket and a
 *   milestone is a diamond. The critical ones are red.
 * - **Links** are arrows from the end of a task to the start of the next, routed around the bars. A
 *   link to a task that is inside a closed summary goes to the row of that summary.
 * - **Shading** of the days that are not worked (weekends and the holidays of the calendar), and a
 *   line for today.
 *
 * The chart does its own hit testing, as the one of the draw package does not know about scrolling.
 */
Ext.define('NC.gantt.Timeline', {
    extend: 'Ext.draw.Container',
    xtype: 'nc-gantttimeline',

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.Function',
        'Ext.Object',
        'Ext.String',
        'Ext.data.StoreManager',
        'Ext.draw.Container',
        'Ext.draw.TextMeasurer',
        'NC.gantt.Geometry',
        'NC.gantt.TimeAxis',
        'NC.schedule.Calendar'
    ],

    /**
     * @event rowselect
     * Fires when the user clicks a row or a bar.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Task} task The task of the row.
     */

    /**
     * @event verticalscroll
     * Fires when the user asks to scroll the rows, with the wheel or by dragging. The timeline does
     * not scroll them: whoever has the rows does it (a Gantt scrolls its tree).
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {Number} distance Pixels, positive to scroll down.
     */

    /**
     * @event zoomrequest
     * Fires when the user asks to zoom with Ctrl and the wheel.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {Number} step `1` to zoom in and `-1` to zoom out.
     */

    /**
     * @event zoomchange
     * Fires after the zoom changed.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {String} level The zoom level.
     */

    /**
     * @event taskedit
     * Fires when the user lets go of a bar that was moved, resized or given another progress. The
     * timeline does not change the task: the one that listens does (a Gantt applies it with
     * {@link NC.gantt.GanttMixin#applyTaskChanges}).
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Task} task The task.
     * @param {Object} changes The fields to change: `constraintType` and `constraintDate` for a move,
     * `duration` for a resize, `percentDone` for the progress.
     */

    /**
     * @event linkcreate
     * Fires when the user lets go of a link that was dragged from the end of a bar over another bar
     * (also when the link cannot be made: the one that listens checks it). Nothing is created here: the
     * one that listens does it.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Task} from The task that the link starts at.
     * @param {NC.schedule.Task} to The task that it was let go over.
     */

    /**
     * @event linkselect
     * Fires when the user clicks a link, or clicks away from the selected one.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Dependency} link The link, or `null`.
     */

    /**
     * @event linkedit
     * Fires when the user double clicks a link.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Dependency} link The link.
     */

    /**
     * @event linkmenu
     * Fires when the user right clicks a link.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Dependency} link The link.
     * @param {Number[]} xy Where, on the page.
     */

    /**
     * @event linkdelete
     * Fires when the user presses Delete or Backspace with a link selected.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Dependency} link The link.
     */

    /**
     * @event linkpick
     * Fires, while {@link #pickText} is set, when the user clicks a bar.
     * @param {NC.gantt.Timeline} timeline This timeline.
     * @param {NC.schedule.Task} task The task.
     */

    /**
     * @property {Number} scrollbarHeight
     * Room kept at the bottom for the horizontal scrollbar.
     */
    scrollbarHeight: 16,

    /**
     * @property {String} todayText
     * The label of the line of today.
     */
    todayText: 'Today',

    config: {
        /**
         * @cfg {NC.schedule.TaskStore} taskStore
         * The tasks; the rows are the nodes it has in its flat data.
         */
        taskStore: null,

        /**
         * @cfg {NC.schedule.DependencyStore} dependencyStore
         * The links.
         */
        dependencyStore: null,

        /**
         * @cfg {NC.schedule.Calendar/Object} calendar
         * Tells which days are not worked (Monday to Friday by default).
         */
        calendar: null,

        /**
         * @cfg {Number} rowHeight
         * Height of a row, which has to be the one of the rows of the tree next to it.
         */
        rowHeight: 28,

        /**
         * @cfg {Number} headerHeight
         * Height of the header, which has to be the one of the headers of the tree.
         */
        headerHeight: 48,

        /**
         * @cfg {String} zoomLevel
         * `'day'`, `'week'`, `'month'` or `'quarter'` (see {@link NC.gantt.TimeAxis}).
         */
        zoomLevel: 'week',

        /**
         * @cfg {Number} dayWidth
         * Pixels per day, to zoom between the levels. `null` for the one of the level.
         */
        dayWidth: null,

        /**
         * @cfg {Number} rangePadding
         * Days kept free before the start and after the end of the project.
         */
        rangePadding: 7,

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
         * `true` to write the name of a task to the right of its bar when there is room.
         */
        showLabels: true,

        /**
         * @cfg {Object} styles
         * The colors and the font (a canvas cannot read SASS variables). Any of: `barFill`,
         * `barStroke`, `progressFill`, `criticalFill`, `criticalStroke`, `criticalProgress`,
         * `summaryFill`, `milestoneFill`, `link`, `criticalLink`, `nonWorking`, `today`, `gridLine`,
         * `rowLine`, `selectedRow`, `selected`, `headerFill`, `headerText`, `headerLine`, `text` and
         * `fontFamily`.
         */
        styles: {},

        /**
         * @cfg {Object} scheduleResult
         * The result of `NC.schedule.Scheduler.schedule`: the project dates (they decide how far the
         * scale goes) and the day numbers that tell which links decide the dates.
         */
        scheduleResult: null,

        /**
         * @cfg {String/Number} selectedId
         * The id of the task that is selected (its row is shaded and its bar has a border).
         */
        selectedId: null,

        /**
         * @cfg {Boolean} readOnly
         * `true` to not let the user drag the bars (move, change the duration, change the progress).
         */
        readOnly: false,

        /**
         * @cfg {Boolean} snapToDay
         * `true` to make a bar that is moved start on a working day (the nearest one in the direction
         * of the move). With `false` it can be put on any day.
         */
        snapToDay: true,

        /**
         * @cfg {String/Number} selectedLinkId
         * The id of the link (a record of the dependency store) that is selected: it is drawn thicker.
         */
        selectedLinkId: null,

        /**
         * @cfg {Function} linkValidator
         * Called with the two records of a link that is being dragged (`from`, `to`) and returns the
         * reason why it cannot be made, or `null` if it can. It decides the color of the bar that the
         * link is over and the text of the tip.
         */
        linkValidator: null,

        /**
         * @cfg {String} pickText
         * A text to ask for a task ("Click the predecessor..."): while it is set, a click on a bar fires
         * {@link #event-linkpick} instead of selecting it, and the text is shown over the rows.
         */
        pickText: null
    },

    tlStyleDefaults: {
        linkOk: '#2e7d32',
        linkBad: '#c62828',
        ghostFill: 'rgba(25,118,210,0.35)',
        ghostStroke: '#0d47a1',
        tipFill: '#263238',
        tipText: '#ffffff',
        barFill: '#64b5f6',
        barStroke: '#1976d2',
        progressFill: '#1565c0',
        criticalFill: '#ef9a9a',
        criticalStroke: '#c62828',
        criticalProgress: '#b71c1c',
        summaryFill: '#455a64',
        milestoneFill: '#1565c0',
        link: '#78909c',
        criticalLink: '#c62828',
        nonWorking: '#eef0f3',
        today: '#e53935',
        gridLine: '#e3e6ea',
        rowLine: '#e3e6ea',
        selectedRow: '#e3f2fd',
        selected: '#0d47a1',
        headerFill: '#f4f5f7',
        headerText: '#37474f',
        headerLine: '#c8cbd0',
        text: '#202124',
        fontFamily: 'Arial, Helvetica, sans-serif'
    },

    constructor: function (config) {
        var me = this;

        me.scrollTop = 0;
        me.scrollLeft = 0;
        me.tlLinks = [];
        me.tlBars = [];

        me.axis = Ext.create('NC.gantt.TimeAxis');

        me.callParent([config]);

        me.on('bodyresize', me.onTimelineResize, me);

        // The size may be there already (Modern knows it as it is created).
        if (me.size) {
            me.onTimelineResize(me, me.size);
        }
    },

    applyStyles: function (styles) {
        return Ext.apply({}, styles, this.tlStyleDefaults);
    },

    applyTaskStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyDependencyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyCalendar: function (calendar) {
        return calendar && !calendar.isCalendar && !(calendar instanceof NC.schedule.Calendar)
            ? Ext.create('NC.schedule.Calendar', calendar)
            : calendar;
    },

    updateTaskStore: function (store) {
        var me = this;

        Ext.destroy(me.tlTaskListeners);
        me.tlTaskListeners = null;

        if (store) {
            me.tlTaskListeners = store.on({
                datachanged: 'onTimelineRows',
                refresh: 'onTimelineRows',
                nodeexpand: 'onTimelineRows',
                nodecollapse: 'onTimelineRows',
                nodeappend: 'onTimelineRows',
                nodeinsert: 'onTimelineRows',
                noderemove: 'onTimelineRows',
                rootchange: 'onTimelineRows',
                update: 'onTimelineChange',
                scope: me,
                destroyable: true
            });
        }

        me.onTimelineRows();
    },

    updateDependencyStore: function (store) {
        var me = this;

        Ext.destroy(me.tlLinkListeners);
        me.tlLinkListeners = null;

        if (store) {
            me.tlLinkListeners = store.on({
                datachanged: 'onTimelineRows',
                refresh: 'onTimelineRows',
                update: 'onTimelineRows',
                scope: me,
                destroyable: true
            });
        }

        me.onTimelineRows();
    },

    updateScheduleResult: function () {
        this.updateTimelineRange();
        this.requestTimelineDraw();
    },

    updateZoomLevel: function () {
        this.updateTimelineRange();
        this.requestTimelineDraw();
    },

    updateDayWidth: function () {
        this.updateTimelineRange();
        this.requestTimelineDraw();
    },

    updateRangePadding: function () {
        this.updateTimelineRange();
        this.requestTimelineDraw();
    },

    updateRowHeight: function () {
        this.requestTimelineDraw();
    },

    updateHeaderHeight: function () {
        this.requestTimelineDraw();
    },

    updateCalendar: function () {
        this.requestTimelineDraw();
    },

    updateStyles: function () {
        this.requestTimelineDraw();
    },

    updateShowCriticalPath: function () {
        this.requestTimelineDraw();
    },

    updateShowToday: function () {
        this.requestTimelineDraw();
    },

    updateShowNonWorkingTime: function () {
        this.requestTimelineDraw();
    },

    updateShowLabels: function () {
        this.requestTimelineDraw();
    },

    updateSelectedId: function () {
        this.requestTimelineDraw();
    },

    updateReadOnly: function (readOnly) {
        if (readOnly) {
            this.tlHoverId = null;
            this.setTimelineCursor('');
        }

        this.requestTimelineDraw();
    },

    updateSelectedLinkId: function () {
        this.requestTimelineDraw();
    },

    updatePickText: function (text) {
        this.setTimelineCursor(text ? 'crosshair' : '');
        this.requestTimelineDraw();
    },

    // The rows or the links changed: the rows of the links are worked out again.
    onTimelineRows: function () {
        this.tlLinksDirty = true;
        this.requestTimelineDraw();
    },

    // A record changed: only its bar moves.
    onTimelineChange: function () {
        this.requestTimelineDraw();
    },

    /**
     * Draws again soon (changes that come together make one drawing).
     * @private
     */
    requestTimelineDraw: function () {
        var me = this;

        if (me.tlReady && !me.destroyed) {
            me.tlBuffered = me.tlBuffered || Ext.Function.createBuffered(me.drawTimeline, 16, me);
            me.tlBuffered();
        }
    },

    // ---------------------------------------------------------------------------------------
    // Set up

    onTimelineResize: function (timeline, size) {
        var me = this;

        if (!me.tlReady) {
            me.tlReady = true;
            me.initTimelineElement();
            me.updateTimelineRange();
        }

        me.drawTimeline();
    },

    initTimelineElement: function () {
        var me = this,
            el = me.element;

        // The scrollbar of the timeline: a box with a very wide child. Its scroll position is the one
        // of the timeline, and it gives wheel, keyboard and touch scrolling for free.
        me.tlScroller = el.createChild({
            tag: 'div',
            cls: 'nc-gantt-scroller',
            // Above the canvas (the draw surface is a layer with z-index 1 that is added later and would
            // cover it), with a background of its own so the bars do not show through.
            style: 'position:absolute;left:0;right:0;bottom:0;z-index:30;height:' + me.scrollbarHeight +
                'px;overflow-x:scroll;overflow-y:hidden;background:#fff;'
        });

        me.tlSpacer = me.tlScroller.createChild({
            tag: 'div',
            style: 'height:1px;width:1px;'
        });

        me.tlScroller.on('scroll', me.onTimelineScrollerScroll, me);

        // Focusable, so Delete can remove the link that is selected.
        el.set({ tabIndex: 0 });
        el.setStyle('outline', 'none');

        el.on({
            wheel: me.onTimelineWheel,
            click: me.onTimelineClick,
            dblclick: me.onTimelineDoubleClick,
            contextmenu: me.onTimelineContextMenu,
            keydown: me.onTimelineKey,
            mousedown: me.onTimelinePress,
            touchstart: me.onTimelinePress,
            mousemove: me.onTimelineHover,
            mouseleave: me.onTimelineLeave,
            dragstart: me.onTimelineDragStart,
            drag: me.onTimelineDrag,
            dragend: me.onTimelineDragEnd,
            scope: me
        });
    },

    // The scale goes from a little before the start of the project to a little after its end.
    updateTimelineRange: function () {
        var me = this,
            axis = me.axis,
            result = me.getScheduleResult(),
            pad = me.getRangePadding(),
            today = Ext.Date.clearTime(new Date()),
            start = result && result.ok ? result.projectStart : today,
            end = result && result.ok ? result.projectFinish : Ext.Date.add(today, Ext.Date.DAY, 60);

        axis.setZoomLevel(me.getZoomLevel());
        axis.setDayWidth(me.getDayWidth());
        axis.setStart(Ext.Date.add(start, Ext.Date.DAY, -pad));
        axis.setEnd(Ext.Date.add(end, Ext.Date.DAY, pad * 2));

        if (me.tlSpacer) {
            me.tlSpacer.setWidth(Math.ceil(axis.getWidth()));
        }
    },

    // ---------------------------------------------------------------------------------------
    // Scroll and zoom

    /**
     * Tells the timeline how far the rows are scrolled up (the scroll of the tree).
     * @param {Number} top Pixels.
     */
    setScrollTop: function (top) {
        if (top !== this.scrollTop) {
            this.scrollTop = top;
            this.requestTimelineDraw();
        }
    },

    /**
     * Gets how far the timeline is scrolled to the right.
     * @return {Number} Pixels.
     */
    getScrollLeft: function () {
        return this.scrollLeft;
    },

    /**
     * Gets the time scale.
     * @return {NC.gantt.TimeAxis}
     */
    getAxis: function () {
        return this.axis;
    },

    onTimelineScrollerScroll: function () {
        this.scrollLeft = this.tlScroller.getScrollLeft();
        this.requestTimelineDraw();
    },

    getTimelineViewWidth: function () {
        return (this.size || this.element.getSize()).width;
    },

    /**
     * Scrolls horizontally so a date is at the left of the view, or in the middle.
     * @param {Date} date
     * @param {Boolean} [center=false] `true` to put it in the middle.
     */
    scrollToDate: function (date, center) {
        var me = this,
            width = me.getTimelineViewWidth(),
            x = me.axis.dateToX(date) - (center ? width / 2 : 24);

        me.setTimelineScrollLeft(x);
    },

    setTimelineScrollLeft: function (x) {
        var me = this,
            max = Math.max(0, me.axis.getWidth() - me.getTimelineViewWidth()),
            left = Math.max(0, Math.min(max, Math.round(x)));

        me.scrollLeft = left;

        if (me.tlScroller) {
            me.tlScroller.setScrollLeft(left);
        }

        me.requestTimelineDraw();
    },

    /**
     * Zooms to a level, or to a number of pixels per day, keeping the date in the middle of the view
     * where it is.
     * @param {String} level `'day'`, `'week'`, `'month'` or `'quarter'`.
     * @param {Number} [dayWidth] Pixels per day, to use instead of the one of the level.
     */
    zoomTo: function (level, dayWidth) {
        var me = this,
            width = me.getTimelineViewWidth(),
            middle = me.tlReady ? me.axis.xToDate(me.scrollLeft + width / 2) : null;

        me.setDayWidth(dayWidth || null);
        me.setZoomLevel(level);

        // The scrollbar needs its new width before it can be moved.
        me.updateTimelineRange();

        if (middle) {
            me.scrollToDate(middle, true);
        }

        me.fireEvent('zoomchange', me, level);
    },

    /**
     * Zooms so the whole project is in view.
     */
    fitProject: function () {
        var me = this,
            result = me.getScheduleResult(),
            days, width, dayWidth;

        if (!result || !result.ok) {
            return;
        }

        days = Ext.Date.diff(result.projectStart, result.projectFinish, Ext.Date.DAY) + 3;
        width = me.getTimelineViewWidth();
        dayWidth = Math.max(0.3, Math.min(80, (width - 24) / days));

        me.setDayWidth(dayWidth);
        me.setZoomLevel(me.axis.getLevelFor(dayWidth));
        me.updateTimelineRange();
        me.scrollToDate(Ext.Date.add(result.projectStart, Ext.Date.DAY, -1), false);
        me.fireEvent('zoomchange', me, me.getZoomLevel());
    },

    // ---------------------------------------------------------------------------------------
    // The mouse and the touch screen

    onTimelineWheel: function (e) {
        var me = this,
            dx = Ext.isNumber(e.deltaX) ? e.deltaX : 0,
            dy = Ext.isNumber(e.deltaY) ? e.deltaY : e.getWheelDeltas().y;

        e.stopEvent();

        if (e.ctrlKey && dy) {
            me.fireEvent('zoomrequest', me, dy < 0 ? 1 : -1);
        }
        else if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
            me.setTimelineScrollLeft(me.scrollLeft + (dx || dy));
        }
        else if (dy) {
            me.fireEvent('verticalscroll', me, dy);
        }
    },

    // Where a press starts: in the strip of the scrollbar, which does its own dragging. The drag of the
    // background must not move the timeline as well: the target of a drag event is not always the
    // scrollbar, so it is the place of the press that tells.
    // A press on a bar that can be edited decides, here too, what the drag that may follow does: it edits
    // that bar. On a touch screen the bar has to be selected first, so a finger that scrolls over bars
    // does not move them.
    onTimelinePress: function (e) {
        var me = this,
            bottom = me.element.getY() + (me.size || me.element.getSize()).height,
            hit = null,
            xy;

        me.tlPressInScrollbar = !!e.getTarget('.nc-gantt-scroller') || e.getY() >= bottom - me.scrollbarHeight;
        me.tlPress = null;

        // The middle button pans the chart in both directions while it is held. The browser's own
        // autoscroll does not work here: the chart is a canvas, not a scrollable box.
        if (e.button === 1 && !me.tlPressInScrollbar) {
            e.preventDefault();
            me.startTimelinePan(e);

            return;
        }

        if (!me.tlPressInScrollbar && !me.getReadOnly()) {
            xy = e.getXY();
            hit = me.hitTestBar(xy[0] - me.element.getX(), xy[1] - me.element.getY());

            if (hit && e.type === 'touchstart' && String(hit.shape.record.getId()) !== String(me.getSelectedId())) {
                hit = null;
            }
        }

        me.tlPress = hit ? { hit: hit, xy: e.getXY() } : null;
    },

    startTimelinePan: function (e) {
        var me = this;

        me.stopTimelinePan();
        me.tlPan = e.getXY();
        me.setTimelineCursor('grabbing');
        Ext.getDoc().on({
            mousemove: me.onTimelinePanMove,
            mouseup: me.stopTimelinePan,
            scope: me
        });
    },

    onTimelinePanMove: function (e) {
        var me = this,
            xy = e.getXY();

        if (me.tlPan) {
            me.setTimelineScrollLeft(me.scrollLeft - (xy[0] - me.tlPan[0]));

            if (xy[1] !== me.tlPan[1]) {
                me.fireEvent('verticalscroll', me, me.tlPan[1] - xy[1]);
            }

            me.tlPan = xy;
        }
    },

    stopTimelinePan: function () {
        var me = this;

        if (me.tlPan) {
            me.tlPan = null;
            me.setTimelineCursor('');
            Ext.getDoc().un({
                mousemove: me.onTimelinePanMove,
                mouseup: me.stopTimelinePan,
                scope: me
            });
        }
    },

    /**
     * Finds the bar (or its resize grip or progress handle) that is at a point.
     * @param {Number} x From the left of the timeline.
     * @param {Number} y From the top of the timeline.
     * @return {Object} `{ mode, shape }` (see {@link NC.gantt.Geometry#hitTest}), or `null`.
     * @private
     */
    hitTestBar: function (x, y) {
        var me = this;

        if (y < me.getHeaderHeight() || me.getReadOnly()) {
            return null;
        }

        return NC.gantt.Geometry.hitTest(me.tlBars, x, y, function (shape) {
            return me.isHandleShown(shape.record);
        });
    },

    // The progress handle is shown on the bar that is selected or under the mouse.
    isHandleShown: function (record) {
        var id = String(record.getId());

        return id === String(this.getSelectedId()) || id === String(this.tlHoverId);
    },

    getModeCursor: function (mode) {
        return mode === 'resize' ? 'ew-resize' : (mode === 'progress' ? 'col-resize' : (mode === 'link' ? 'crosshair' : 'move'));
    },

    /**
     * Finds the link that is at a point (the routes of the links that were drawn last).
     * @param {Number} x From the left of the timeline.
     * @param {Number} y From the top of the timeline.
     * @return {Object} `{ link, route }` (`link` is the record), or `null`.
     * @private
     */
    hitLink: function (x, y) {
        var me = this,
            best = null,
            nearest = 5;

        if (me.getReadOnly() || y < me.getHeaderHeight()) {
            return null;
        }

        Ext.Array.each(me.tlRoutes || [], function (item) {
            var distance = NC.gantt.Geometry.getRouteDistance(item.route, x, y);

            if (distance <= nearest) {
                nearest = distance;
                best = item;
            }
        });

        return best;
    },

    setTimelineCursor: function (cursor) {
        var me = this;

        if (me.tlReady && me.tlCursor !== cursor) {
            me.tlCursor = cursor;
            me.element.setStyle('cursor', cursor);
        }
    },

    // The mouse over the bars: the cursor says what a drag would do, and the handle of the bar shows.
    onTimelineHover: function (e) {
        var me = this,
            xy, hit, id, cursor;

        if (me.tlEdit || me.tlDragging || me.getReadOnly()) {
            return;
        }

        xy = e.getXY();
        hit = me.hitTestBar(xy[0] - me.element.getX(), xy[1] - me.element.getY());
        id = hit ? hit.shape.record.getId() : null;
        cursor = hit ? me.getModeCursor(hit.mode) : (me.getPickText() ? 'crosshair' : (me.hitLink(xy[0] - me.element.getX(), xy[1] - me.element.getY()) ? 'pointer' : ''));

        me.setTimelineCursor(cursor);

        if (String(id) !== String(me.tlHoverId)) {
            me.tlHoverId = id;
            me.requestTimelineDraw();
        }
    },

    onTimelineLeave: function () {
        var me = this;

        if (!me.tlEdit && me.tlHoverId !== null && me.tlHoverId !== undefined) {
            me.tlHoverId = null;
            me.setTimelineCursor('');
            me.requestTimelineDraw();
        }
    },

    /**
     * Gets the calendar that is used to count working days: the one that is set, or the default one
     * (Monday to Friday).
     * @return {NC.schedule.Calendar}
     */
    getEffectiveCalendar: function () {
        return this.getCalendar() || this.getDefaultCalendar();
    },

    /**
     * Gets the changes that move a task so it starts on a date: a "start no earlier than" constraint.
     * With {@link #snapToDay} the date is moved to a working day first.
     * @param {Date} date The wished start.
     * @param {Number} [direction=1] Which way a day that is not worked is moved to: `1` forward, `-1`
     * back.
     * @return {Object} `{ constraintType, constraintDate }`
     */
    getMoveChanges: function (date, direction) {
        var me = this;

        return {
            constraintType: 'SNET',
            constraintDate: me.snapDate(date, direction)
        };
    },

    /**
     * Gets the date that a wished start is taken to: the same day, or the nearest working day.
     * @param {Date} date
     * @param {Number} [direction=1]
     * @return {Date}
     */
    snapDate: function (date, direction) {
        var me = this,
            day = Ext.Date.clearTime(date, true),
            calendar = me.getEffectiveCalendar();

        if (!me.getSnapToDay() || calendar.isWorkingDay(day)) {
            return day;
        }

        return direction < 0 ? calendar.previousWorkingDay(day) : calendar.nextWorkingDay(day);
    },

    /**
     * Gets the changes that make a task end on a day: the working days from its start to that day.
     * @param {Date} start The start of the task.
     * @param {Date} end The wished last day.
     * @return {Object} `{ duration }`
     */
    getResizeChanges: function (start, end) {
        return { duration: this.getDurationTo(start, end) };
    },

    // The working days from a start up to a day, that one included, and at least one.
    getDurationTo: function (start, end) {
        var days = this.getEffectiveCalendar().workingDaysBetween(start, Ext.Date.add(Ext.Date.clearTime(end, true), Ext.Date.DAY, 1));

        return Math.max(1, days);
    },

    // The last day of a task that starts on a day and takes some working days.
    getEndFor: function (start, duration) {
        return this.getEffectiveCalendar().addWorkingDays(start, Math.max(1, duration) - 1);
    },

    onTimelineDragStart: function (e) {
        var me = this,
            press = me.tlPress,
            hit = press && press.hit,
            shape, record;

        if (me.tlPressInScrollbar || me.tlPan) {
            return;
        }

        if (hit) {
            shape = hit.shape;
            record = shape.record;

            me.tlEdit = {
                mode: hit.mode,
                record: record,
                kind: shape.kind,
                pressX: press.xy[0],
                start: record.get('start'),
                end: record.get('end'),
                duration: record.get('duration'),
                percent: record.get('percentDone') || 0,
                origin: { start: record.get('start'), end: record.get('end'), duration: record.get('duration'), percent: record.get('percentDone') || 0 }
            };

            me.setTimelineCursor(me.getModeCursor(hit.mode));

            // Esc gives the edit up.
            Ext.getDoc().on('keydown', me.onTimelineEditKey, me);
            me.requestTimelineDraw();

            return;
        }

        me.tlDragging = true;
        me.tlLast = e.getXY();
    },

    onTimelineEditKey: function (e) {
        var me = this;

        if (me.tlEdit && e.getKey() === e.ESC) {
            me.tlEdit.cancelled = true;
            me.requestTimelineDraw();
        }
    },

    // The bar is dragged: what it would become is worked out and shown (the task is not changed until
    // the bar is let go).
    updateTimelineEdit: function (xy) {
        var me = this,
            edit = me.tlEdit,
            axis = me.axis,
            origin = edit.origin,
            x = xy[0] - me.element.getX(),
            dayWidth = axis.getDayPixels(),
            days, left, width;

        if (edit.cancelled || !origin.start) {
            return;
        }

        if (edit.mode === 'link') {
            me.updateLinkEdit(edit, x, xy[1] - me.element.getY());

            return;
        }

        if (edit.mode === 'move') {
            days = Math.round((xy[0] - edit.pressX) / dayWidth);
            edit.start = me.snapDate(Ext.Date.add(origin.start, Ext.Date.DAY, days), days);
            edit.end = edit.kind === 'milestone' ? edit.start : me.getEndFor(edit.start, origin.duration);
        }
        else if (edit.mode === 'resize') {
            edit.duration = me.getDurationTo(origin.start, axis.xToDate(x + me.scrollLeft));
            edit.end = me.getEndFor(origin.start, edit.duration);
        }
        else {
            left = axis.dateToX(origin.start);
            width = axis.dateToX(origin.end) + dayWidth - left;
            edit.percent = Math.max(0, Math.min(100, Math.round((x + me.scrollLeft - left) / width * 100)));
        }

        me.requestTimelineDraw();
    },

    /**
     * Gets what a finished drag changes, or `null` if the bar is back where it was.
     * @private
     */
    getTimelineEditChanges: function (edit) {
        var me = this,
            origin = edit.origin;

        if (edit.cancelled || edit.mode === 'link') {
            return null;
        }

        if (edit.mode === 'move') {
            return Ext.Date.isEqual(edit.start, origin.start) ? null : me.getMoveChanges(edit.start, edit.start < origin.start ? -1 : 1);
        }

        if (edit.mode === 'resize') {
            return edit.duration === origin.duration ? null : { duration: edit.duration };
        }

        return edit.percent === origin.percent ? null : { percentDone: edit.percent };
    },

    onTimelineDrag: function (e) {
        var me = this,
            xy = e.getXY();

        if (me.tlEdit) {
            me.updateTimelineEdit(xy);

            return;
        }

        if (me.tlDragging && me.tlLast) {
            me.setTimelineScrollLeft(me.scrollLeft - (xy[0] - me.tlLast[0]));

            if (xy[1] !== me.tlLast[1]) {
                me.fireEvent('verticalscroll', me, me.tlLast[1] - xy[1]);
            }

            me.tlLast = xy;
        }
    },

    // The click that follows a drag is not a click on a row.
    onTimelineDragEnd: function () {
        var me = this,
            edit = me.tlEdit,
            changes;

        me.tlDragging = false;
        me.tlJustDragged = true;

        if (edit) {
            Ext.getDoc().un('keydown', me.onTimelineEditKey, me);
            me.tlEdit = null;
            me.tlPress = null;
            me.setTimelineCursor('');
            changes = me.getTimelineEditChanges(edit);

            // The bar goes back to what the record says, unless the task changes.
            me.requestTimelineDraw();

            if (changes) {
                me.fireEvent('taskedit', me, edit.record, changes);
            }

            // A link that cannot be made is told too: the one that listens says why.
            if (edit.mode === 'link' && !edit.cancelled && edit.hover) {
                me.fireEvent('linkcreate', me, edit.record, edit.hover);
            }
        }

        Ext.defer(function () {
            me.tlJustDragged = false;
        }, 80);
    },

    onTimelineClick: function (e) {
        var me = this,
            xy = me.getSurface('main').getEventXY(e),
            hh = me.getHeaderHeight(),
            store = me.getTaskStore(),
            row, record, link;

        if (me.tlJustDragged || !store || xy[1] < hh) {
            return;
        }

        row = Math.floor((xy[1] - hh + me.scrollTop) / me.getRowHeight());
        record = row >= 0 && row < store.getCount() ? store.getAt(row) : null;

        // Asked for a task (to link to): the click is the answer.
        if (me.getPickText()) {
            if (record) {
                me.fireEvent('linkpick', me, record);
            }

            return;
        }

        // A link, if the click is not on a bar.
        link = me.hitTestBar(xy[0], xy[1]) ? null : me.hitLink(xy[0], xy[1]);

        if (link) {
            me.element.focus();
            me.fireEvent('linkselect', me, link.link);

            return;
        }

        if (me.getSelectedLinkId() !== null && me.getSelectedLinkId() !== undefined) {
            me.fireEvent('linkselect', me, null);
        }

        if (record) {
            me.fireEvent('rowselect', me, record);
        }
    },

    onTimelineDoubleClick: function (e) {
        var me = this,
            xy = e.getXY(),
            x = xy[0] - me.element.getX(),
            y = xy[1] - me.element.getY(),
            link = me.hitTestBar(x, y) ? null : me.hitLink(x, y);

        if (link) {
            me.fireEvent('linkedit', me, link.link);
        }
    },

    onTimelineContextMenu: function (e) {
        var me = this,
            xy = e.getXY(),
            x = xy[0] - me.element.getX(),
            y = xy[1] - me.element.getY(),
            link = me.hitTestBar(x, y) ? null : me.hitLink(x, y);

        if (link) {
            e.stopEvent();
            me.fireEvent('linkselect', me, link.link);
            me.fireEvent('linkmenu', me, link.link, xy);
        }
    },

    // Delete (or Backspace) removes the link that is selected, and Esc selects nothing.
    onTimelineKey: function (e) {
        var me = this,
            id = me.getSelectedLinkId(),
            store = me.getDependencyStore(),
            link = id !== null && id !== undefined && store ? store.getById(id) : null,
            key = e.getKey();

        if (!link || me.getReadOnly()) {
            return;
        }

        if (key === e.DELETE || key === e.BACKSPACE) {
            e.stopEvent();
            me.fireEvent('linkdelete', me, link);
        }
        else if (key === e.ESC) {
            me.fireEvent('linkselect', me, null);
        }
    },

    // A link is dragged: the bar that is under the pointer is the one it would go to, and the mixin's
    // validator says whether it could.
    updateLinkEdit: function (edit, x, y) {
        var me = this,
            validator = me.getLinkValidator(),
            target = null,
            hh = me.getHeaderHeight(),
            row, record, store = me.getTaskStore();

        edit.pointer = [x, y];

        row = Math.floor((y - hh + me.scrollTop) / me.getRowHeight());
        record = y >= hh && row >= 0 && row < store.getCount() ? store.getAt(row) : null;

        if (record && record !== edit.record) {
            target = record;
        }

        // The reason is asked once for each task that the pointer goes over.
        if (target !== edit.hover) {
            edit.hover = target;
            edit.message = target && validator ? validator(edit.record, target) : null;
        }

        me.requestTimelineDraw();
    },

    // ---------------------------------------------------------------------------------------
    // Drawing

    /**
     * Draws the timeline: the rows and the dates that are in view.
     */
    drawTimeline: function () {
        var me = this,
            size = me.size,
            surface, state;

        if (!me.tlReady || me.destroyed || !size || !size.width || !size.height) {
            return;
        }

        surface = me.getSurface('main');
        surface.removeAll(true);

        state = me.getTimelineState(size);

        me.drawTimelineRows(surface, state);
        me.drawTimelineShading(surface, state);
        me.drawTimelineLinks(surface, state);
        me.drawTimelineBars(surface, state);
        me.drawTimelineEdit(surface, state);
        me.drawTimelineBanner(surface, state);
        me.drawTimelineHeader(surface, state);

        surface.setDirty(true);
        me.renderFrame();
    },

    // The numbers that the parts of the drawing share.
    getTimelineState: function (size) {
        var me = this,
            store = me.getTaskStore(),
            rowHeight = me.getRowHeight(),
            headerHeight = me.getHeaderHeight(),
            count = store ? store.getCount() : 0,
            rowsHeight = Math.max(0, size.height - headerHeight - me.scrollbarHeight);

        return {
            width: size.width,
            height: size.height,
            rowHeight: rowHeight,
            headerHeight: headerHeight,
            rowsHeight: rowsHeight,
            count: count,
            store: store,
            styles: me.getStyles(),
            left: me.scrollLeft,
            dayWidth: me.axis.getDayPixels(),
            visible: NC.gantt.Geometry.getVisibleRows(me.scrollTop, rowsHeight, rowHeight, count),
            result: me.getScheduleResult(),
            shapes: {}
        };
    },

    // The shape of the bar of a row, or `null` if the task has no dates. It is the same wherever it
    // is asked for, so it is kept for the drawing.
    getRowShape: function (state, row) {
        var me = this,
            record, kind, start, end, left, right, rowTop;

        if (state.shapes[row] !== undefined) {
            return state.shapes[row];
        }

        record = state.store.getAt(row);
        start = record && record.get('start');
        end = record && record.get('end');

        if (!start || !end) {
            state.shapes[row] = null;

            return null;
        }

        kind = record.hasChildNodes() ? 'summary' : (record.get('milestone') ? 'milestone' : 'bar');
        rowTop = state.headerHeight + row * state.rowHeight - me.scrollTop;
        left = me.axis.dateToX(start) - state.left;
        right = me.axis.dateToX(end) + state.dayWidth - state.left;

        if (kind === 'milestone') {
            left += state.dayWidth / 2;
        }

        state.shapes[row] = NC.gantt.Geometry.getShape(kind, left, right, rowTop, state.rowHeight,
            record.get('percentDone'));
        state.shapes[row].record = record;
        state.shapes[row].row = row;

        return state.shapes[row];
    },

    // The bands of the rows: the selected one, and a line under each.
    drawTimelineRows: function (surface, state) {
        var me = this,
            styles = state.styles,
            selected = me.getSelectedId(),
            lines = '',
            row, top, record;

        for (row = state.visible.first; row <= state.visible.last; row++) {
            top = state.headerHeight + row * state.rowHeight - me.scrollTop;
            record = state.store.getAt(row);

            if (selected !== null && selected !== undefined && record && String(record.getId()) === String(selected)) {
                surface.add({
                    type: 'rect',
                    x: 0,
                    y: top,
                    width: state.width,
                    height: state.rowHeight,
                    fillStyle: styles.selectedRow,
                    zIndex: 1
                });
            }

            lines += 'M0,' + (top + state.rowHeight - 0.5) + ' L' + state.width + ',' + (top + state.rowHeight - 0.5) + ' ';
        }

        if (lines) {
            surface.add({
                type: 'path',
                path: lines,
                fillStyle: 'none',
                strokeStyle: styles.rowLine,
                lineWidth: 1,
                zIndex: 2
            });
        }
    },

    // The days that are not worked (when a day is wide enough to see), the lines between the units of
    // the header, and the line of today.
    drawTimelineShading: function (surface, state) {
        var me = this,
            axis = me.axis,
            styles = state.styles,
            calendar = me.getCalendar() || me.getDefaultCalendar(),
            left = state.left,
            dayWidth = state.dayWidth,
            first = Math.max(0, Math.floor(left / dayWidth)),
            last = Math.ceil((left + state.width) / dayWidth),
            flags = [],
            vertical = '',
            today, x, day;

        if (me.getShowNonWorkingTime() && dayWidth >= 5) {
            for (day = first; day <= last; day++) {
                flags.push(!calendar.isWorkingDay(Ext.Date.add(axis.getStart(), Ext.Date.DAY, day)));
            }

            Ext.Array.each(NC.gantt.Geometry.getRuns(flags), function (run) {
                surface.add({
                    type: 'rect',
                    x: (first + run.start) * dayWidth - left,
                    y: state.headerHeight,
                    width: run.count * dayWidth,
                    height: state.rowsHeight,
                    fillStyle: styles.nonWorking,
                    zIndex: 0
                });
            });
        }

        Ext.Array.each(axis.getTicks(left, left + state.width).bottom, function (tick) {
            vertical += 'M' + (Math.round(tick.x - left) + 0.5) + ',' + state.headerHeight + ' L' +
                (Math.round(tick.x - left) + 0.5) + ',' + (state.headerHeight + state.rowsHeight) + ' ';
        });

        if (vertical) {
            surface.add({
                type: 'path',
                path: vertical,
                fillStyle: 'none',
                strokeStyle: styles.gridLine,
                lineWidth: 1,
                zIndex: 2
            });
        }

        if (me.getShowToday()) {
            today = Ext.Date.clearTime(new Date());
            x = axis.dateToX(today) + dayWidth / 2 - left;

            if (x >= 0 && x <= state.width) {
                surface.add({
                    type: 'path',
                    path: 'M' + x + ',' + state.headerHeight + ' L' + x + ',' + (state.headerHeight + state.rowsHeight),
                    fillStyle: 'none',
                    strokeStyle: styles.today,
                    lineWidth: 2,
                    zIndex: 4
                });
            }
        }
    },

    getDefaultCalendar: function () {
        return this.tlCalendar || (this.tlCalendar = Ext.create('NC.schedule.Calendar'));
    },

    // The rows of the links: a link to a task that is not a row (it is inside a closed summary) goes to
    // the row of that summary. They only change when the rows or the links do, not when scrolling.
    buildTimelineLinks: function (state) {
        var store = state.store,
            links = this.getDependencyStore(),
            rowOf = {},
            cache = {},
            list = [],
            i;

        for (i = 0; i < state.count; i++) {
            rowOf[String(store.getAt(i).getId())] = i;
        }

        function rowFor(id) {
            var node, row;

            if (cache[id] !== undefined) {
                return cache[id];
            }

            row = rowOf[id];
            node = row === undefined ? store.getNodeById(id) : null;

            while (node && row === undefined) {
                node = node.parentNode;
                row = node ? rowOf[String(node.getId())] : undefined;
            }

            cache[id] = row;

            return row;
        }

        Ext.Array.each(links ? links.getRange() : [], function (link) {
            var from = String(link.get('from')),
                to = String(link.get('to')),
                fromRow = rowFor(from),
                toRow = rowFor(to);

            if (link.get('type') === 'FS' && fromRow !== undefined && toRow !== undefined && fromRow !== toRow) {
                list.push({ from: from, to: to, fromRow: fromRow, toRow: toRow, lag: link.get('lag') || 0, record: link });
            }
        });

        return list;
    },

    drawTimelineLinks: function (surface, state) {
        var me = this,
            geometry = NC.gantt.Geometry,
            styles = state.styles,
            critical = me.getShowCriticalPath(),
            result = state.result,
            paths = { normal: '', hot: '', selected: '' },
            heads = { normal: '', hot: '', selected: '' },
            selectedId = me.getSelectedLinkId();

        me.tlRoutes = [];

        if (me.tlLinksDirty || me.tlLinksCount !== state.count) {
            me.tlLinks = me.buildTimelineLinks(state);
            me.tlLinksDirty = false;
            me.tlLinksCount = state.count;
        }

        Ext.Array.each(me.tlLinks, function (link) {
            var low = Math.min(link.fromRow, link.toRow),
                high = Math.max(link.fromRow, link.toRow),
                from, to, route, hot, info;

            if (high < state.visible.first || low > state.visible.last) {
                return;
            }

            from = me.getRowShape(state, link.fromRow);
            to = me.getRowShape(state, link.toRow);

            if (!from || !to) {
                return;
            }

            route = geometry.getRoute(from, to, state.rowHeight);

            // Off to the side of the view altogether: not drawn.
            if (route[route.length - 1][0] < 0 && route[0][0] < 0) {
                return;
            }

            // A link is critical if both its tasks are and it decides when the second one starts.
            info = result && result.ok ? result.tasks : null;
            hot = !!(critical && info && info[link.from] && info[link.to] && info[link.from].critical &&
                info[link.to].critical && info[link.to].esIndex === info[link.from].efIndex + link.lag);

            // The link that is selected is drawn on its own, thicker.
            if (selectedId !== null && selectedId !== undefined && link.record && String(link.record.getId()) === String(selectedId)) {
                hot = 'selected';
            }
            else {
                hot = hot ? 'hot' : 'normal';
            }

            me.tlRoutes.push({ link: link.record, route: route });

            paths[hot] += geometry.toPath(route) + ' ';
            heads[hot] += geometry.getArrow(route[route.length - 1]) + ' ';
        });

        Ext.Array.each(['normal', 'hot', 'selected'], function (kind) {
            var color = kind === 'hot' ? styles.criticalLink : (kind === 'selected' ? styles.selected : styles.link);

            if (paths[kind]) {
                surface.add({
                    type: 'path',
                    path: paths[kind],
                    fillStyle: 'none',
                    strokeStyle: color,
                    lineWidth: kind === 'selected' ? 3 : (kind === 'hot' ? 1.8 : 1.2),
                    zIndex: 5
                });
                surface.add({
                    type: 'path',
                    path: heads[kind],
                    fillStyle: color,
                    strokeStyle: color,
                    lineWidth: 1,
                    zIndex: 5
                });
            }
        });
    },

    drawTimelineBars: function (surface, state) {
        var me = this,
            row, shape;

        me.tlBars = [];

        for (row = state.visible.first; row <= state.visible.last; row++) {
            shape = me.getRowShape(state, row);

            if (shape && shape.right >= -40 && shape.left <= state.width) {
                me.tlBars.push(shape);
                me.drawTimelineBar(surface, state, shape);
            }
        }
    },

    // What a bar that is being dragged would become: a shadow of it where it would be, and a tip with
    // the dates (or the progress).
    drawTimelineEdit: function (surface, state) {
        var me = this,
            edit = me.tlEdit,
            styles = state.styles,
            axis = me.axis,
            row, rowTop, left, right, shape, text, tipX, kind, origin;

        if (!edit || edit.cancelled || !edit.origin.start) {
            return;
        }

        if (edit.mode === 'link') {
            me.drawTimelineLinkEdit(surface, state, edit);

            return;
        }

        row = state.store.indexOf(edit.record);

        if (row < 0) {
            return;
        }

        origin = edit.origin;
        rowTop = state.headerHeight + row * state.rowHeight - me.scrollTop;
        kind = edit.kind;

        if (edit.mode === 'progress') {
            shape = me.getRowShape(state, row);

            if (!shape) {
                return;
            }

            left = shape.left + shape.width * edit.percent / 100;

            surface.add({
                type: 'path',
                path: 'M' + left + ',' + (shape.top - 3) + ' L' + left + ',' + (shape.top + shape.height + 9),
                fillStyle: 'none',
                strokeStyle: styles.ghostStroke,
                lineWidth: 2,
                zIndex: 10
            });

            text = edit.percent + '%';
            tipX = left;
        }
        else {
            left = axis.dateToX(edit.start) - state.left;
            right = axis.dateToX(edit.end) + state.dayWidth - state.left;

            if (kind === 'milestone') {
                left += state.dayWidth / 2;
            }

            shape = NC.gantt.Geometry.getShape(kind, left, right, rowTop, state.rowHeight, 0);

            if (kind === 'milestone') {
                surface.add({
                    type: 'path',
                    path: 'M' + shape.cx + ',' + shape.top + ' L' + shape.right + ',' + shape.cy + ' L' + shape.cx + ',' +
                        (shape.top + shape.height) + ' L' + shape.left + ',' + shape.cy + ' Z',
                    fillStyle: styles.ghostFill,
                    strokeStyle: styles.ghostStroke,
                    lineWidth: 1.5,
                    zIndex: 10
                });
            }
            else {
                surface.add({
                    type: 'rect',
                    x: shape.left,
                    y: shape.top,
                    width: shape.width,
                    height: shape.height,
                    radius: 2,
                    fillStyle: styles.ghostFill,
                    strokeStyle: styles.ghostStroke,
                    lineWidth: 1.5,
                    zIndex: 10
                });
            }

            text = Ext.Date.format(edit.start, 'D M j') + (kind === 'milestone' ? '' : ' → ' + Ext.Date.format(edit.end, 'D M j') +
                ' (' + me.getDurationText(edit) + ')');
            tipX = (shape.left + shape.right) / 2;
        }

        me.addTimelineTip(surface, state, text, tipX, rowTop, styles.tipFill);
    },

    // A tip over a row (under it if there is no room above), centered on an x.
    addTimelineTip: function (surface, state, text, centerX, rowTop, fill) {
        var styles = state.styles,
            width = Math.ceil(Ext.draw.TextMeasurer.measureText(text, '11px ' + styles.fontFamily).width) + 16,
            tipX = Math.max(2, Math.min(state.width - width - 2, centerX - width / 2)),
            tipY = rowTop - 24;

        // Not under the header: below the row then.
        if (tipY < state.headerHeight + 2) {
            tipY = rowTop + state.rowHeight + 4;
        }

        surface.add({
            type: 'rect',
            x: tipX,
            y: tipY,
            width: width,
            height: 20,
            radius: 3,
            fillStyle: fill,
            zIndex: 30
        });
        surface.add({
            type: 'text',
            text: text,
            x: tipX + 8,
            y: tipY + 10,
            fontSize: 11,
            fontFamily: styles.fontFamily,
            textAlign: 'left',
            textBaseline: 'middle',
            fillStyle: styles.tipText,
            zIndex: 31
        });
    },

    // The link that is being dragged: a line from the handle to the pointer, and a frame on the bar that
    // is under it (green if the link can be made, red if not, with the reason in a tip).
    drawTimelineLinkEdit: function (surface, state, edit) {
        var me = this,
            styles = state.styles,
            from = state.store.indexOf(edit.record),
            to = edit.hover ? state.store.indexOf(edit.hover) : -1,
            shape = from >= 0 ? me.getRowShape(state, from) : null,
            target = to >= 0 ? me.getRowShape(state, to) : null,
            handle, rowTop, color, text, pointer = edit.pointer;

        if (!shape || !pointer) {
            return;
        }

        handle = NC.gantt.Geometry.getLinkHandle(shape);
        color = edit.hover ? (edit.message ? styles.linkBad : styles.linkOk) : styles.ghostStroke;

        surface.add({
            type: 'path',
            path: 'M' + handle.x + ',' + handle.y + ' L' + pointer[0] + ',' + pointer[1],
            fillStyle: 'none',
            strokeStyle: color,
            lineWidth: 2,
            lineDash: [5, 3],
            zIndex: 12
        });

        if (target) {
            rowTop = state.headerHeight + to * state.rowHeight - me.scrollTop;

            surface.add({
                type: 'rect',
                x: target.left - 3,
                y: target.top - 3,
                width: target.width + 6,
                height: target.height + 6,
                radius: 3,
                fillStyle: 'none',
                strokeStyle: color,
                lineWidth: 2,
                zIndex: 12
            });

            text = edit.message || 'Link to "' + Ext.String.ellipsis(String(edit.hover.get('name') || ''), 30) + '"';
            me.addTimelineTip(surface, state, text, target.left + target.width / 2, rowTop, edit.message ? styles.linkBad : styles.linkOk);
        }
    },

    // The text that asks for a task (see `pickText`).
    drawTimelineBanner: function (surface, state) {
        var text = this.getPickText(),
            width;

        if (!text) {
            return;
        }

        width = Math.ceil(Ext.draw.TextMeasurer.measureText(text, '12px ' + state.styles.fontFamily).width) + 20;

        surface.add({
            type: 'rect',
            x: 8,
            y: state.headerHeight + 8,
            width: width,
            height: 26,
            radius: 4,
            fillStyle: state.styles.tipFill,
            zIndex: 32
        });
        surface.add({
            type: 'text',
            text: text,
            x: 18,
            y: state.headerHeight + 21,
            fontSize: 12,
            fontFamily: state.styles.fontFamily,
            textAlign: 'left',
            textBaseline: 'middle',
            fillStyle: state.styles.tipText,
            zIndex: 33
        });
    },

    // "5 days" or "1 day": the working days of a task that is being dragged.
    getDurationText: function (edit) {
        var days = edit.mode === 'resize' ? edit.duration : edit.origin.duration;

        return days + (days === 1 ? ' day' : ' days');
    },

    drawTimelineBar: function (surface, state, shape) {
        var me = this,
            styles = state.styles,
            record = shape.record,
            hot = me.getShowCriticalPath() && record.get('critical'),
            selected = String(record.getId()) === String(me.getSelectedId()),
            stroke = selected ? styles.selected : (hot ? styles.criticalStroke : styles.barStroke),
            lineWidth = selected ? 2 : 1,
            top = shape.top,
            bottom = shape.top + shape.height,
            name, handleShown, handle;

        if (shape.kind === 'milestone') {
            surface.add({
                type: 'path',
                path: 'M' + shape.cx + ',' + shape.top + ' L' + shape.right + ',' + shape.cy + ' L' + shape.cx + ',' + bottom +
                    ' L' + shape.left + ',' + shape.cy + ' Z',
                fillStyle: hot ? styles.criticalStroke : styles.milestoneFill,
                strokeStyle: selected ? styles.selected : (hot ? styles.criticalProgress : styles.milestoneFill),
                lineWidth: lineWidth,
                zIndex: 6
            });
        }
        else if (shape.kind === 'summary') {
            surface.add({
                type: 'rect',
                x: shape.left,
                y: top,
                width: shape.width,
                height: shape.height,
                fillStyle: hot ? styles.criticalProgress : styles.summaryFill,
                strokeStyle: selected ? styles.selected : 'none',
                lineWidth: lineWidth,
                zIndex: 6
            });
            // The ends of the bracket.
            surface.add({
                type: 'path',
                path: 'M' + shape.left + ',' + bottom + ' L' + shape.left + ',' + (bottom + 5) + ' L' + (shape.left + 5) + ',' + bottom +
                    ' Z M' + shape.right + ',' + bottom + ' L' + shape.right + ',' + (bottom + 5) + ' L' + (shape.right - 5) + ',' + bottom + ' Z',
                fillStyle: hot ? styles.criticalProgress : styles.summaryFill,
                strokeStyle: 'none',
                zIndex: 6
            });
        }
        else {
            surface.add({
                type: 'rect',
                x: shape.left,
                y: top,
                width: shape.width,
                height: shape.height,
                radius: 2,
                fillStyle: hot ? styles.criticalFill : styles.barFill,
                strokeStyle: stroke,
                lineWidth: lineWidth,
                zIndex: 6
            });

            if (shape.progress > 0) {
                surface.add({
                    type: 'rect',
                    x: shape.left,
                    y: top,
                    width: shape.progress,
                    height: shape.height,
                    radius: 2,
                    fillStyle: hot ? styles.criticalProgress : styles.progressFill,
                    zIndex: 7
                });
            }

            // The handle that sets the progress (see below for the one that links).
            if (!me.getReadOnly() && me.isHandleShown(record)) {
                surface.add({
                    type: 'path',
                    path: NC.gantt.Geometry.getProgressHandle(shape).path,
                    fillStyle: hot ? styles.criticalProgress : styles.progressFill,
                    strokeStyle: '#ffffff',
                    lineWidth: 1,
                    zIndex: 9
                });
            }
        }

        // The handle that a link is dragged from, at the end of the bar that is selected or under the mouse.
        handleShown = !me.getReadOnly() && shape.kind !== 'summary' && me.isHandleShown(record);

        if (handleShown) {
            handle = NC.gantt.Geometry.getLinkHandle(shape);

            surface.add({
                type: 'circle',
                cx: handle.x,
                cy: handle.y,
                r: handle.r,
                fillStyle: '#ffffff',
                strokeStyle: styles.selected,
                lineWidth: 2,
                zIndex: 9
            });
        }

        if (me.getShowLabels() && state.dayWidth >= 8) {
            name = record.get('name');

            surface.add({
                type: 'text',
                text: Ext.String.ellipsis(String(name || ''), 32),
                x: shape.right + (handleShown ? 20 : 6),
                y: shape.cy,
                fontSize: 11,
                fontFamily: styles.fontFamily,
                textAlign: 'left',
                textBaseline: 'middle',
                fillStyle: styles.text,
                zIndex: 8
            });
        }
    },

    // The header: two rows of units, on top of everything.
    drawTimelineHeader: function (surface, state) {
        var me = this,
            styles = state.styles,
            left = state.left,
            topHeight = Math.floor(state.headerHeight / 2),
            ticks = me.axis.getTicks(left, left + state.width),
            lines = 'M0,' + topHeight + ' L' + state.width + ',' + topHeight +
                ' M0,' + (state.headerHeight - 0.5) + ' L' + state.width + ',' + (state.headerHeight - 0.5) + ' ';

        surface.add({
            type: 'rect',
            x: 0,
            y: 0,
            width: state.width,
            height: state.headerHeight,
            fillStyle: styles.headerFill,
            zIndex: 20
        });

        Ext.Array.each(ticks.top, function (tick) {
            var x = tick.x - left;

            lines += 'M' + Math.round(x) + ',0 L' + Math.round(x) + ',' + topHeight + ' ';

            // The label stays in view while its unit is partly out of it, and is only written if it fits
            // in what is left of the unit.
            me.addTimelineLabel(surface, state, tick.label, Math.max(x, 0) + 6, topHeight / 2, 'left',
                x + tick.width - Math.max(x, 0) - 6);
        });

        Ext.Array.each(ticks.bottom, function (tick) {
            var x = tick.x - left;

            lines += 'M' + Math.round(x) + ',' + topHeight + ' L' + Math.round(x) + ',' + state.headerHeight + ' ';

            me.addTimelineLabel(surface, state, tick.label, x + tick.width / 2, topHeight + (state.headerHeight - topHeight) / 2,
                'center', tick.width - 4, tick.shortLabel);
        });

        surface.add({
            type: 'path',
            path: lines,
            fillStyle: 'none',
            strokeStyle: styles.headerLine,
            lineWidth: 1,
            zIndex: 21
        });
    },

    // Writes a label of the header. If there is not `room` pixels for it, the short one is written (if
    // there is one and it fits), otherwise nothing.
    addTimelineLabel: function (surface, state, text, x, y, align, room, shortText) {
        var font = '11px ' + state.styles.fontFamily,
            measure = Ext.draw.TextMeasurer;

        if (room < measure.measureText(text, font).width) {
            if (!shortText || room < measure.measureText(shortText, font).width) {
                return;
            }

            text = shortText;
        }

        surface.add({
            type: 'text',
            text: text,
            x: x,
            y: y,
            fontSize: 11,
            fontFamily: state.styles.fontFamily,
            textAlign: align,
            textBaseline: 'middle',
            fillStyle: state.styles.headerText,
            zIndex: 22
        });
    },

    doDestroy: function () {
        var me = this;

        me.stopTimelinePan();

        if (me.tlEdit) {
            Ext.getDoc().un('keydown', me.onTimelineEditKey, me);
            me.tlEdit = null;
        }

        Ext.destroy(me.tlTaskListeners, me.tlLinkListeners, me.tlScroller, me.axis);
        me.tlTaskListeners = me.tlLinkListeners = me.tlScroller = me.tlSpacer = me.axis = null;
        me.tlLinks = me.tlBars = null;

        me.callParent();
    }
});
