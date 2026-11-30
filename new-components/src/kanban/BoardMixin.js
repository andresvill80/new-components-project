/**
 * Shared behavior of {@link NC.kanban.Board} for both toolkits: the configs, the field mapping, the
 * moves (with the WIP limit and the cancelable event), the selection, the keyboard, the menu of a
 * card, the status message, and what the drag and drop of the columns asks of the board.
 *
 * The toolkit class makes the columns ({@link #createKanbanColumns}) and implements
 * {@link #setKanbanStatus}'s element ({@link #getKanbanStatusEl}). Every column is an
 * `nc-kanbancolumn` that has a chained store of the board's store.
 *
 * The board changes the records (`statusField` and `orderField`) and never saves them: the
 * application does that, for example with the store's `sync()`.
 */
Ext.define('NC.kanban.BoardMixin', {
    mixinId: 'kanbanboard',

    requires: [
        'Ext.Array',
        'Ext.String',
        'Ext.XTemplate',
        'Ext.data.StoreManager',
        'Ext.menu.Menu',
        'NC.kanban.BoardUtil',
        'NC.kanban.CardTpl'
    ],

    /**
     * @event beforecardmove
     * Fires before a card moves, by any means (drag, menu, keys or {@link #method-moveCard}).
     * Return `false` to cancel: the card stays where it was and no record changes.
     * @param {NC.kanban.Board} board This board.
     * @param {Ext.data.Model} record The card.
     * @param {Object} fromStatus The value of the column it is in.
     * @param {Object} toStatus The value of the column it goes to.
     * @param {Number} index The place it takes in that column (0 is the top).
     */

    /**
     * @event cardmove
     * Fires after a card moved and its records changed.
     * @param {NC.kanban.Board} board This board.
     * @param {Ext.data.Model} record The card.
     * @param {Object} fromStatus The value of the column it was in.
     * @param {Object} toStatus The value of the column it is in.
     * @param {Number} index The place it has in that column.
     */

    /**
     * @event cardselect
     * Fires when a card is selected (a click, or Enter on a card).
     * @param {NC.kanban.Board} board This board.
     * @param {Ext.data.Model} record The card.
     */

    /**
     * @property {String} menuLabel
     * Name of the button that opens the menu of a card: `{0}` is the title.
     */
    menuLabel: 'Move card: {0}',

    /**
     * @property {String} moveToText
     * Item of the menu of a card: `{0}` is the title of the column.
     */
    moveToText: 'Move to {0}',

    /**
     * @property {String} moveUpText
     * Item of the menu that moves a card up.
     */
    moveUpText: 'Move up',

    /**
     * @property {String} moveDownText
     * Item of the menu that moves a card down.
     */
    moveDownText: 'Move down',

    /**
     * @property {String} dueText
     * Text of a due date: `{0}` is the date.
     */
    dueText: 'Due {0}',

    /**
     * @property {String} overdueText
     * Text of a due date that has passed: `{0}` is the date.
     */
    overdueText: 'Overdue {0}',

    /**
     * @property {String} priorityText
     * What a screen reader reads for the priority of a card: `{0}` is the priority.
     */
    priorityText: 'Priority {0}',

    /**
     * @property {String} emptyText
     * What an empty column shows.
     */
    emptyText: 'No cards',

    /**
     * @property {String} movedText
     * Message after a move to another column: `{0}` is the title of the card, `{1}` the column.
     */
    movedText: '"{0}" moved to {1}',

    /**
     * @property {String} reorderedText
     * Message after a move inside a column: `{0}` is the title, `{1}` the place, `{2}` the count.
     */
    reorderedText: '"{0}" is now {1} of {2}',

    /**
     * @property {String} cancelledText
     * Message when the user cancels a drag with Escape.
     */
    cancelledText: 'Move cancelled',

    /**
     * @property {String} wipFullText
     * Message when a column is full and the limit is enforced: `{0}` is the title of the card,
     * `{1}` the column and `{2}` the limit.
     */
    wipFullText: '"{0}" did not move: {1} is full ({2} cards)',

    /**
     * @property {String} collapseText
     * Name of the button that collapses a column: `{0}` is the title of the column.
     */
    collapseText: 'Collapse {0}',

    /**
     * @property {String} expandText
     * Name of the button that expands a column: `{0}` is the title of the column.
     */
    expandText: 'Expand {0}',

    /**
     * @property {String} wipText
     * What a screen reader reads for the count of a column with a limit: `{0}` is the count and
     * `{1}` the limit.
     */
    wipText: '{0} of {1} cards',

    config: {
        /**
         * @cfg {Ext.data.Store/String} store
         * The store of the cards (a store, or the id of one). Read when the board is created.
         */
        store: null,

        /**
         * @cfg {Object[]} columns
         * The columns, left to right: `{ value, title, wipLimit, cls, collapsed, done }`. `value`
         * is what `statusField` has for the cards of the column; `wipLimit` is the most cards the
         * column should have; `done: true` marks a column of finished work, whose cards are never
         * shown as overdue.
         */
        columns: null,

        /**
         * @cfg {String} statusField
         * The field of a card that has the value of its column.
         */
        statusField: 'status',

        /**
         * @cfg {String} orderField
         * The field of a card that has its place in the column (1, 2, 3...).
         */
        orderField: 'order',

        /**
         * @cfg {String} titleField
         * The field with the title of the card.
         */
        titleField: 'title',

        /**
         * @cfg {String} descriptionField
         * The field with the text under the title.
         */
        descriptionField: 'description',

        /**
         * @cfg {String} assigneeField
         * The field with the name of the person, or an array of names: each is shown as an avatar.
         */
        assigneeField: 'assignee',

        /**
         * @cfg {String} tagsField
         * The field with an array of tags.
         */
        tagsField: 'tags',

        /**
         * @cfg {String} dueDateField
         * The field with the due date (a `Date`, or a `'Y-m-d'` text).
         */
        dueDateField: 'dueDate',

        /**
         * @cfg {String} priorityField
         * The field with the priority (for example `'high'`). The card gets the class
         * `nc-kb-p-high`.
         */
        priorityField: 'priority',

        /**
         * @cfg {String} dueFormat
         * `Ext.Date` format of the due date.
         */
        dueFormat: 'M j',

        /**
         * @cfg {String/String[]/Ext.XTemplate} cardTpl
         * Replaces the markup of a card. It gets the data of {@link NC.kanban.CardTpl#getData}.
         * The card must have the class `nc-kb-card` and the attribute `data-id="{id}"`.
         */
        cardTpl: null,

        /**
         * @cfg {Boolean} allowDrag
         * `true` to let the user move the cards by dragging them. The menu and the keys always work.
         */
        allowDrag: true,

        /**
         * @cfg {Boolean} enforceWipLimit
         * `true` to refuse a move that would put a column over its `wipLimit`. `false` only warns.
         */
        enforceWipLimit: false,

        /**
         * @cfg {Boolean} collapsibleColumns
         * `true` to let the user collapse a column.
         */
        collapsibleColumns: true,

        /**
         * @cfg {Boolean} skeleton
         * `true` to cover the columns with a skeleton while the store loads.
         */
        skeleton: false
    },

    applyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyColumns: function (columns) {
        return NC.kanban.BoardUtil.normalizeColumns(columns);
    },

    applyCardTpl: function (tpl) {
        return tpl && !tpl.isTemplate ? new Ext.XTemplate(tpl) : tpl;
    },

    /**
     * Starts the board. The toolkit class calls it once, after its columns exist.
     * @protected
     */
    initKanban: function () {
        var me = this;

        me.kbSelectedId = me.kbSelectedId || null;
        me.kbReady = true;
        me.setKanbanStatus('');
    },

    // ---------------------------------------------------------------------------------------
    // Columns and cards

    /**
     * Makes the configuration of the columns, to give them to the toolkit's container.
     * @return {Object[]}
     * @protected
     */
    createKanbanColumns: function () {
        var me = this;

        return Ext.Array.map(me.getColumns(), function (column, index) {
            return {
                xtype: 'nc-kanbancolumn',
                board: me,
                kanbanIndex: index,
                value: column.value,
                title: column.title,
                wipLimit: column.wipLimit,
                collapsed: column.collapsed,
                done: column.done,
                // userCls adds to the class of the column; `cls` would replace nc-kanbancolumn
                userCls: column.cls
            };
        });
    },

    registerKanbanColumn: function (column) {
        var me = this;

        me.kbColumns = me.kbColumns || [];
        me.kbColumns.push(column);
        me.kbColumns.sort(function (a, b) {
            return a.getKanbanIndex() - b.getKanbanIndex();
        });
    },

    unregisterKanbanColumn: function (column) {
        Ext.Array.remove(this.kbColumns || [], column);
    },

    /**
     * Gets the columns that are shown, left to right.
     * @return {NC.kanban.Column[]}
     */
    getKanbanColumns: function () {
        return (this.kbColumns || []).slice();
    },

    /**
     * Gets a column.
     * @param {Object} value The `value` of the column.
     * @return {NC.kanban.Column} `null` if there is none.
     */
    getColumn: function (value) {
        return Ext.Array.findBy(this.kbColumns || [], function (column) {
            return column.getValue() === value;
        }) || null;
    },

    /**
     * Gets the cards of a column in order.
     * @param {Object} value The `value` of the column.
     * @return {Ext.data.Model[]}
     */
    getCards: function (value) {
        return NC.kanban.BoardUtil.getColumnCards(this.getStore().getRange(), this.getKanbanFields(), value);
    },

    getKanbanFields: function () {
        return { status: this.getStatusField(), order: this.getOrderField() };
    },

    /**
     * Makes the template that the views of the columns use. It draws each card with
     * {@link #renderCard}.
     * @param {Boolean} each `true` for a template that draws every record (Classic), `false` for one
     * that draws one record (Modern).
     * @return {Ext.XTemplate}
     * @protected
     */
    createKanbanViewTpl: function (each) {
        var me = this;

        return new Ext.XTemplate(each ? '<tpl for=".">{[this.card(values)]}</tpl>' : '{[this.card(values)]}', {
            compiled: true,
            card: function (values) {
                return me.renderCard(values);
            }
        });
    },

    /**
     * Gets the markup of a card.
     * @param {Object} values The data of the record that the view gives.
     * @return {String}
     * @protected
     */
    renderCard: function (values) {
        var me = this,
            store = me.getStore(),
            record = store && store.getById(values[store.getModel().idProperty]),
            column = record && me.getColumn(record.get(me.getStatusField())),
            tpl = me.getCardTpl() || NC.kanban.CardTpl.getTpl();

        return record ? tpl.apply(NC.kanban.CardTpl.getData(record, me, column && column.getDone())) : '';
    },

    /**
     * Gets the record of a card element.
     * @param {HTMLElement/Ext.dom.Element} node The element, or something inside the card.
     * @return {Ext.data.Model} `null` if it is not in a card.
     */
    getCardRecord: function (node) {
        var card = node && Ext.fly(node).findParent('.nc-kb-card', 12),
            id = card && Ext.fly(card).getAttribute('data-id');

        return id ? this.getStore().getById(id) : null;
    },

    // ---------------------------------------------------------------------------------------
    // Selection

    /**
     * Gets the id of the card that is selected, as text.
     * @return {String} `null` if there is none.
     */
    getSelectedId: function () {
        return this.kbSelectedId || null;
    },

    /**
     * Gets the card that is selected.
     * @return {Ext.data.Model} `null` if there is none.
     */
    getSelectedCard: function () {
        var id = this.getSelectedId();

        return id ? this.getStore().getById(id) : null;
    },

    /**
     * Selects a card (this is also the card that shows as selected).
     * @param {Ext.data.Model} record
     */
    selectCard: function (record) {
        var me = this,
            id = record ? String(record.getId()) : null;

        if (id === me.kbSelectedId) {
            return;
        }

        me.kbSelectedId = id;

        Ext.Array.each(me.getKanbanColumns(), function (column) {
            column.syncSelection();
        });

        if (record) {
            me.fireEvent('cardselect', me, record);
        }
    },

    // ---------------------------------------------------------------------------------------
    // Moves

    /**
     * Moves a card to a column and a place in it. Changes the `statusField` of the card (if the
     * column is another one) and the `orderField` of the cards of the columns that are involved.
     * Does nothing, and returns `false`, if the card would stay where it is, if `beforecardmove`
     * returns `false` or if the column is full and `enforceWipLimit` is on.
     *
     * @param {Ext.data.Model} record The card.
     * @param {Object} toStatus The `value` of the column.
     * @param {Number} [index] The place in the column once the card is in it (0 is the top), among
     * the other cards of the column. The end if omitted.
     * @return {Boolean} `true` if the card moved.
     */
    moveCard: function (record, toStatus, index) {
        var me = this,
            util = NC.kanban.BoardUtil,
            fields = me.getKanbanFields(),
            from = record.get(fields.status),
            column = me.getColumn(toStatus),
            plan = util.planMove(me.getStore().getRange(), fields, record, toStatus, index),
            title = record.get(me.getTitleField()),
            count;

        if (!column || !plan.changes.length) {
            return false;
        }

        count = me.getCards(toStatus).length - (from === toStatus ? 1 : 0);

        if (!util.canEnter(count, column.getWipLimit(), me.getEnforceWipLimit(), from === toStatus)) {
            me.setKanbanStatus(Ext.String.format(me.wipFullText, title, column.getTitle(), column.getWipLimit()));

            return false;
        }

        if (me.fireEvent('beforecardmove', me, record, from, toStatus, plan.index) === false) {
            return false;
        }

        Ext.Array.each(plan.changes, function (change) {
            change.record.set(change.values);
        });

        me.setKanbanStatus(from === toStatus
            ? Ext.String.format(me.reorderedText, title, plan.index + 1, count + 1)
            : Ext.String.format(me.movedText, title, column.getTitle()));

        me.fireEvent('cardmove', me, record, from, toStatus, plan.index);

        return true;
    },

    /**
     * Moves a card and gives the focus back to it once the columns have been drawn again.
     * @param {Ext.data.Model} record
     * @param {Object} toStatus
     * @param {Number} index
     * @protected
     */
    moveCardWithFocus: function (record, toStatus, index) {
        if (this.moveCard(record, toStatus, index)) {
            this.focusCard(record);
        }
    },

    /**
     * Gives the focus to a card, after the views have drawn it again.
     * @param {Ext.data.Model} record
     */
    focusCard: function (record) {
        var me = this,
            token = (me.kbFocusToken = (me.kbFocusToken || 0) + 1),
            tries = [40, 120, 250, 450];

        Ext.undefer(me.kbFocusTimer);

        // The views draw the card again after a move, and Classic gives the focus back to the item
        // it had in the column: so the focus is asked for again a few times, until a key is pressed.
        function attempt() {
            var column = !me.destroyed && token === me.kbFocusToken &&
                    me.getColumn(record.get(me.getStatusField()));

            if (!column) {
                return;
            }

            column.focusCard(record);

            if (tries.length) {
                me.kbFocusTimer = Ext.defer(attempt, tries.shift());
            }
        }

        me.kbFocusTimer = Ext.defer(attempt, tries.shift());
    },

    // ---------------------------------------------------------------------------------------
    // The menu and the keyboard

    /**
     * Gets the items of the menu of a card: up, down, and a move to each other column.
     * @param {Ext.data.Model} record
     * @return {Object[]}
     * @protected
     */
    getCardMenuItems: function (record) {
        var me = this,
            util = NC.kanban.BoardUtil,
            status = record.get(me.getStatusField()),
            cards = me.getCards(status),
            position = Ext.Array.indexOf(cards, record),
            items = [];

        items.push({
            text: Ext.String.htmlEncode(me.moveUpText),
            disabled: position < 1,
            handler: function () {
                me.moveCardWithFocus(record, status, position - 1);
            }
        }, {
            text: Ext.String.htmlEncode(me.moveDownText),
            disabled: position >= cards.length - 1,
            handler: function () {
                me.moveCardWithFocus(record, status, position + 1);
            }
        });

        Ext.Array.each(me.getKanbanColumns(), function (column) {
            var value = column.getValue();

            if (value !== status) {
                items.push({
                    text: Ext.String.htmlEncode(Ext.String.format(me.moveToText, column.getTitle())),
                    disabled: !util.canEnter(me.getCards(value).length, column.getWipLimit(),
                        me.getEnforceWipLimit(), false),
                    handler: function () {
                        me.moveCardWithFocus(record, value);
                    }
                });
            }
        });

        return items;
    },

    /**
     * Shows the menu of a card next to an element.
     * @param {Ext.data.Model} record
     * @param {HTMLElement/Ext.dom.Element} el
     */
    showCardMenu: function (record, el) {
        var me = this,
            menu;

        Ext.destroy(me.kbMenu);

        menu = me.kbMenu = Ext.create('Ext.menu.Menu', {
            items: me.getCardMenuItems(record),
            listeners: {
                hide: function () {
                    // After the handler of the item that was chosen has run.
                    Ext.defer(function () {
                        if (me.kbMenu === menu) {
                            me.kbMenu = null;
                        }

                        Ext.destroy(menu);
                    }, 50);
                }
            }
        });

        menu.showBy(el);
    },

    /**
     * The keys of a card: arrows go to the next card, Alt and an arrow move it, Enter selects it,
     * `M`, Shift+F10 or the context menu key open its menu.
     * @param {NC.kanban.Column} column The column of the card.
     * @param {Ext.event.Event} e The keydown event.
     * @return {Boolean} `true` if the key was used.
     * @protected
     */
    onKanbanKeyDown: function (e, column) {
        var me = this,
            card = me.getKeyCard(e.target),
            record = card && me.getCardRecord(card),
            key = e.getKey(),
            status, cards, position, columns, at, other, target;

        if (!record || e.ctrlKey || e.metaKey) {
            return false;
        }

        // Another key press ends the wait for the focus to come back to a card that moved.
        me.kbFocusToken = (me.kbFocusToken || 0) + 1;

        status = record.get(me.getStatusField());
        cards = me.getCards(status);
        position = Ext.Array.indexOf(cards, record);
        columns = me.getKanbanColumns();
        at = Ext.Array.indexOf(columns, column);

        if (key === e.UP || key === e.DOWN) {
            if (e.altKey) {
                me.moveCardWithFocus(record, status, position + (key === e.UP ? -1 : 1));
            }
            else {
                target = cards[position + (key === e.UP ? -1 : 1)];

                if (target) {
                    column.focusCard(target);
                }
            }
        }
        else if (key === e.LEFT || key === e.RIGHT) {
            other = columns[at + (key === e.LEFT ? -1 : 1)];

            if (!other) {
                return false;
            }

            if (e.altKey) {
                me.moveCardWithFocus(record, other.getValue(), position);
            }
            else {
                // The card of the same place in the next column that has cards.
                while (other && !me.getCards(other.getValue()).length) {
                    other = columns[Ext.Array.indexOf(columns, other) + (key === e.LEFT ? -1 : 1)];
                }

                if (other) {
                    cards = me.getCards(other.getValue());
                    other.focusCard(cards[Math.min(position, cards.length - 1)]);
                }
            }
        }
        else if (key === e.ENTER || key === e.SPACE) {
            me.selectCard(record);
        }
        // 77 is M, 93 the context menu key, 121 F10 (written as numbers: not every one has a constant)
        else if (key === 77 || key === 93 || (key === 121 && e.shiftKey)) {
            me.showCardMenu(record, Ext.fly(card).down('.nc-kb-menu') || card);
        }
        else {
            return false;
        }

        e.stopEvent();

        return true;
    },

    /**
     * Gets the card element a key press belongs to. In Modern the focus can be on the item of the
     * view that wraps the card, so a target that holds exactly one card counts as that card.
     * @param {HTMLElement} target
     * @return {HTMLElement} `null` if the key is not for a card.
     * @private
     */
    getKeyCard: function (target) {
        var el = Ext.fly(target),
            card = el.findParent('.nc-kb-card', 12),
            inside;

        if (!card) {
            inside = el.query('.nc-kb-card');
            card = inside.length === 1 ? inside[0] : null;
        }

        return card;
    },

    /**
     * A card was clicked or tapped.
     * @param {NC.kanban.Column} column
     * @param {Ext.event.Event} e
     * @protected
     */
    onKanbanCardClick: function (e, column) {
        var me = this,
            record = me.getCardRecord(e.target),
            menu = Ext.fly(e.target).findParent('.nc-kb-menu', 6);

        if (!record) {
            return;
        }

        me.selectCard(record);

        if (menu) {
            me.showCardMenu(record, menu);
        }
    },

    // ---------------------------------------------------------------------------------------
    // What the drag and drop of the columns asks of the board

    /**
     * A drag starts: tells which card it is.
     * @param {NC.kanban.Column} column
     * @param {Ext.drag.Info} info
     * @protected
     */
    describeCardDrag: function (column, info) {
        var me = this,
            record = me.getCardRecord(info.eventTarget);

        me.kbDrag = record ? {
            record: record,
            id: String(record.getId()),
            title: String(record.get(me.getTitleField()))
        } : null;

        if (record) {
            info.setData('nc-kanban', me.kbDrag.id);

            // Escape cancels the drag (core Ext.drag does not listen to it).
            me.kbDrag.source = column.kanbanSource;
            Ext.destroy(me.kbEscListener);
            me.kbEscListener = Ext.getDoc().on('keydown', me.onCardDragKey, me, { destroyable: true });
        }
    },

    onCardDragKey: function (e) {
        var me = this,
            source = me.kbDrag && me.kbDrag.source;

        if (e.getKey() !== e.ESC || !source) {
            return;
        }

        e.stopEvent();
        me.setKanbanStatus(me.cancelledText);

        // There is no public way to cancel a drag: handleDragCancel is what the framework itself
        // calls when a drag is cancelled. It fires `dragcancel`, which ends our drag state.
        if (source.dragging && source.handleDragCancel) {
            source.handleDragCancel(e);
        }
        else {
            me.endCardDrag();
        }
    },

    /**
     * Gets the title of the card that is dragged (for the proxy).
     * @return {String}
     * @protected
     */
    getDraggedTitle: function () {
        return this.kbDrag ? this.kbDrag.title : '';
    },

    /**
     * Tells whether a card may be dragged now.
     * @param {Ext.event.Event} e The event that starts the drag.
     * @return {Boolean}
     * @protected
     */
    canStartCardDrag: function (e) {
        return this.getAllowDrag() && !Ext.fly(e.target).findParent('.nc-kb-menu', 6);
    },

    /**
     * Where a card dropped at a height would go in a column.
     * @param {NC.kanban.Column} column
     * @param {Number} y Page height of the pointer.
     * @return {Object} `{ index, nodes }`: the place among the other cards, and their elements.
     * @protected
     */
    getDropState: function (column, y) {
        var me = this,
            drag = me.kbDrag,
            nodes = Ext.Array.filter(column.getCardNodes(), function (node) {
                return !drag || Ext.fly(node).getAttribute('data-id') !== drag.id;
            });

        return {
            nodes: nodes,
            index: NC.kanban.BoardUtil.getDropIndex(Ext.Array.map(nodes, function (node) {
                var el = Ext.fly(node);

                return { top: el.getY(), height: el.getHeight() };
            }), y)
        };
    },

    onCardDragMove: function (column, info) {
        var me = this,
            drag = me.kbDrag,
            state, same, count, ok;

        if (!drag) {
            return;
        }

        state = me.getDropState(column, info.cursor.current.y);
        same = drag.record.get(me.getStatusField()) === column.getValue();
        count = state.nodes.length;
        ok = NC.kanban.BoardUtil.canEnter(count, column.getWipLimit(), me.getEnforceWipLimit(), same);

        column.showDropMarker(state, ok);
    },

    onCardDragLeave: function (column) {
        column.clearDropMarker();
    },

    onCardDrop: function (column, info) {
        var me = this,
            drag = me.kbDrag,
            state;

        column.clearDropMarker();

        if (drag) {
            state = me.getDropState(column, info.cursor.current.y);
            me.moveCard(drag.record, column.getValue(), state.index);
        }
    },

    endCardDrag: function () {
        Ext.destroy(this.kbEscListener);
        this.kbEscListener = null;
        this.kbDrag = null;

        Ext.Array.each(this.getKanbanColumns(), function (column) {
            column.clearDropMarker();
        });
    },

    // ---------------------------------------------------------------------------------------
    // The message

    /**
     * Shows a message under the columns (it is also read by screen readers).
     * @param {String} text
     * @protected
     */
    setKanbanStatus: function (text) {
        var el = this.getKanbanStatusEl();

        if (el) {
            el.setHtml(Ext.String.htmlEncode(text || ''));
        }
    },

    /**
     * Gets the element of the message. Implemented by the toolkit class.
     * @return {Ext.dom.Element}
     * @method
     * @protected
     */
    getKanbanStatusEl: Ext.emptyFn,

    destroyKanban: function () {
        var me = this;

        Ext.undefer(me.kbFocusTimer);
        Ext.destroy(me.kbMenu, me.kbEscListener);
        me.kbMenu = me.kbEscListener = me.kbColumns = me.kbDrag = null;
    }
});
