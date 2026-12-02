/**
 * A Gantt chart for the Classic toolkit: the tasks of a project in a tree on the left, and a timeline
 * with a bar for every task on the right, with the links between them. The two have the same rows and
 * scroll together. The schedule comes from `NC.schedule.Scheduler`, which the chart runs by itself when
 * the tasks or the links change.
 *
 *     Ext.create('NC.gantt.Gantt', {
 *         renderTo: Ext.getBody(),
 *         height: 500,
 *         taskStore: taskStore,              // NC.schedule.TaskStore
 *         dependencyStore: dependencyStore,  // NC.schedule.DependencyStore
 *         projectStart: '2026-01-05',
 *         zoomLevel: 'week',
 *         listeners: {
 *             taskselect: function (gantt, task) { Ext.toast(task.get('name')); }
 *         }
 *     });
 *
 * All our configs, methods and events live in {@link NC.gantt.GanttMixin} and are the same in the
 * Modern toolkit; this class makes the tree panel and the splitter. Give the chart a height.
 */
Ext.define('NC.gantt.Gantt', {
    extend: 'Ext.container.Container',
    xtype: 'nc-gantt',

    mixins: [
        'NC.gantt.GanttMixin'
    ],

    requires: [
        'Ext.form.field.Date',
        'Ext.form.field.Number',
        'Ext.form.field.Text',
        'Ext.grid.column.Date',
        'Ext.grid.plugin.CellEditing',
        'Ext.menu.Menu',
        'Ext.window.MessageBox',
        'Ext.tree.Column',
        'Ext.tree.Panel',
        'NC.gantt.Timeline'
    ],

    cls: 'nc-gantt',

    layout: {
        type: 'hbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this;

        me.items = [{
            xtype: 'treepanel',
            itemId: 'tree',
            cls: 'nc-gantt-tree',
            width: me.getTreeWidth(),
            minWidth: 220,
            split: true,
            store: me.getTaskStore(),
            rootVisible: false,
            columns: me.getGanttColumns(),
            // Double click edits a cell; what is edited goes through the chart, not to the record.
            plugins: [{
                ptype: 'cellediting',
                clicksToEdit: 2,
                listeners: {
                    beforeedit: me.onGanttBeforeEdit,
                    validateedit: me.onGanttValidateEdit,
                    scope: me
                }
            }],
            viewConfig: {
                // An edited cell is not marked with the red corner of a changed value: the chart works the
                // dates out again, and the records are not being sent anywhere.
                markDirty: false
            }
        }, me.createGanttTimeline()];

        me.callParent();

        me.ganttTree = me.getComponent('tree');
        me.ganttTimeline = me.getComponent('timeline');

        // The tree has its rows once its view is ready.
        me.ganttTree.on('viewready', function () {
            Ext.defer(me.initGantt, 20, me);
        }, me, { single: true });
    },

    // The editors of the default columns. A Classic field takes `format` for a date.
    getGanttEditor: function (kind) {
        switch (kind) {
            case 'date':
                return { xtype: 'datefield', format: 'Y-m-d', allowBlank: true };
            case 'days':
                return { xtype: 'numberfield', minValue: 1, allowDecimals: false };
            case 'percent':
                return { xtype: 'numberfield', minValue: 0, maxValue: 100, allowDecimals: false };
            default:
                return { xtype: 'textfield', allowBlank: false };
        }
    },

    onGanttBeforeEdit: function (editor, context) {
        return this.canEditGanttCell(context.record, context.field);
    },

    // The edit is made through the chart; the editor does not write the value (a start is not a field to
    // write: it becomes a constraint).
    onGanttValidateEdit: function (editor, context) {
        this.completeGanttCellEdit(context.record, context.field, context.value);
        context.cancel = true;

        return false;
    },

    bindGanttTree: function () {
        var me = this,
            tree = me.ganttTree;

        me.ganttScrollListener = tree.getView().getScrollable().on({
            scroll: me.onGanttTreeScroll,
            scope: me,
            destroyable: true
        });

        tree.on('selectionchange', function (selModel, selected) {
            me.onGanttTreeSelect(selected && selected[0] || null);
        });

        // The menu of a row (the context menu key opens it too).
        tree.on('itemcontextmenu', function (view, record, item, index, e) {
            if (!me.getReadOnly()) {
                e.stopEvent();
                me.showGanttTaskMenu(record, e.getXY());
            }
        });
    },

    // A menu of `{ text, handler }` items at a place of the page.
    showGanttMenu: function (items, xy) {
        var me = this;

        Ext.destroy(me.ganttMenu);

        me.ganttMenu = Ext.create('Ext.menu.Menu', {
            items: items
        });

        me.ganttMenu.showAt(xy);
    },

    // The height of the rows and of the header, with a style sheet.
    applyGanttTreeSizes: function (row, header) {
        var me = this,
            tree = me.ganttTree,
            id = 'nc-gantt-css-' + me.getId(),
            scope = '#' + me.getId() + ' .nc-gantt-tree ',
            inner = row - 1;

        if (me.ganttSheet) {
            Ext.util.CSS.removeStyleSheet(me.ganttSheet);
        }

        Ext.util.CSS.createStyleSheet(
            scope + '.x-grid-cell-inner { height: ' + inner + 'px; line-height: ' + inner + 'px; padding-top: 0; padding-bottom: 0; }' +
            scope + '.x-column-header-inner { height: ' + (header - 1) + 'px; }' +
            scope + '.x-column-header-text-container { height: ' + (header - 1) + 'px; }' +
            scope + '.x-column-header-text { line-height: ' + (header - 1) + 'px; }', id);

        me.ganttSheet = id;

        if (tree && tree.rendered) {
            tree.getView().refresh();
        }
    },

    measureGanttRow: function () {
        var item = this.ganttTree.getView().getEl().down('.x-grid-item');

        return item ? item.getHeight() : 0;
    },

    // From the top of the timeline to the top of the rows: the header and the borders of the tree. It is
    // worked out from a row that is drawn, whatever the scroll is.
    measureGanttHeader: function () {
        var me = this,
            view = me.ganttTree.getView(),
            item = view.getEl().down('.x-grid-item'),
            record = item && view.getRecord(item.dom),
            index = record ? me.getTaskStore().indexOf(record) : 0;

        if (!item) {
            return me.ganttTree.headerCt.getHeight();
        }

        return Math.round(item.getY() + view.getScrollable().getPosition().y - index * me.measureGanttRow() -
            me.ganttTimeline.element.getY());
    },

    getGanttScrollTop: function () {
        return this.ganttTree.getView().getScrollable().getPosition().y;
    },

    scrollGanttTreeBy: function (distance) {
        this.ganttTree.getView().getScrollable().scrollBy(0, distance);
    },

    getGanttTreeSelection: function () {
        return this.ganttTree.getSelectionModel().getSelection()[0] || null;
    },

    selectGanttTreeNode: function (node) {
        var tree = this.ganttTree;

        if (node) {
            tree.ensureVisible(node, { select: true });
        }
        else {
            tree.getSelectionModel().deselectAll();
        }
    },

    ensureGanttVisible: function (node) {
        this.ganttTree.ensureVisible(node);
    },

    doDestroy: function () {
        this.destroyGantt();
        this.callParent();
    }
});
