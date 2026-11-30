/**
 * A column of the Classic {@link NC.kanban.Board}: a header (title, count, WIP limit and a button
 * that collapses it) and a view of its cards, drawn from a chained store of the board's store. The
 * behavior is in {@link NC.kanban.ColumnMixin} and {@link NC.kanban.DragDropMixin}, shared with
 * Modern; this class builds the Classic components. A board makes its columns, they are not
 * created on their own.
 */
Ext.define('NC.kanban.Column', {
    extend: 'Ext.container.Container',
    xtype: 'nc-kanbancolumn',

    mixins: [
        'NC.kanban.ColumnMixin',
        'NC.kanban.DragDropMixin'
    ],

    requires: [
        'Ext.view.View'
    ],

    cls: 'nc-kanbancolumn',

    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    width: 280,

    margin: '0 8 0 0',

    initComponent: function () {
        var me = this,
            board = me.getBoard(),
            view;

        view = {
            xtype: 'dataview',
            itemId: 'cards',
            cls: 'nc-kb-cards',
            flex: 1,
            store: me.createKanbanStore(),
            scrollable: 'y',
            disableSelection: true,
            trackOver: false,
            deferEmptyText: false,
            emptyText: '<div class="nc-kb-empty">' + Ext.String.htmlEncode(board.emptyText) + '</div>',
            itemSelector: '.nc-kb-card',
            tpl: board.createKanbanViewTpl(true)
        };

        if (board.getSkeleton()) {
            view.plugins = [{
                ptype: 'nc-skeleton',
                preset: 'card',
                store: board.getStore()
            }];
        }

        me.items = [{
            xtype: 'component',
            itemId: 'header',
            cls: 'nc-kb-header',
            html: ''
        }, view];

        me.callParent();

        // After the first layout the view and the header are drawn.
        me.on('boxready', me.initKanbanColumn, me, { single: true });
    },

    getKanbanEl: function () {
        return this.el;
    },

    getKanbanViewEl: function () {
        return this.getComponent('cards').getEl();
    },

    getKanbanHeaderEl: function () {
        return this.getComponent('header').getEl();
    },

    setKanbanHeaderHtml: function (html) {
        this.getComponent('header').update(html);
    },

    setKanbanViewHidden: function (hidden) {
        this.getComponent('cards').setHidden(hidden);
    },

    doDestroy: function () {
        this.destroyKanbanColumn();
        this.callParent();
    }
});
