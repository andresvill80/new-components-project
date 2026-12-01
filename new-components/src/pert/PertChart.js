/**
 * A PERT chart of a project: a box for every task with its early start, duration and early finish
 * on top, its name in the middle and its late start, slack and late finish at the bottom, linked by
 * arrows from left to right. The tasks and links that are on the critical path are red. It is the
 * same class in Classic and Modern: it extends `Ext.draw.Container`, which both toolkits have, and
 * uses only core events.
 *
 *     Ext.create('NC.pert.PertChart', {
 *         renderTo: Ext.getBody(),
 *         width: 900,
 *         height: 500,
 *         taskStore: taskStore,              // NC.schedule.TaskStore
 *         dependencyStore: dependencyStore,  // NC.schedule.DependencyStore
 *         projectStart: '2026-01-05',
 *         listeners: {
 *             taskselect: function (chart, task) { Ext.toast(task.get('name')); }
 *         }
 *     });
 *
 * ## What it shows
 *
 * With {@link #autoSchedule} (the default) the chart runs `NC.schedule.Scheduler` on the stores and
 * writes the results to the task records, and it does so again, a moment after any change to a
 * task (its name, duration, milestone or constraint), to a link, or to the structure of the
 * tasks. Every value in a box is a field of the task record, so it is exactly what the scheduler
 * calculated ({@link #nodeFields} says which field goes where). Summary tasks are not drawn, only
 * their subtasks. If the scheduler finds a problem (a loop of links, for example) the chart shows
 * the messages instead of a drawing.
 *
 * A link is red when both its tasks are critical and it is what decides when the second one
 * starts. A milestone is a diamond.
 *
 * ## Moving around
 *
 * Drag the background to pan, turn the wheel or pinch to zoom, hover a box to highlight the tasks
 * before and after it, click or tap a box to select it. With the chart focused, the arrows move the
 * selection along the links (left and right) and between the tasks of a layer (up and down), `+`
 * and `-` zoom, `0` fits the chart, and the selected task is read by screen readers.
 *
 * The chart does its own hit testing, because the one of the draw package does not take the zoom
 * and the pan into account.
 */
