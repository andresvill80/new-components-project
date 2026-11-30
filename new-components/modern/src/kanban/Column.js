/**
 * A column of the Modern {@link NC.kanban.Board}: a header (title, count, WIP limit and a button
 * that collapses it) and a view of its cards, drawn from a chained store of the board's store. The
 * behavior is in {@link NC.kanban.ColumnMixin} and {@link NC.kanban.DragDropMixin}, shared with
 * Classic; this class builds the Modern components. A board makes its columns, they are not
 * created on their own.
 */
Ext.define('NC.kanban.Column', {
    extend: 'Ext.Container',
    xtype: 'nc-kanbancolumn',

    mixins: [
        'NC.kanban.ColumnMixin',
        'NC.kanban.DragDropMixin'
    ],

    requires: [
        'Ext.dataview.DataView'
    ],

    cls: 'nc-kanbancolumn',

    layout: 'vbox',

    width: 280,

    margin: '0 8 0 0',

    initialize: function () {
        var me = this,
            board = me.getBoard(),
            view;

        me.callParent();

        view = {
            xtype: 'dataview',
            itemId: 'cards',
            cls: 'nc-kb-cards',
            flex: 1,
            store: me.createKanbanStore(),
            scrollable: true,
            selectable: false,
            deferEmptyText: false,
            emptyText: '<div class="nc-kb-empty">' + Ext.String.htmlEncode(board.emptyText) + '</div>',
            itemConfig: {
                cls: 'nc-kb-item'
            },
            itemTpl: board.createKanbanViewTpl(false)
        };

        if (board.getSkeleton()) {
            view.plugins = {
                'nc-skeleton': {
                    preset: 'card',
                    store: board.getStore()
                }
            };
        }

        me.kanbanHeader = me.add({
            xtype: 'component',
            cls: 'nc-kb-header',
            html: ''
        });

        me.kanbanCards = me.add(view);

        me.initKanbanColumn();
    },

    getKanbanEl: function () {
        return this.element;
    },

    getKanbanViewEl: function () {
        return this.kanbanCards.element;
    },

    getKanbanHeaderEl: function () {
        return this.kanbanHeader.element;
    },

    setKanbanHeaderHtml: function (html) {
        this.kanbanHeader.setHtml(html);
    },

    setKanbanViewHidden: function (hidden) {
        this.kanbanCards.setHidden(hidden);
    },

    doDestroy: function () {
        this.destroyKanbanColumn();
        this.callParent();
    }
});
