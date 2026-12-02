/**
 * A Gantt chart for the Modern toolkit: the tasks of a project in a tree on the left, and a timeline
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
 * Classic toolkit; this class makes the tree grid and the splitter. Give the chart a height.
 */
Ext.define('NC.gantt.Gantt', {
    extend: 'Ext.Container',
    xtype: 'nc-gantt',

    mixins: [
        'NC.gantt.GanttMixin'
    ],

    requires: [
        'Ext.grid.Tree',
        'Ext.field.Date',
        'Ext.field.Number',
        'Ext.field.Text',
        'Ext.grid.column.Date',
        'Ext.grid.plugin.CellEditing',
        'Ext.menu.Menu',
        'Ext.MessageBox',
        'Ext.panel.Resizer',
        'NC.gantt.Timeline'
    ],

    cls: 'nc-gantt',

    layout: 'hbox',

    initialize: function () {
        var me = this;

        me.callParent();

        me.ganttTree = me.add({
            xtype: 'tree',
            itemId: 'tree',
            cls: 'nc-gantt-tree',
            width: me.getTreeWidth(),
            store: me.getTaskStore(),
            rootVisible: false,
            columns: me.getGanttColumns(),
            // Double tap edits a cell; what is edited goes through the chart, not to the record.
            plugins: {
                cellediting: true
            },
            listeners: {
                beforestartedit: me.onGanttBeforeEdit,
                beforecomplete: me.onGanttBeforeComplete,
                scope: me
            },
            resizable: {
                edges: 'east',
                dynamic: true,
                split: true,
                minSize: [220, null]
            }
        });

        me.ganttTimeline = me.add(me.createGanttTimeline());

        // The tree has its rows once it is painted.
        me.ganttTree.on('painted', function () {
            Ext.defer(me.initGantt, 20, me);
        }, me, { single: true });
    },

    // The editors of the default columns. A Modern field takes `dateFormat` for a date.
    getGanttEditor: function (kind) {
        switch (kind) {
            case 'date':
                return { xtype: 'datefield', dateFormat: 'Y-m-d' };
            case 'days':
                return { xtype: 'numberfield', minValue: 1, decimals: 0 };
            case 'percent':
                return { xtype: 'numberfield', minValue: 0, maxValue: 100, decimals: 0 };
            default:
                return { xtype: 'textfield' };
        }
    },

    // The cell editor tells the grid (`beforestartedit` and `beforecomplete` are relayed to it).
    onGanttBeforeEdit: function (editor, el, value, location) {
        return this.canEditGanttCell(location.record, location.column.getDataIndex());
    },

    // The edit is made through the chart. The editor is then cancelled, so it does not write the value
    // to the record (a start is not a field to write: it becomes a constraint).
    onGanttBeforeComplete: function (editor, value, startValue, location) {
        this.completeGanttCellEdit(location.record, location.column.getDataIndex(), value);
        editor.cancelEdit();

        return false;
    },

    bindGanttTree: function () {
        var me = this,
            tree = me.ganttTree;

        me.ganttScrollListener = tree.getScrollable().on({
            scroll: me.onGanttTreeScroll,
            scope: me,
            destroyable: true
        });

        tree.on('selectionchange', function (view, records) {
            me.onGanttTreeSelect(records && records[0] || null);
        });

        // The menu of a row (the context menu key opens it too).
        tree.on('childcontextmenu', function (view, location) {
            if (!me.getReadOnly() && location.record) {
                location.event.stopEvent();
                me.showGanttTaskMenu(location.record, location.event.getXY());
            }
        });
    },

    // A menu of `{ text, handler }` items at a place of the page.
    showGanttMenu: function (items, xy) {
        var me = this;

        Ext.destroy(me.ganttMenu);

        me.ganttMenu = Ext.create({
            xtype: 'menu',
            items: items
        });

        me.ganttMenu.showAt(xy[0], xy[1]);
    },

    // The height of the rows and of the header, with a style sheet (the grid measures its rows once and
    // is told to do it again).
    applyGanttTreeSizes: function (row, header) {
        var me = this,
            tree = me.ganttTree,
            id = 'nc-gantt-css-' + me.getId(),
            scope = '#' + me.getId() + ' .nc-gantt-tree ';

        if (me.ganttSheet) {
            Ext.util.CSS.removeStyleSheet(me.ganttSheet);
        }

        Ext.util.CSS.createStyleSheet(
            scope + '.x-gridrow { height: ' + row + 'px; min-height: ' + row + 'px; }' +
            scope + '.x-gridcell { padding-top: 0; padding-bottom: 0; }' +
            scope + '.x-gridcell .x-body-el, ' + scope + '.x-gridcell .x-inner-el { min-height: 0; }' +
            scope + '.x-headercontainer .x-gridcolumn { height: ' + (header - 1) + 'px; }', id);

        me.ganttSheet = id;

        // The grid measures a row once: it is told to do it again with the new style sheet.
        if (tree) {
            tree.rowHeight = 0;
            tree.refresh();
        }
    },

    measureGanttRow: function () {
        var row = this.ganttTree.element.down('.x-gridrow');

        return row ? row.getHeight() : 0;
    },

    // From the top of the timeline to the top of the rows: the header and what is around it. It is worked
    // out from a row that is drawn, whatever the scroll is.
    measureGanttHeader: function () {
        var me = this,
            tree = me.ganttTree,
            item = tree.element.down('.x-gridrow'),
            record = item && tree.mapToRecord(item),
            index = record ? me.getTaskStore().indexOf(record) : 0;

        if (!item) {
            return tree.getHeaderContainer().element.getHeight();
        }

        return Math.round(item.getY() + tree.getScrollable().getPosition().y - index * me.measureGanttRow() -
            me.ganttTimeline.element.getY());
    },

    getGanttScrollTop: function () {
        return this.ganttTree.getScrollable().getPosition().y;
    },

    scrollGanttTreeBy: function (distance) {
        this.ganttTree.getScrollable().scrollBy(0, distance);
    },

    getGanttTreeSelection: function () {
        var selection = this.ganttTree.getSelection();

        return Ext.isArray(selection) ? selection[0] || null : selection || null;
    },

    selectGanttTreeNode: function (node) {
        var tree = this.ganttTree;

        if (node) {
            tree.ensureVisible(node, { select: true });
        }
        else {
            tree.setSelection(null);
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