Ext.define('NC.pert.PertChart', {
    extend: 'Ext.draw.Container',
    xtype: 'nc-pertchart',

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.Function',
        'Ext.Object',
        'Ext.String',
        'Ext.data.StoreManager',
        'Ext.draw.Container',
        'Ext.draw.TextMeasurer',
        'NC.pert.Layout',
        'NC.schedule.Calendar',
        'NC.schedule.Scheduler'
    ],

    /**
     * @event taskselect
     * Fires when a task is selected, by a click, a tap or the keyboard, or by {@link #selectTask}.
     * @param {NC.pert.PertChart} chart This chart.
     * @param {NC.schedule.Task} task The task, or `null` when the selection was cleared.
     */

    /**
     * @event layoutchange
     * Fires after the chart was scheduled, laid out and drawn again (or showed an error message).
     * @param {NC.pert.PertChart} chart This chart.
     */

    /**
     * @property {String} selectionText
     * What a screen reader reads for the selected task: `{0}` is the name, `{1}` the start, `{2}` the
     * end, `{3}` the slack in working days and `{4}` the text of a critical task.
     */
    selectionText: '{0}: starts {1}, ends {2}, {3} days of slack{4}',

    /**
     * @property {String} criticalText
     * Added to what a screen reader reads when the selected task is critical.
     */
    criticalText: ', on the critical path',

    /**
     * @property {String} errorTitle
     * The title of the message that shows when the project cannot be scheduled.
     */
    errorTitle: 'The project cannot be scheduled',

    /**
     * @property {String} emptyText
     * The message of a chart with no tasks.
     */
    emptyText: 'There are no tasks to show',

    /**
     * @property {String} ariaLabel
     * The name of the chart for screen readers.
     */
    ariaLabel: 'PERT chart',

    /**
     * @property {Number} minZoom
     * The smallest scale.
     */
    minZoom: 0.1,

    /**
     * @property {Number} maxZoom
     * The biggest scale.
     */
    maxZoom: 3,

    /**
     * @property {Number} detailZoom
     * Below this scale the texts are not drawn: only the boxes and the links.
     */
    detailZoom: 0.35,

    config: {
        /**
         * @cfg {NC.schedule.TaskStore} taskStore
         * The tasks. Only the tasks that have no subtasks are drawn.
         */
        taskStore: null,

        /**
         * @cfg {NC.schedule.DependencyStore} dependencyStore
         * The links between the tasks. Only `'FS'` links are drawn.
         */
        dependencyStore: null,

        /**
         * @cfg {NC.schedule.Calendar/Object} calendar
         * The calendar for the scheduler, or its config.
         */
        calendar: null,

        /**
         * @cfg {Date/String} projectStart
         * The start of the project, for the scheduler (see `NC.schedule.Scheduler`).
         */
        projectStart: null,

        /**
         * @cfg {Number} nodeWidth
         * Width of a box, in pixels at a zoom of 1.
         */
        nodeWidth: 160,

        /**
         * @cfg {Number} nodeHeight
         * Height of a box.
         */
        nodeHeight: 80,

        /**
         * @cfg {Number} layerGap
         * Space between two columns of boxes.
         */
        layerGap: 60,

        /**
         * @cfg {Number} rowGap
         * Space between two boxes of a column.
         */
        rowGap: 24,

        /**
         * @cfg {Boolean} showCriticalPath
         * `true` to draw the critical tasks and links in red.
         */
        showCriticalPath: true,

        /**
         * @cfg {Boolean} showSlack
         * `true` to show the slack in the box (the middle of the bottom row).
         */
        showSlack: true,

        /**
         * @cfg {Boolean} autoSchedule
         * `true` to run the scheduler (and write the results to the records) whenever the stores
         * change. With `false` the chart only draws what the records have, and the application
         * must schedule them.
         */
        autoSchedule: true,

        /**
         * @cfg {Object} nodeFields
         * The field of the task that goes in each place of the box: `start`, `duration` and
         * `finish` (top row), `title` (middle), `lateStart`, `slack` and `lateFinish` (bottom
         * row). Dates are written with {@link #dateFormat}. Only the places you give are changed:
         * `{ start: 'start', finish: 'end' }` shows the dates of the tasks and not the early ones.
         */
        nodeFields: {},

        /**
         * @cfg {String} dateFormat
         * `Ext.Date` format of the dates in the boxes.
         */
        dateFormat: 'M j',

        /**
         * @cfg {Object} styles
         * The colors and the font of the drawing (a canvas cannot read the SASS variables). Any of:
         * `nodeFill`, `nodeStroke`, `criticalFill`, `criticalStroke`, `milestoneFill`,
         * `milestoneStroke`, `text`, `mutedText`, `lines`, `edge`, `criticalEdge`, `highlight`,
         * `selected`, `errorFill`, `errorStroke` and `fontFamily`.
         */
        styles: {}
    },

    // The values that are not changed by what the user sets.
    pertNodeFieldDefaults: {
        start: 'earlyStart',
        duration: 'duration',
        finish: 'earlyFinish',
        title: 'name',
        lateStart: 'lateStart',
        slack: 'totalSlack',
        lateFinish: 'lateFinish'
    },

    pertStyleDefaults: {
        nodeFill: '#ffffff',
        nodeStroke: '#8a9099',
        criticalFill: '#fdecea',
        criticalStroke: '#c62828',
        milestoneFill: '#e3f2fd',
        milestoneStroke: '#1565c0',
        text: '#202124',
        mutedText: '#5f6368',
        lines: '#c8cbd0',
        edge: '#8a9099',
        criticalEdge: '#c62828',
        highlight: '#1565c0',
        selected: '#1565c0',
        errorFill: '#fdecea',
        errorStroke: '#c62828',
        fontFamily: 'Arial, Helvetica, sans-serif'
    },

    // The fields of a task that make the schedule change when they change.
    pertInputFields: ['name', 'duration', 'milestone', 'constraintType', 'constraintDate', 'percentDone'],

    constructor: function (config) {
        var me = this;

        me.pertNodes = {};
        me.pertEdges = [];
        me.pertTexts = [];
        me.viewScale = 1;
        me.viewX = 0;
        me.viewY = 0;
        me.pertAutoFit = true;

        me.callParent([config]);

        me.on('bodyresize', me.onPertResize, me);

        // The size may be there already (Modern knows it as it is created).
        if (me.size) {
            me.onPertResize(me, me.size);
        }
    },

    applyTaskStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyDependencyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyNodeFields: function (fields) {
        return Ext.apply({}, fields, this.pertNodeFieldDefaults);
    },

    applyStyles: function (styles) {
        return Ext.apply({}, styles, this.pertStyleDefaults);
    },

    updateTaskStore: function (store) {
        var me = this;

        Ext.destroy(me.pertTaskListeners);
        me.pertTaskListeners = null;

        if (store) {
            me.pertTaskListeners = store.on({
                nodeappend: 'requestPertRefresh',
                nodeinsert: 'requestPertRefresh',
                noderemove: 'requestPertRefresh',
                rootchange: 'requestPertRefresh',
                load: 'requestPertRefresh',
                update: 'onPertTaskUpdate',
                scope: me,
                destroyable: true
            });
        }

        me.requestPertRefresh();
    },

    updateDependencyStore: function (store) {
        var me = this;

        Ext.destroy(me.pertLinkListeners);
        me.pertLinkListeners = null;

        if (store) {
            me.pertLinkListeners = store.on({
                datachanged: 'requestPertRefresh',
                refresh: 'requestPertRefresh',
                update: 'requestPertRefresh',
                scope: me,
                destroyable: true
            });
        }

        me.requestPertRefresh();
    },

    updateCalendar: function () {
        this.requestPertRefresh();
    },

    updateProjectStart: function () {
        this.requestPertRefresh();
    },

    updateNodeWidth: function () {
        this.requestPertRefresh();
    },

    updateNodeHeight: function () {
        this.requestPertRefresh();
    },

    updateLayerGap: function () {
        this.requestPertRefresh();
    },

    updateRowGap: function () {
        this.requestPertRefresh();
    },

    updateShowCriticalPath: function () {
        this.requestPertRefresh();
    },

    updateShowSlack: function () {
        this.requestPertRefresh();
    },

    updateAutoSchedule: function () {
        this.requestPertRefresh();
    },

    updateNodeFields: function () {
        this.requestPertRefresh();
    },

    updateDateFormat: function () {
        this.requestPertRefresh();
    },

    updateStyles: function () {
        this.requestPertRefresh();
    },

    // A task changed: the schedule only changes if one of its inputs did (the scheduler itself
    // writes the other fields, which must not start another round).
    onPertTaskUpdate: function (store, record, operation, modifiedFieldNames) {
        var me = this;

        if (me.pertScheduling) {
            return;
        }

        if (!me.getAutoSchedule() || !modifiedFieldNames ||
            Ext.Array.intersect(modifiedFieldNames, me.pertInputFields).length) {
            me.requestPertRefresh();
        }
    },

    /**
     * Asks for the chart to be scheduled and drawn again a moment from now (several changes that
     * come together make one).
     * @private
     */
    requestPertRefresh: function () {
        var me = this;

        if (me.pertReady && !me.destroyed) {
            me.pertBuffered = me.pertBuffered || Ext.Function.createBuffered(me.refresh, 60, me);
            me.pertBuffered();
        }
    },

    // ---------------------------------------------------------------------------------------
    // Setting up

    onPertResize: function (chart, size) {
        var me = this;

        if (!me.pertReady) {
            me.pertReady = true;
            me.initPertElement();
            me.refresh();
        }
        else if (me.pertAutoFit && me.pertLayout) {
            me.fit();
        }
    },

    initPertElement: function () {
        var me = this,
            el = me.element;

        el.set({
            tabindex: '0',
            role: 'application',
            'aria-label': me.ariaLabel
        });

        // What a screen reader reads when the selection changes.
        me.pertLive = el.createChild({
            tag: 'div',
            role: 'status',
            'aria-live': 'polite',
            style: 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;'
        });

        el.on({
            keydown: me.onPertKeyDown,
            mousemove: me.onPertMouseMove,
            mouseleave: me.onPertMouseLeave,
            click: me.onPertClick,
            wheel: me.onPertWheel,
            dragstart: me.onPertDragStart,
            drag: me.onPertDrag,
            dragend: me.onPertDragEnd,
            pinchstart: me.onPertPinchStart,
            pinch: me.onPertPinch,
            scope: me
        });
    },

    // ---------------------------------------------------------------------------------------
    // Scheduling and drawing

    /**
     * Schedules the project (if {@link #autoSchedule} is on), lays it out and draws it again. The
     * chart does this by itself when the stores change; call it after changing something it cannot
     * see, like a record changed with `silent: true`.
     */
    refresh: function () {
        var me = this,
            result, leaves, graph, layout;

        if (!me.pertReady || me.destroyed) {
            return;
        }

        result = me.runPertScheduler();
        me.pertResult = result;

        if (!result.ok) {
            me.showPertMessage(me.errorTitle, Ext.Array.pluck(result.errors, 'message'));

            return;
        }

        leaves = me.getPertLeaves();

        if (!leaves.length) {
            me.showPertMessage(me.emptyText, []);

            return;
        }

        graph = me.getPertGraph(leaves);

        // The lag of each link, to tell which links decide the dates.
        me.pertLags = {};

        Ext.Array.each(graph.edges, function (edge) {
            me.pertLags[edge.from + '>' + edge.to] = edge.lag;
        });

        layout = NC.pert.Layout.compute(graph, {
            nodeWidth: me.getNodeWidth(),
            nodeHeight: me.getNodeHeight(),
            layerGap: me.getLayerGap(),
            rowGap: me.getRowGap()
        });

        me.pertLayout = layout;
        me.pertRecords = {};

        Ext.Array.each(leaves, function (record) {
            me.pertRecords[String(record.getId())] = record;
        });

        // A selection of a task that is gone is dropped.
        if (me.pertSelected && !me.pertRecords[me.pertSelected]) {
            me.pertSelected = null;
            me.fireEvent('taskselect', me, null);
        }

        me.drawPert();

        if (me.pertAutoFit) {
            me.fit();
        }
        else {
            me.applyPertView();
        }

        me.fireEvent('layoutchange', me);
    },

    runPertScheduler: function () {
        var me = this,
            result;

        // The scheduler writes to the records, which must not start another refresh.
        me.pertScheduling = true;

        try {
            result = NC.schedule.Scheduler.schedule(me.getTaskStore(), me.getDependencyStore(), {
                projectStart: me.getProjectStart(),
                calendar: me.getCalendar() || undefined,
                write: me.getAutoSchedule()
            });
        }
        finally {
            me.pertScheduling = false;
        }

        return result;
    },

    // The tasks that have no subtasks, in the order of the tree.
    getPertLeaves: function () {
        var store = this.getTaskStore(),
            root = store && store.getRoot(),
            leaves = [];

        if (root) {
            root.cascade(function (node) {
                if (!node.isRoot() && !node.hasChildNodes()) {
                    leaves.push(node);
                }
            });
        }

        return leaves;
    },

    getPertGraph: function (leaves) {
        var store = this.getDependencyStore(),
            known = {},
            edges = [];

        Ext.Array.each(leaves, function (record) {
            known[String(record.getId())] = true;
        });

        Ext.Array.each(store ? store.getRange() : [], function (link) {
            var from = String(link.get('from')),
                to = String(link.get('to'));

            if (link.get('type') === 'FS' && known[from] && known[to]) {
                edges.push({ from: from, to: to, lag: link.get('lag') });
            }
        });

        return {
            nodes: Ext.Array.map(leaves, function (record) {
                return { id: String(record.getId()) };
            }),
            edges: edges
        };
    },

    getPertSurface: function () {
        return this.getSurface('main');
    },

    // Draws the layout: the links first, so the boxes are on top of them.
    drawPert: function () {
        var me = this,
            surface = me.getPertSurface(),
            layout = me.pertLayout,
            result = me.pertResult,
            critical = me.getShowCriticalPath(),
            styles = me.getStyles();

        surface.removeAll(true);
        me.pertNodes = {};
        me.pertEdges = [];
        me.pertTexts = [];
        me.pertDetailHidden = false;

        Ext.Array.each(layout.edges, function (edge) {
            var from = me.pertRecords[edge.from],
                to = me.pertRecords[edge.to],
                info = result.tasks,
                // A link is on the critical path when it decides when the second task starts.
                drives = !!info[edge.from] && !!info[edge.to] &&
                    info[edge.to].esIndex === info[edge.from].efIndex + me.getPertLag(edge),
                isCritical = critical && from.get('critical') && to.get('critical') && drives;

            me.addPertEdge(surface, edge, isCritical, styles);
        });

        Ext.Array.each(layout.layers, function (layer) {
            Ext.Array.each(layer, function (id) {
                me.addPertNode(surface, layout.nodes[id], me.pertRecords[id], critical, styles);
            });
        });

        me.applyPertStates();
    },

    getPertLag: function (edge) {
        return this.pertLags[edge.from + '>' + edge.to] || 0;
    },

    addPertEdge: function (surface, edge, critical, styles) {
        var me = this,
            points = edge.points,
            last = points[points.length - 1],
            path = Ext.Array.map(points, function (point, index) {
                return (index ? 'L' : 'M') + point[0] + ',' + point[1];
            }).join(' '),
            color = critical ? styles.criticalEdge : styles.edge,
            width = critical ? 2.5 : 1.5;

        me.pertEdges.push({
            from: edge.from,
            to: edge.to,
            critical: critical,
            color: color,
            width: width,
            alpha: 1,
            sprites: [
                surface.add({
                    type: 'path',
                    path: path,
                    fillStyle: 'none',
                    strokeStyle: color,
                    lineWidth: width,
                    zIndex: critical ? 2 : 1
                }),
                // The arrow head: it points right, into the box.
                surface.add({
                    type: 'path',
                    path: 'M' + (last[0] - 10) + ',' + (last[1] - 5) + ' L' + last[0] + ',' + last[1] +
                        ' L' + (last[0] - 10) + ',' + (last[1] + 5) + ' Z',
                    fillStyle: color,
                    strokeStyle: color,
                    lineWidth: 1,
                    zIndex: critical ? 2 : 1
                })
            ]
        });
    },

    addPertNode: function (surface, spot, record, critical, styles) {
        var me = this,
            milestone = record.get('milestone'),
            isCritical = critical && record.get('critical'),
            node = {
                id: spot.id,
                spot: spot,
                milestone: milestone,
                critical: isCritical,
                stroke: isCritical ? styles.criticalStroke : (milestone ? styles.milestoneStroke : styles.nodeStroke),
                width: isCritical ? 2.5 : 1.5,
                alpha: 1,
                sprites: [],
                texts: []
            };

        node.fill = isCritical ? styles.criticalFill : (milestone ? styles.milestoneFill : styles.nodeFill);

        if (milestone) {
            me.addPertMilestone(surface, node, record, styles);
        }
        else {
            me.addPertBox(surface, node, record, styles);
        }

        me.pertNodes[spot.id] = node;
    },

    // The box of a task: three places on top, the name, and three at the bottom.
    addPertBox: function (surface, node, record, styles) {
        var me = this,
            spot = node.spot,
            w = me.getNodeWidth(),
            h = me.getNodeHeight(),
            x = spot.x,
            y = spot.y,
            band = Math.max(22, h * 0.28),
            cx = [x + w / 6, x + w / 2, x + w * 5 / 6],
            fields = me.getNodeFields();

        node.rect = surface.add({
            type: 'rect',
            x: x,
            y: y,
            width: w,
            height: h,
            radius: 4,
            fillStyle: node.fill,
            strokeStyle: node.stroke,
            lineWidth: node.width,
            zIndex: 3
        });

        node.sprites.push(node.rect, surface.add({
            type: 'path',
            path: 'M' + x + ',' + (y + band) + ' L' + (x + w) + ',' + (y + band) +
                ' M' + x + ',' + (y + h - band) + ' L' + (x + w) + ',' + (y + h - band) +
                ' M' + (x + w / 3) + ',' + y + ' L' + (x + w / 3) + ',' + (y + band) +
                ' M' + (x + w * 2 / 3) + ',' + y + ' L' + (x + w * 2 / 3) + ',' + (y + band) +
                ' M' + (x + w / 3) + ',' + (y + h - band) + ' L' + (x + w / 3) + ',' + (y + h) +
                ' M' + (x + w * 2 / 3) + ',' + (y + h - band) + ' L' + (x + w * 2 / 3) + ',' + (y + h),
            fillStyle: 'none',
            strokeStyle: styles.lines,
            lineWidth: 1,
            zIndex: 4
        }));

        me.addPertText(surface, node, me.getPertValue(record, fields.start), cx[0], y + band / 2, 11, false, styles.text);
        me.addPertText(surface, node, me.getPertValue(record, fields.duration), cx[1], y + band / 2, 11, true, styles.text);
        me.addPertText(surface, node, me.getPertValue(record, fields.finish), cx[2], y + band / 2, 11, false, styles.text);
        me.addPertText(surface, node, me.fitPertText(me.getPertValue(record, fields.title), w - 12, 13, true),
            x + w / 2, y + h / 2, 13, true, styles.text);
        me.addPertText(surface, node, me.getPertValue(record, fields.lateStart), cx[0], y + h - band / 2, 11, false, styles.mutedText);
        me.addPertText(surface, node, me.getShowSlack() ? me.getPertValue(record, fields.slack) : '', cx[1], y + h - band / 2, 11,
            true, node.critical ? styles.criticalStroke : styles.mutedText);
        me.addPertText(surface, node, me.getPertValue(record, fields.lateFinish), cx[2], y + h - band / 2, 11, false, styles.mutedText);
    },

    // A milestone: a diamond with its name and its date.
    addPertMilestone: function (surface, node, record, styles) {
        var me = this,
            spot = node.spot,
            w = Math.min(me.getNodeWidth(), me.getNodeHeight() * 1.7),
            h = me.getNodeHeight(),
            cx = spot.x + me.getNodeWidth() / 2,
            cy = spot.y + h / 2,
            fields = me.getNodeFields();

        node.rect = surface.add({
            type: 'path',
            path: 'M' + cx + ',' + spot.y + ' L' + (cx + w / 2) + ',' + cy + ' L' + cx + ',' + (spot.y + h) +
                ' L' + (cx - w / 2) + ',' + cy + ' Z',
            fillStyle: node.fill,
            strokeStyle: node.stroke,
            lineWidth: node.width,
            zIndex: 3
        });

        node.sprites.push(node.rect);

        me.addPertText(surface, node, me.fitPertText(me.getPertValue(record, fields.title), w * 0.6, 12, true), cx, cy - 7, 12, true, styles.text);
        me.addPertText(surface, node, me.getPertValue(record, fields.start), cx, cy + 9, 11, false, styles.mutedText);
    },

    addPertText: function (surface, node, text, x, y, size, bold, color) {
        var sprite = surface.add({
            type: 'text',
            text: text,
            x: x,
            y: y,
            fontSize: size,
            fontWeight: bold ? 'bold' : 'normal',
            fontFamily: this.getStyles().fontFamily,
            textAlign: 'center',
            textBaseline: 'middle',
            fillStyle: color,
            zIndex: 5
        });

        node.sprites.push(sprite);
        node.texts.push(sprite);
        this.pertTexts.push(sprite);
    },

    // The text of a field of a task: dates with the format, the rest as it is.
    getPertValue: function (record, field) {
        var value = field ? record.get(field) : '';

        if (Ext.isDate(value)) {
            return Ext.Date.format(value, this.getDateFormat());
        }

        return Ext.isEmpty(value) ? '' : String(value);
    },

    // Shortens a text with "..." so it fits a width.
    fitPertText: function (text, width, size, bold) {
        var font = (bold ? 'bold ' : '') + size + 'px ' + this.getStyles().fontFamily,
            measure = function (value) {
                return Ext.draw.TextMeasurer.measureText(value, font).width;
            },
            low = 0,
            high = text.length,
            middle;

        if (measure(text) <= width) {
            return text;
        }

        // The longest start of the text that fits with the dots after it.
        while (low < high) {
            middle = Math.ceil((low + high) / 2);

            if (measure(text.slice(0, middle) + '…') <= width) {
                low = middle;
            }
            else {
                high = middle - 1;
            }
        }

        return text.slice(0, low) + '…';
    },

    // Shows a message on the whole chart and nothing else: the title and a line for each text.
    showPertMessage: function (title, lines) {
        var me = this,
            surface = me.getPertSurface(),
            styles = me.getStyles(),
            size = me.size || me.element.getSize(),
            y = 36;

        surface.removeAll(true);
        surface.resetTransform();
        me.pertNodes = {};
        me.pertEdges = [];
        me.pertTexts = [];
        me.pertLayout = null;

        if (me.pertSelected) {
            me.pertSelected = null;
            me.fireEvent('taskselect', me, null);
        }

        if (lines.length) {
            surface.add({
                type: 'rect',
                x: 8,
                y: 8,
                width: Math.max(0, size.width - 16),
                height: Math.max(0, size.height - 16),
                radius: 4,
                fillStyle: styles.errorFill,
                strokeStyle: styles.errorStroke,
                lineWidth: 2
            });
        }

        surface.add({
            type: 'text',
            text: title,
            x: 24,
            y: y,
            fontSize: 16,
            fontWeight: 'bold',
            fontFamily: styles.fontFamily,
            textAlign: 'left',
            textBaseline: 'middle',
            fillStyle: lines.length ? styles.criticalStroke : styles.mutedText
        });

        Ext.Array.each(lines.slice(0, 8), function (line) {
            y += 26;

            surface.add({
                type: 'text',
                text: me.fitPertMessage(line, size.width - 48),
                x: 24,
                y: y,
                fontSize: 13,
                fontFamily: styles.fontFamily,
                textAlign: 'left',
                textBaseline: 'middle',
                fillStyle: styles.text
            });
        });

        surface.setDirty(true);
        me.renderFrame();
        me.fireEvent('layoutchange', me);
    },

    fitPertMessage: function (text, width) {
        return this.fitPertText(text, width, 13, false);
    },

    // ---------------------------------------------------------------------------------------
    // The view: pan and zoom

    applyPertView: function () {
        var me = this,
            surface = me.getPertSurface();

        surface.matrix.set(me.viewScale, 0, 0, me.viewScale, me.viewX, me.viewY);
        surface.matrix.inverse(surface.inverseMatrix);
        surface.setDirty(true);

        me.updatePertDetail();
        me.renderFrame();
    },

    // Far away the texts cannot be read and only cost time: they are not drawn.
    updatePertDetail: function () {
        var me = this,
            hide = me.viewScale < me.detailZoom;

        if (hide !== me.pertDetailHidden) {
            me.pertDetailHidden = hide;

            Ext.Array.each(me.pertTexts, function (sprite) {
                sprite.setAttributes({ hidden: hide });
            });
        }
    },

    /**
     * Zooms and moves the chart so all of it is in view.
     */
    fit: function () {
        var me = this,
            layout = me.pertLayout,
            size = me.size || (me.element && me.element.getSize()),
            margin = 24,
            scale;

        me.pertAutoFit = true;

        if (!layout || !size || !layout.width || !size.width) {
            return;
        }

        scale = Math.min((size.width - margin * 2) / layout.width, (size.height - margin * 2) / layout.height, 1.5);
        me.viewScale = Math.max(me.minZoom, scale);
        me.viewX = (size.width - layout.width * me.viewScale) / 2;
        me.viewY = (size.height - layout.height * me.viewScale) / 2;

        me.applyPertView();
    },

    /**
     * Zooms in a step, around the center of the chart.
     */
    zoomIn: function () {
        this.zoomPertBy(1.25);
    },

    /**
     * Zooms out a step, around the center of the chart.
     */
    zoomOut: function () {
        this.zoomPertBy(1 / 1.25);
    },

    /**
     * Gets the zoom: 1 is the size the boxes have in the configs.
     * @return {Number}
     */
    getZoom: function () {
        return this.viewScale;
    },

    /**
     * Sets the zoom, around the center of the chart.
     * @param {Number} scale Between 0.1 and 3.
     */
    setZoom: function (scale) {
        var me = this,
            size = me.size || me.element.getSize();

        me.zoomPertAt(scale, size.width / 2, size.height / 2);
    },

    zoomPertBy: function (factor) {
        this.setZoom(this.viewScale * factor);
    },

    // Zoom keeping the point of the chart that is under (x, y) where it is.
    zoomPertAt: function (scale, x, y) {
        var me = this,
            old = me.viewScale,
            next = Math.max(me.minZoom, Math.min(me.maxZoom, scale));

        me.pertAutoFit = false;
        me.viewX = x - (x - me.viewX) * next / old;
        me.viewY = y - (y - me.viewY) * next / old;
        me.viewScale = next;

        me.applyPertView();
    },

    /**
     * Moves the chart so a task is in the middle of the view (the zoom does not change).
     * @param {String/Number} id The id of the task.
     */
    scrollToTask: function (id) {
        var me = this,
            node = me.pertNodes[String(id)],
            size = me.size || me.element.getSize();

        if (node) {
            me.pertAutoFit = false;
            me.viewX = size.width / 2 - (node.spot.x + me.getNodeWidth() / 2) * me.viewScale;
            me.viewY = size.height / 2 - (node.spot.y + me.getNodeHeight() / 2) * me.viewScale;
            me.applyPertView();
        }
    },

    // Is a task in the view? If not, move to it.
    ensurePertVisible: function (id) {
        var me = this,
            node = me.pertNodes[id],
            size = me.size || me.element.getSize(),
            left, top;

        if (node) {
            left = node.spot.x * me.viewScale + me.viewX;
            top = node.spot.y * me.viewScale + me.viewY;

            if (left < 0 || top < 0 || left + me.getNodeWidth() * me.viewScale > size.width ||
                top + me.getNodeHeight() * me.viewScale > size.height) {
                me.scrollToTask(id);
            }
        }
    },

    /**
     * Saves the chart as an image (see `Ext.draw.Container.download`). It is what is in view, so
     * call {@link #fit} first to save all of it. `png` is saved by the browser; `svg` needs the SVG
     * engine; the other formats need a server (`downloadServerUrl`).
     * @param {Object} [config] The config of `download`: `format`, `filename`...
     * @return {Boolean}
     */
    exportImage: function (config) {
        return this.download(Ext.apply({ filename: 'pert-chart' }, config));
    },

    // ---------------------------------------------------------------------------------------
    // Selection and highlight

    /**
     * Gets the schedule that was calculated the last time.
     * @return {Object} The result of `NC.schedule.Scheduler.schedule`.
     */
    getScheduleResult: function () {
        return this.pertResult || null;
    },

    /**
     * Gets the layout of the last drawing (see `NC.pert.Layout`).
     * @return {Object} `null` if nothing was drawn.
     */
    getPertLayout: function () {
        return this.pertLayout || null;
    },

    /**
     * Gets the task that is selected.
     * @return {NC.schedule.Task} `null` if there is none.
     */
    getSelectedTask: function () {
        return this.pertSelected && this.pertRecords ? this.pertRecords[this.pertSelected] || null : null;
    },

    /**
     * Selects a task.
     * @param {String/Number} id The id of the task, or `null` to select nothing.
     */
    selectTask: function (id) {
        var me = this,
            key = id === null || id === undefined ? null : String(id),
            record;

        if (key !== null && !me.pertNodes[key]) {
            key = null;
        }

        if (key === me.pertSelected) {
            return;
        }

        me.pertSelected = key;
        record = me.getSelectedTask();

        me.applyPertStates();
        me.announcePertTask(record);
        me.fireEvent('taskselect', me, record);
    },

    announcePertTask: function (record) {
        var me = this,
            info = record && me.pertResult && me.pertResult.tasks[String(record.getId())];

        if (me.pertLive) {
            me.pertLive.setHtml(info ? Ext.String.htmlEncode(Ext.String.format(me.selectionText,
                record.get('name'), me.getPertValue(record, 'start'), me.getPertValue(record, 'end'),
                info.totalSlack, info.critical ? me.criticalText : '')) : '');
        }
    },

    setPertHover: function (id) {
        if (id !== this.pertHover) {
            this.pertHover = id;
            this.applyPertStates();
        }
    },

    // The look of the boxes and the links: the selected one, the ones next to what is hovered or
    // selected, and the others dimmed. Only what changes is touched.
    applyPertStates: function () {
        var me = this,
            styles = me.getStyles(),
            focus = me.pertHover || me.pertSelected,
            near = {},
            neighbors = me.pertLayout && focus ? me.pertLayout.neighbors[focus] : null;

        if (neighbors) {
            near[focus] = true;
            Ext.Array.each(neighbors.predecessors.concat(neighbors.successors), function (id) {
                near[id] = true;
            });
        }

        Ext.Object.each(me.pertNodes, function (id, node) {
            var selected = id === me.pertSelected,
                stroke = selected ? styles.selected : (id === focus ? styles.highlight : node.base),
                width = selected || id === focus ? 3 : node.width,
                alpha = neighbors && !near[id] ? 0.3 : 1;

            stroke = stroke || node.stroke;

            if (stroke !== node.currentStroke || width !== node.currentWidth) {
                node.rect.setAttributes({ strokeStyle: stroke, lineWidth: width });
                node.currentStroke = stroke;
                node.currentWidth = width;
            }

            me.setPertAlpha(node, alpha);
        });

        Ext.Array.each(me.pertEdges, function (edge) {
            var touches = neighbors && (edge.from === focus || edge.to === focus),
                color = touches ? styles.highlight : edge.color,
                width = touches ? 3 : edge.width,
                alpha = neighbors && !touches ? 0.15 : 1;

            if (color !== edge.currentColor || width !== edge.currentWidth) {
                edge.sprites[0].setAttributes({ strokeStyle: color, lineWidth: width });
                edge.sprites[1].setAttributes({ fillStyle: color, strokeStyle: color });
                edge.currentColor = color;
                edge.currentWidth = width;
            }

            if (alpha !== edge.alpha) {
                edge.alpha = alpha;
                Ext.Array.each(edge.sprites, function (sprite) {
                    sprite.setAttributes({ globalAlpha: alpha });
                });
            }
        });

        me.renderFrame();
    },

    setPertAlpha: function (node, alpha) {
        if (alpha !== node.alpha) {
            node.alpha = alpha;

            Ext.Array.each(node.sprites, function (sprite) {
                sprite.setAttributes({ globalAlpha: alpha });
            });
        }
    },

    // ---------------------------------------------------------------------------------------
    // The mouse, the touch screen and the keyboard

    // The id of the task under a mouse or touch event, or `null`. The position is taken to the
    // chart's own coordinates with the view backwards.
    getPertTaskAt: function (e) {
        var me = this,
            xy = me.getPertSurface().getEventXY(e),
            x = (xy[0] - me.viewX) / me.viewScale,
            y = (xy[1] - me.viewY) / me.viewScale,
            w = me.getNodeWidth(),
            h = me.getNodeHeight(),
            found = null;

        Ext.Object.each(me.pertNodes, function (id, node) {
            var spot = node.spot;

            if (x >= spot.x && x <= spot.x + w && y >= spot.y && y <= spot.y + h) {
                found = id;

                return false;
            }
        });

        return found;
    },

    onPertMouseMove: function (e) {
        var me = this,
            id;

        if (me.pertDragging) {
            return;
        }

        id = me.getPertTaskAt(e);

        me.element.setStyle('cursor', id ? 'pointer' : 'grab');
        me.setPertHover(id);
    },

    onPertMouseLeave: function () {
        this.setPertHover(null);
    },

    onPertClick: function (e) {
        var me = this;

        if (!me.pertJustDragged) {
            me.selectTask(me.getPertTaskAt(e));
        }
    },

    onPertWheel: function (e) {
        var me = this,
            xy = me.getPertSurface().getEventXY(e),
            dy = Ext.isNumber(e.deltaY) ? e.deltaY : e.getWheelDeltas().y;

        e.stopEvent();

        if (dy) {
            me.zoomPertAt(me.viewScale * (dy < 0 ? 1.1 : 1 / 1.1), xy[0], xy[1]);
        }
    },

    onPertDragStart: function (e) {
        var me = this;

        me.pertDragging = true;
        me.pertLast = e.getXY();
        me.setPertHover(null);
        me.element.setStyle('cursor', 'grabbing');
    },

    onPertDrag: function (e) {
        var me = this,
            xy = e.getXY();

        if (me.pertDragging && me.pertLast) {
            me.viewX += xy[0] - me.pertLast[0];
            me.viewY += xy[1] - me.pertLast[1];
            me.pertLast = xy;
            me.pertAutoFit = false;
            me.applyPertView();
        }
    },

    // The click that follows a drag is not a click on a task.
    onPertDragEnd: function () {
        var me = this;

        me.pertDragging = false;
        me.pertJustDragged = true;
        me.element.setStyle('cursor', 'grab');

        Ext.defer(function () {
            me.pertJustDragged = false;
        }, 80);
    },

    onPertPinchStart: function () {
        this.pertPinchBase = this.viewScale;
    },

    onPertPinch: function (e) {
        this.setZoom((this.pertPinchBase || this.viewScale) * e.scale);
    },

    onPertKeyDown: function (e) {
        var me = this,
            key = e.getKey(),
            layout = me.pertLayout,
            current = me.pertSelected,
            next = null;

        if (!layout) {
            return;
        }

        // 107 and 187 are +, 109, 173 and 189 are -, 48 and 96 are 0 (the keys of the keyboard and
        // of the number pad).
        if (key === 107 || key === 187 || key === 61) {
            me.zoomIn();
        }
        else if (key === 109 || key === 189 || key === 173) {
            me.zoomOut();
        }
        else if (key === 48 || key === 96) {
            me.fit();
        }
        else if (key === e.LEFT || key === e.RIGHT || key === e.UP || key === e.DOWN) {
            next = me.getPertNeighbor(current, key, e);

            if (next) {
                me.selectTask(next);
                me.ensurePertVisible(next);
            }
        }
        else if (key === e.ENTER && current) {
            me.scrollToTask(current);
        }
        else {
            return;
        }

        e.stopEvent();
    },

    // The task to go to with an arrow key: along the links with left and right, and to the task
    // above or below in the same column with up and down. With nothing selected, the first one.
    getPertNeighbor: function (id, key, e) {
        var layout = this.pertLayout,
            spot, near, column, index;

        if (!id) {
            return layout.layers[0] && layout.layers[0][0];
        }

        spot = layout.nodes[id];
        near = layout.neighbors[id];

        if (key === e.RIGHT) {
            return near.successors[0] || null;
        }

        if (key === e.LEFT) {
            return near.predecessors[0] || null;
        }

        column = layout.layers[spot.layer];
        index = Ext.Array.indexOf(column, id) + (key === e.UP ? -1 : 1);

        return column[index] || null;
    },

    doDestroy: function () {
        var me = this;

        Ext.destroy(me.pertTaskListeners, me.pertLinkListeners, me.pertLive);
        me.pertTaskListeners = me.pertLinkListeners = me.pertLive = null;
        me.pertNodes = me.pertEdges = me.pertTexts = me.pertLayout = me.pertRecords = null;

        me.callParent();
    }
});
