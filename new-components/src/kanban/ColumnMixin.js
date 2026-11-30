/**
 * Shared behavior of {@link NC.kanban.Column} for both toolkits: the chained store of the column,
 * the header (title, count, WIP limit, collapse button), the clicks and keys of its cards, the
 * selection mark and the drop marker. The drag and drop is in {@link NC.kanban.DragDropMixin}.
 *
 * The toolkit class builds the header component and the view of the cards, and implements
 * {@link #getKanbanEl}, {@link #getKanbanViewEl}, {@link #getKanbanHeaderEl}, {@link #setKanbanHeaderHtml}
 * and {@link #setKanbanViewHidden}.
 */
Ext.define('NC.kanban.ColumnMixin', {
    mixinId: 'kanbancolumn',

    requires: [
        'Ext.Array',
        'Ext.String',
        'Ext.XTemplate',
        'Ext.data.ChainedStore',
        'Ext.event.Event',
        'NC.kanban.BoardUtil'
    ],

    config: {
        /**
         * @cfg {NC.kanban.Board} board
         * The board the column belongs to.
         */
        board: null,

        /**
         * @cfg {Number} kanbanIndex
         * Place of the column in the board.
         */
        kanbanIndex: 0,

        /**
         * @cfg {Object} value
         * What the `statusField` of the cards of this column has.
         */
        value: null,

        /**
         * @cfg {String} title
         * Title of the column.
         */
        title: '',

        /**
         * @cfg {Number} wipLimit
         * The most cards the column should have, or `null`.
         */
        wipLimit: null,

        /**
         * @cfg {Boolean} collapsed
         * `true` to show only the title, upright.
         */
        collapsed: false,

        /**
         * @cfg {Boolean} done
         * `true` for a column of finished work: its cards are never overdue.
         */
        done: false
    },

    /**
     * @property {Number} kanbanWidth
     * Width of the column, and of a collapsed one (`kanbanCollapsedWidth`).
     */
    kanbanWidth: 280,

    kanbanCollapsedWidth: 44,

    updateWipLimit: function () {
        this.refreshKanbanHeader();
    },

    updateTitle: function () {
        this.refreshKanbanHeader();
    },

    updateCollapsed: function (collapsed) {
        var me = this;

        if (me.kanbanReady) {
            me.applyKanbanCollapsed(collapsed);
        }
    },

    /**
     * Makes the store of the column: the cards of the board that have its value, in order.
     * @return {Ext.data.ChainedStore}
     * @protected
     */
    createKanbanStore: function () {
        var me = this,
            board = me.getBoard(),
            status = board.getStatusField(),
            value = me.getValue();

        // Registered now: the cards ask the board for their column (a "done" one) as they are drawn.
        board.registerKanbanColumn(me);

        me.kanbanStore = Ext.create('Ext.data.ChainedStore', {
            source: board.getStore(),
            filters: [{
                filterFn: function (record) {
                    return record.get(status) === value;
                }
            }],
            sorters: [{
                property: board.getOrderField(),
                direction: 'ASC'
            }]
        });

        return me.kanbanStore;
    },

    /**
     * Starts the column once it is drawn: header, listeners and drag and drop.
     * @protected
     */
    initKanbanColumn: function () {
        var me = this,
            el = me.getKanbanEl(),
            headerEl = me.getKanbanHeaderEl();

        el.set({ role: 'region', 'aria-label': me.getTitle() });

        me.kanbanStoreListeners = me.kanbanStore.on({
            datachanged: 'refreshKanbanHeader',
            refresh: 'refreshKanbanHeader',
            scope: me,
            destroyable: true
        });

        headerEl.on('click', me.onKanbanToggleClick, me, { delegate: '.nc-kb-toggle' });
        me.getKanbanViewEl().on('click', me.onKanbanCardClick, me, { delegate: '.nc-kb-card' });

        // native: Ext element listeners cannot listen in the capture phase, and the key navigation of
        // the view would otherwise see the arrows (and move the focus) before the board does.
        me.kanbanKeyListener = function (domEvent) {
            me.getBoard().onKanbanKeyDown(new Ext.event.Event(domEvent), me);
        };

        me.kanbanKeyDom = el.dom;
        me.kanbanKeyDom.addEventListener('keydown', me.kanbanKeyListener, true);

        me.kanbanReady = true;
        me.applyKanbanCollapsed(me.getCollapsed());
        me.initKanbanDrag();
    },

    onKanbanCardClick: function (e) {
        this.getBoard().onKanbanCardClick(e, this);
    },

    onKanbanToggleClick: function () {
        this.setCollapsed(!this.getCollapsed());
    },

    applyKanbanCollapsed: function (collapsed) {
        var me = this;

        me.toggleCls('nc-kb-collapsed', collapsed);
        me.setKanbanViewHidden(collapsed);
        me.setWidth(collapsed ? me.kanbanCollapsedWidth : me.kanbanWidth);
        me.refreshKanbanHeader();
    },

    /**
     * Draws the header again: the title, the count and the limit.
     * @protected
     */
    refreshKanbanHeader: function () {
        var me = this,
            board = me.getBoard(),
            store = me.kanbanStore,
            count = store ? store.getCount() : 0,
            limit = me.getWipLimit(),
            state = NC.kanban.BoardUtil.getWipState(count, limit),
            collapsed = me.getCollapsed();

        if (!me.kanbanReady || me.destroyed) {
            return;
        }

        Ext.Array.each(['none', 'ok', 'full', 'over'], function (name) {
            me.toggleCls('nc-kb-wip-' + name, name === state);
        });

        me.setKanbanHeaderHtml(me.getKanbanHeaderTpl().apply({
            title: me.getTitle(),
            count: limit ? count + ' / ' + limit : String(count),
            countLabel: limit ? Ext.String.format(board.wipText, count, limit) : String(count),
            toggle: board.getCollapsibleColumns(),
            expanded: !collapsed,
            toggleLabel: Ext.String.format(collapsed ? board.expandText : board.collapseText, me.getTitle())
        }));
    },

    getKanbanHeaderTpl: function () {
        var proto = NC.kanban.ColumnMixin.prototype;

        return proto.kanbanHeaderTpl || (proto.kanbanHeaderTpl = new Ext.XTemplate(
            '<span class="nc-kb-title">{title:htmlEncode}</span>',
            '<span class="nc-kb-count" aria-label="{countLabel:htmlEncode}">{count:htmlEncode}</span>',
            '<tpl if="toggle">',
                '<button type="button" class="nc-kb-toggle" aria-expanded="{expanded}" ',
                    'aria-label="{toggleLabel:htmlEncode}" title="{toggleLabel:htmlEncode}"></button>',
            '</tpl>',
            {
                compiled: true
            }
        ));
    },

    /**
     * Gets the elements of the cards of the column that are drawn, in order.
     * @return {HTMLElement[]}
     */
    getCardNodes: function () {
        return this.getKanbanViewEl().query('.nc-kb-card');
    },

    /**
     * Gives the focus to a card.
     * @param {Ext.data.Model} record
     */
    focusCard: function (record) {
        var id = String(record.getId()),
            node = Ext.Array.findBy(this.getCardNodes(), function (card) {
                return Ext.fly(card).getAttribute('data-id') === id;
            });

        if (node) {
            Ext.fly(node).focus();
        }
    },

    /**
     * Marks the card that is selected (the board knows which).
     */
    syncSelection: function () {
        var id = this.getBoard().getSelectedId();

        if (!this.kanbanReady) {
            return;
        }

        Ext.Array.each(this.getCardNodes(), function (node) {
            var el = Ext.fly(node);

            el.toggleCls('nc-kb-selected', el.getAttribute('data-id') === id);
        });
    },

    /**
     * Shows where a dragged card would go.
     * @param {Object} state `{ index, nodes }` of the board's `getDropState`.
     * @param {Boolean} ok `false` if the column does not accept the card.
     * @protected
     */
    showDropMarker: function (state, ok) {
        var me = this,
            nodes = state.nodes;

        me.clearDropMarker();
        me.addCls(ok ? 'nc-kb-drop-ok' : 'nc-kb-drop-blocked');

        if (!ok || !nodes.length) {
            return;
        }

        if (state.index < nodes.length) {
            Ext.fly(nodes[state.index]).addCls('nc-kb-drop-before');
        }
        else {
            Ext.fly(nodes[nodes.length - 1]).addCls('nc-kb-drop-after');
        }
    },

    clearDropMarker: function () {
        var me = this;

        if (!me.kanbanReady || me.destroyed) {
            return;
        }

        me.removeCls(['nc-kb-drop-ok', 'nc-kb-drop-blocked']);

        Ext.Array.each(me.getKanbanViewEl().query('.nc-kb-drop-before, .nc-kb-drop-after'), function (node) {
            Ext.fly(node).removeCls(['nc-kb-drop-before', 'nc-kb-drop-after']);
        });
    },

    destroyKanbanColumn: function () {
        var me = this;

        me.kanbanReady = false;
        me.destroyKanbanDrag();

        if (me.kanbanKeyDom) {
            // native: matches the addEventListener of initKanbanColumn
            me.kanbanKeyDom.removeEventListener('keydown', me.kanbanKeyListener, true);
            me.kanbanKeyDom = me.kanbanKeyListener = null;
        }

        if (me.getBoard()) {
            me.getBoard().unregisterKanbanColumn(me);
        }

        Ext.destroy(me.kanbanStoreListeners, me.kanbanStore);
        me.kanbanStoreListeners = me.kanbanStore = null;
    }
});
