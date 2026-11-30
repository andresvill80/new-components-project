/**
 * Drag and drop of the cards of a {@link NC.kanban.Column}, with the core `Ext.drag.Source` and
 * `Ext.drag.Target` (the same classes in both toolkits). The source is the view of the cards and
 * only starts on a card; the target is the whole column, so a card can be dropped on the header or
 * on the empty part of a column. The board decides what a drop means (it is a plain move, see
 * {@link NC.kanban.BoardMixin#moveCard}), the column only gives it the pointer and shows the marker.
 *
 * The cards are found by the class `nc-kb-card`. A drag that starts on the menu button of a card is
 * not a drag.
 */
Ext.define('NC.kanban.DragDropMixin', {
    mixinId: 'kanbandragdrop',

    requires: [
        'Ext.drag.Source',
        'Ext.drag.Target',
        'Ext.drag.proxy.Placeholder'
    ],

    /**
     * Makes the column a source and a target of drags. Does nothing on a board that is not
     * draggable: `allowDrag` is read at the start of every drag, so it can change later.
     * @protected
     */
    initKanbanDrag: function () {
        var me = this,
            board = me.getBoard(),
            group = 'nc-kanban-' + board.getId();

        me.kanbanSource = new Ext.drag.Source({
            element: me.getKanbanViewEl(),
            handle: '.nc-kb-card',
            groups: group,
            activateOnLongPress: 'touch',
            activeCls: 'nc-kb-dragging',
            describe: function (info) {
                board.describeCardDrag(me, info);
            },
            proxy: {
                type: 'placeholder',
                cls: 'nc-kb-proxy',
                getElement: function () {
                    return Ext.getBody().createChild({
                        cls: 'nc-kb-proxy',
                        html: Ext.String.htmlEncode(board.getDraggedTitle())
                    });
                }
            },
            listeners: {
                beforedragstart: function (source, info, e) {
                    return board.canStartCardDrag(e);
                },
                dragend: function () {
                    board.endCardDrag();
                },
                dragcancel: function () {
                    board.endCardDrag();
                }
            }
        });

        me.kanbanTarget = new Ext.drag.Target({
            element: me.getKanbanEl(),
            groups: group,
            listeners: {
                dragmove: function (target, info) {
                    board.onCardDragMove(me, info);
                },
                dragleave: function () {
                    board.onCardDragLeave(me);
                },
                drop: function (target, info) {
                    board.onCardDrop(me, info);
                }
            }
        });
    },

    destroyKanbanDrag: function () {
        var me = this;

        Ext.destroy(me.kanbanSource, me.kanbanTarget);
        me.kanbanSource = me.kanbanTarget = null;
    }
});
