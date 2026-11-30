/**
 * A Kanban board for the Classic toolkit: the cards of a store in columns by status, which the
 * user moves between columns and inside a column by dragging them, with a menu, or with the
 * keyboard. A column can have a WIP limit, and the board never saves the store: it only changes the
 * `statusField` and the `orderField` of the cards that move.
 *
 *     Ext.create('NC.kanban.Board', {
 *         renderTo: Ext.getBody(),
 *         height: 500,
 *         store: cardsStore,
 *         columns: [
 *             { value: 'todo', title: 'To do' },
 *             { value: 'doing', title: 'In progress', wipLimit: 3 },
 *             { value: 'done', title: 'Done', done: true }
 *         ],
 *         listeners: {
 *             beforecardmove: function (board, record, from, to, index) {
 *                 return to !== 'done' || !!record.get('assignee');
 *             },
 *             cardmove: function (board, record, from, to, index) {
 *                 cardsStore.sync();
 *             }
 *         }
 *     });
 *
 * All our configs, methods and events live in {@link NC.kanban.BoardMixin} and are the same in the
 * Modern toolkit; this class builds the Classic containers. Give the board a height: the columns
 * scroll inside it.
 */
Ext.define('NC.kanban.Board', {
    extend: 'Ext.container.Container',
    xtype: 'nc-kanban',

    mixins: [
        'NC.kanban.BoardMixin'
    ],

    requires: [
        'NC.kanban.Column'
    ],

    cls: 'nc-kanban',

    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this;

        me.items = [{
            xtype: 'container',
            itemId: 'columns',
            cls: 'nc-kb-columns',
            flex: 1,
            scrollable: 'x',
            layout: {
                type: 'hbox',
                align: 'stretch'
            },
            items: me.createKanbanColumns()
        }, {
            xtype: 'component',
            itemId: 'status',
            cls: 'nc-kb-status',
            html: '<div class="nc-kb-live" role="status" aria-live="polite"></div>'
        }];

        me.callParent();

        me.initKanban();
    },

    getKanbanStatusEl: function () {
        var status = this.getComponent('status');

        return status && status.rendered ? status.getEl().down('.nc-kb-live') : null;
    },

    doDestroy: function () {
        this.destroyKanban();
        this.callParent();
    }
});
