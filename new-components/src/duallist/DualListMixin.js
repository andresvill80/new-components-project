/**
 * Shared behavior of {@link NC.duallist.DualList} for both toolkits: the configs, the value (the
 * `valueField` of each selected record, in the order of the selected list), the markup of the two
 * lists and the buttons, the selection and the keyboard, the search, and the drag and drop. It is
 * a mixin because the field extends each toolkit's own field class (`Ext.form.field.Base` in
 * Classic, `Ext.field.Field` in Modern).
 *
 * Both toolkits draw the same markup, from `Ext.XTemplate`s:
 *
 *     .nc-dl-body
 *       .nc-dl-pane-available / .nc-dl-pane-selected
 *         .nc-dl-title (+ .nc-dl-count)
 *         input.nc-dl-search                 only with `searchable`
 *         ul.nc-dl-list [data-list]          li.nc-dl-item [data-key]
 *       .nc-dl-buttons                       button.nc-dl-btn [data-action]
 *     .nc-dl-status                          a message (the limit was reached)
 *
 * The toolkit class must:
 *
 * - call {@link #initDual} once the element that receives the markup exists,
 *   {@link #destroyDual} from `doDestroy` and {@link #releaseDualStore} after its `callParent()`;
 * - implement {@link #getDualRoot}, {@link #isDualDisabled}, {@link #isDualReadOnly} and
 *   {@link #getDualFieldLabel}, and call {@link #syncDualNames} when the label changes;
 * - keep the value in `dualValue` through {@link #applyDualValue}, and call
 *   {@link #refreshDualState} when the field is disabled, enabled or made read only.
 *
 * The lists show the records of the store: the left one the records that are not selected, in the
 * order of the store, the right one the selected values, in selection order. The store is never
 * changed.
 */
Ext.define('NC.duallist.DualListMixin', {
    mixinId: 'duallist',

    requires: [
        'NC.duallist.SelectionManager',
        'Ext.String',
        'Ext.XTemplate',
        'Ext.data.StoreManager',
        'Ext.drag.Source',
        'Ext.drag.Target',
        'Ext.drag.proxy.Placeholder'
    ],

    /**
     * @event beforeselectionchange
     * Fires before records are added to the selection or taken out of it, by the buttons, the
     * keyboard or a drop. Return `false` to cancel. Moving items inside the selected list does not
     * fire it. With `maxSelections`, `toAdd` only has the records that fit.
     * @param {NC.duallist.DualList} field This field.
     * @param {Ext.data.Model[]} toAdd The records that are added.
     * @param {Ext.data.Model[]} toRemove The records that are removed.
     */

    /**
     * @property {Object} buttonsText
     * Labels (and tooltips) of the buttons. Override for other languages.
     */
    buttonsText: {
        addAll: 'Add all',
        add: 'Add selected',
        remove: 'Remove selected',
        removeAll: 'Remove all',
        top: 'Move to top',
        up: 'Move up',
        down: 'Move down',
        bottom: 'Move to bottom'
    },

    /**
     * @property {String} searchText
     * Placeholder of the search boxes.
     */
    searchText: 'Search...',

    /**
     * @property {String} searchLabel
     * Accessible label of a search box: `{0}` is the title of its list.
     */
    searchLabel: 'Search {0}',

    /**
     * @property {Object} emptyTexts
     * What a list shows when it has no items: `available`, `selected`, and `noMatch` for a search
     * with no results.
     */
    emptyTexts: {
        available: 'No items',
        selected: 'Nothing selected',
        noMatch: 'No matches'
    },

    /**
     * @property {String} maxPartialText
     * Message when only some of the items fit in `maxSelections`: `{0}` is how many were added and
     * `{1}` the maximum.
     */
    maxPartialText: 'Only {0} could be added: the maximum is {1}',

    /**
     * @property {String} maxFullText
     * Message when nothing could be added because `maxSelections` was reached: `{0}` is the
     * maximum.
     */
    maxFullText: 'The maximum of {0} was reached',

    /**
     * @property {String} missingText
     * Tooltip of a selected value that has no record in the store.
     */
    missingText: 'Not in the list',

    /**
     * @property {String} lockedText
     * Message when some items were not removed because they are in `lockedValues`.
     */
    lockedText: 'Locked items stay selected',

    /**
     * @property {String} lockedTitle
     * Tooltip of a locked item.
     */
    lockedTitle: 'Locked: it cannot be removed',

    /**
     * @property {String} lockedLabel
     * Text added to a locked item for screen readers.
     */
    lockedLabel: 'locked',

    /**
     * @property {String} blankText
     * Error of a required field with nothing selected (`allowBlank: false` in Classic, `required`
     * in Modern).
     */
    blankText: 'Select at least one item',

    /**
     * @property {Object} announceTexts
     * What screen readers hear after a move (a hidden live region): `added` (`{0}` the item or
     * `{1}` the title of the selected list), `removed` (`{0}` the item, `{1}` the title of the
     * available list) and `moved` (`{0}` the item, `{1}` its position, `{2}` how many are selected).
     */
    announceTexts: {
        added: '{0} added to {1}',
        removed: '{0} removed from {1}',
        moved: '{0}, position {1} of {2}'
    },

    /**
     * @property {String} itemsText
     * How several items are named in an announcement: `{0}` is how many.
     */
    itemsText: '{0} items',

    /**
     * @property {String} listLabel
     * Accessible name of a list when the field has a label: `{0}` is the label and `{1}` the title
     * of the list.
     */
    listLabel: '{0}: {1}',

    /**
     * @property {String} maxExceededText
     * Message when the value has more items than `maxSelections`: `{0}` is how many are selected
     * and `{1}` the maximum.
     */
    maxExceededText: '{0} selected: over the maximum of {1}',

    /**
     * @property {String} loadingText
     * What the lists say while the store is loading.
     */
    loadingText: 'Loading...',

    config: {
        /**
         * @cfg {Ext.data.Store} store
         * The store with all the options (or the configuration of one, or its `storeId`).
         */
        store: null,

        /**
         * @cfg {String} displayField
         * The field of the record with the text of an item.
         */
        displayField: 'text',

        /**
         * @cfg {String} valueField
         * The field of the record that is the value of the item.
         */
        valueField: 'id',

        /**
         * @cfg {String} availableTitle
         * Title of the list of the items that are not selected.
         */
        availableTitle: 'Available',

        /**
         * @cfg {String} selectedTitle
         * Title of the list of the selected items.
         */
        selectedTitle: 'Selected',

        /**
         * @cfg {Boolean} searchable
         * `true` to show a search box over each list: it filters the list, and "Add all" and
         * "Remove all" then only move the items that match.
         */
        searchable: false,

        /**
         * @cfg {Boolean} allowReorder
         * `true` to let the user change the order of the selected items (buttons, Ctrl+Up and
         * Ctrl+Down, and dragging). The reorder buttons are disabled while the selected list is
         * filtered.
         */
        allowReorder: false,

        /**
         * @cfg {Boolean} allowDragDrop
         * `true` to let the user drag items from a list to the other, and to a position of the
         * selected list.
         */
        allowDragDrop: false,

        /**
         * @cfg {Number} maxSelections
         * The most items that can be selected; `null` for no limit.
         */
        maxSelections: null,

        /**
         * @cfg {String[]} buttons
         * The buttons to show, in order: `'addAll'`, `'add'`, `'remove'`, `'removeAll'`, `'top'`,
         * `'up'`, `'down'` and `'bottom'`. The default is the first four, and the last four
         * with `allowReorder`. The reorder buttons are only shown with `allowReorder`.
         */
        buttons: null,

        /**
         * @cfg {Object[]} lockedValues
         * Values that cannot be removed from the selection by the user: their item shows a
         * padlock, and the buttons, the keyboard and a drop leave them in the selected list. They
         * can still be moved inside it, and `setValue` can remove them.
         */
        lockedValues: null,

        /**
         * @cfg {Number} listHeight
         * Height of each list, in pixels.
         */
        listHeight: 240,

        /**
         * @cfg {String} accessibleLabel
         * Name of the field for screen readers, used to name the two lists ("Permissions:
         * Available"). Without it the label of the field (`fieldLabel` in Classic, `label` in
         * Modern) is used, and without that the lists are only named by their titles.
         */
        accessibleLabel: null
    },

    applyLockedValues: function (values) {
        return values ? NC.duallist.SelectionManager.normalize(values) : null;
    },

    updateLockedValues: function () {
        this.invalidateDualItems();
        this.refreshDualLists();
    },

    updateAccessibleLabel: function () {
        this.syncDualNames();
    },

    applyStore: function (store) {
        var found = store ? Ext.data.StoreManager.lookup(store) : null;

        // A store made from a configuration belongs to the field; one that was passed in (or found
        // by its `storeId`) belongs to whoever made it. Taken over by updateStore.
        this.newOwnedDualStore = found && !store.isStore && !Ext.isString(store) ? found : null;

        return found;
    },

    applyMaxSelections: function (max) {
        return Ext.isNumeric(max) && +max > 0 ? Math.floor(+max) : null;
    },

    applyButtons: function (buttons) {
        return buttons ? Ext.Array.from(buttons) : null;
    },

    applyListHeight: function (height) {
        return Ext.isNumeric(height) ? Math.max(80, Math.floor(+height)) : 240;
    },

    updateStore: function (store, oldStore) {
        var me = this,
            owned = me.ownedDualStore;

        Ext.destroy(me.dualStoreListeners);
        me.dualStoreListeners = null;

        me.ownedDualStore = me.newOwnedDualStore;
        me.newOwnedDualStore = null;

        // The store that the field made and now replaces goes away with its listeners.
        if (oldStore && oldStore === owned && !oldStore.destroyed) {
            oldStore.destroy();
        }

        if (store) {
            me.dualStoreListeners = store.on({
                datachanged: 'onDualStoreChange',
                update: 'onDualStoreChange',
                refresh: 'onDualStoreChange',
                beforeload: 'onDualStoreChange',
                load: 'onDualStoreChange',
                scope: me,
                destroyable: true
            });
        }

        me.invalidateDualItems();
        me.refreshDualLists();
    },

    updateDisplayField: function () {
        this.invalidateDualItems();
        this.refreshDualLists();
    },

    updateValueField: function () {
        this.invalidateDualItems();
        this.refreshDualLists();
    },

    updateMaxSelections: function () {
        this.refreshDualLists();
    },

    updateAvailableTitle: function () {
        this.refreshDualFrame();
    },

    updateSelectedTitle: function () {
        this.refreshDualFrame();
    },

    updateSearchable: function () {
        this.refreshDualFrame();
    },

    updateAllowReorder: function () {
        this.refreshDualFrame();
    },

    updateAllowDragDrop: function () {
        this.refreshDualFrame();
    },

    updateButtons: function () {
        this.refreshDualFrame();
    },

    updateListHeight: function () {
        this.refreshDualFrame();
    },

    /**
     * Gets the records of the selected values that are in the store, in the order of the value.
     * @return {Ext.data.Model[]}
     */
    getSelectedRecords: function () {
        var me = this,
            records = [];

        Ext.Array.each(me.getDualValue(), function (value) {
            var record = me.getDualRecord(value);

            if (record) {
                records.push(record);
            }
        });

        return records;
    },

    /**
     * Gets the value: an array of the values of the selected items, in the order of the list.
     * @return {Object[]}
     * @protected
     */
    getDualValue: function () {
        return this.dualValue || [];
    },

    /**
     * Takes a value: it is made an array without duplicates and the lists are drawn again.
     * Call from `setValue`.
     * @param {Object/Object[]} value
     * @return {Object[]} The normalized value.
     * @protected
     */
    applyDualValue: function (value) {
        var me = this;

        me.dualValue = NC.duallist.SelectionManager.normalize(value);
        me.invalidateDualItems();
        me.refreshDualLists();

        return me.dualValue;
    },

    /**
     * Forgets the items worked out for the lists: call when the value, the store, the fields or the
     * locked values change. The lists keep them between draws, so a click does not go through the
     * whole store again.
     * @protected
     */
    invalidateDualItems: function () {
        this.dualItemCache = {};
        this.dualRecordMapCache = null;
    },

    /**
     * Gets the markup of both lists and the buttons: the frame. It is drawn again only when the
     * configs that change it do; the lists are drawn again whenever the value or the store do.
     * @protected
     */
    refreshDualFrame: function () {
        var me = this,
            root, names;

        if (!me.dualReady || me.isDestroying || me.destroying || me.destroyed) {
            return;
        }

        root = me.getDualRoot();
        names = me.getButtonNames();

        me.destroyDualDrag();
        me.dualHtml = {};

        root.setHtml(me.getDualFrameTpl().apply({
            id: me.getId(),
            searchable: me.getSearchable(),
            height: me.getListHeight(),
            searchPlaceholder: me.searchText,
            lists: Ext.Array.map(['available', 'selected'], function (which) {
                var title = which === 'available' ? me.getAvailableTitle() : me.getSelectedTitle();

                return {
                    which: which,
                    title: title,
                    term: me.dualTerms[which],
                    searchLabel: Ext.String.format(me.searchLabel, title)
                };
            }),
            buttons: Ext.Array.map(names, function (name) {
                var order = name === 'top' || name === 'up' || name === 'down' || name === 'bottom';

                return {
                    action: name,
                    text: me.buttonsText[name],
                    glyph: me.dualGlyphs[name],
                    group: order ? ' nc-dl-btn-order' : ' nc-dl-btn-move'
                };
            })
        }));

        me.dualLiveText = '';
        me.dualOverShown = false;
        me.initDualDrag();
        me.syncDualNames();
        me.refreshDualLists();
        me.refreshDualState();
    },

    /**
     * Gives the lists (and the root, a group) their accessible names. Without a label the lists are
     * named by their titles only.
     * @protected
     */
    syncDualNames: function () {
        var me = this,
            root, name;

        if (!me.dualReady || !me.dualFrameDone || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        root = me.getDualRoot();
        name = me.getDualName();

        root.set({ role: 'group', 'aria-label': name || undefined });

        Ext.Array.each(['available', 'selected'], function (which) {
            var list = me.getDualList(which),
                title = which === 'available' ? me.getAvailableTitle() : me.getSelectedTitle();

            if (!list) {
                return;
            }

            // `undefined` removes an attribute.
            list.set(name
                ? { 'aria-label': Ext.String.format(me.listLabel, name, title), 'aria-labelledby': undefined }
                : { 'aria-label': undefined, 'aria-labelledby': me.getId() + '-title-' + which });
        });
    },

    /**
     * Gets the name of the field for screen readers: `accessibleLabel`, or the label of the field.
     * @return {String}
     * @protected
     */
    getDualName: function () {
        var me = this;

        return me.getAccessibleLabel() || Ext.String.trim(Ext.valueFrom(me.getDualFieldLabel(), '')) ||
            '';
    },

    /**
     * Draws the two lists, their counts and the buttons.
     * @protected
     */
    refreshDualLists: function () {
        var me = this;

        if (!me.dualReady || !me.dualFrameDone || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        Ext.Array.each(['available', 'selected'], function (which) {
            me.drawDualList(which);
        });

        me.refreshDualButtons();
        me.syncDualOverLimit();
    },

    /**
     * Tells the user when the value has more items than `maxSelections` (for example `setValue`
     * with a long array, or a lower limit): the field does not drop them, but it says so under the
     * lists. A message of an action (a limit reached) is left alone.
     * @private
     */
    syncDualOverLimit: function () {
        var me = this,
            max = me.getMaxSelections(),
            count = me.getDualValue().length;

        if (max && count > max) {
            me.setDualStatus(Ext.String.format(me.maxExceededText, count, max));
            me.dualOverShown = true;
        }
        else if (me.dualOverShown) {
            me.dualOverShown = false;
            me.setDualStatus('');
        }
    },

    /**
     * Brings the disabled state of the buttons, the search boxes and the drag and drop up to
     * date. Call when the field is disabled, enabled or made read only.
     * @protected
     */
    refreshDualState: function () {
        var me = this,
            root, editable;

        if (!me.dualReady || !me.dualFrameDone || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        root = me.getDualRoot();
        editable = me.isDualEditable();

        root[editable ? 'removeCls' : 'addCls']('nc-dl-locked');
        // A disabled field looks disabled; a read only one only cannot be changed.
        root[me.isDualDisabled() ? 'addCls' : 'removeCls']('nc-dl-disabled');
        root.set({ 'aria-disabled': me.isDualDisabled() ? 'true' : undefined });

        Ext.Array.each(root.query('.nc-dl-search'), function (input) {
            Ext.fly(input).set({ disabled: me.isDualDisabled() ? 'disabled' : undefined });
        });

        // A disabled field has no items in the Tab order (the markup says so), and one that is
        // enabled again gets its item back.
        me.refreshDualLists();
    },

    /**
     * Listens to the events of the field. Call once the element that receives the markup exists.
     * @protected
     */
    initDual: function () {
        var me = this,
            root = me.getDualRoot();

        me.dualReady = true;
        me.dualSel = { available: [], selected: [] };
        me.dualAnchor = {};
        me.dualFocus = {};
        me.dualTerms = { available: '', selected: '' };
        me.dualTimers = {};
        me.dualHtml = {};
        me.invalidateDualItems();

        me.mon(root, {
            click: 'onDualClick',
            dblclick: 'onDualDblClick',
            input: 'onDualInput',
            keydown: 'onDualKeyDown',
            delegate: '.nc-dl-item, .nc-dl-btn, .nc-dl-search',
            scope: me
        });

        me.refreshDualFrame();
    },

    /**
     * Releases the timers, the drag and drop and the store listeners. Call from `doDestroy`.
     * @protected
     */
    destroyDual: function () {
        var me = this;

        me.dualReady = false;

        Ext.Object.each(me.dualTimers || {}, function (which, timer) {
            Ext.undefer(timer);
        });
        Ext.undefer(me.dualRefreshTimer);
        me.dualRefreshTimer = null;
        me.stopDualScroll();

        me.destroyDualDrag();

        Ext.destroy(me.dualStoreListeners);
        me.dualStoreListeners = null;
    },

    /**
     * Destroys the store that the field made from a configuration. Call from `doDestroy`, after
     * `callParent()`: nothing draws from the store any more.
     * @protected
     */
    releaseDualStore: function () {
        var me = this;

        if (me.ownedDualStore && !me.ownedDualStore.destroyed) {
            me.ownedDualStore.destroy();
        }

        me.ownedDualStore = null;
    },

    onDualStoreChange: function () {
        var me = this;

        // What was worked out from the store is out of date now.
        me.invalidateDualItems();

        // A store fires several events for one change; the lists are drawn once.
        if (!me.dualRefreshTimer) {
            me.dualRefreshTimer = Ext.defer(function () {
                me.dualRefreshTimer = null;
                me.refreshDualLists();
            }, 10);
        }
    },

    /**
     * Gets the names of the buttons to show.
     * @return {String[]}
     * @protected
     */
    getButtonNames: function () {
        var me = this,
            reorder = me.getAllowReorder(),
            names = me.getButtons() || (reorder
                ? ['addAll', 'add', 'remove', 'removeAll', 'top', 'up', 'down', 'bottom']
                : ['addAll', 'add', 'remove', 'removeAll']);

        return Ext.Array.filter(names, function (name) {
            return !!me.buttonsText[name] &&
                (reorder || (name !== 'top' && name !== 'up' && name !== 'down' && name !== 'bottom'));
        });
    },

    /**
     * Tells whether the user can change the selection.
     * @return {Boolean}
     * @protected
     */
    isDualEditable: function () {
        return !this.isDualDisabled() && !this.isDualReadOnly();
    },

    onDualClick: function (e, target) {
        var me = this,
            el = Ext.fly(target),
            key;

        // A disabled field does nothing, not even select.
        if (me.isDualDisabled()) {
            return;
        }

        if (el.hasCls('nc-dl-btn')) {
            // A button that is off keeps the focus (it is `aria-disabled`, not `disabled`), so it
            // must ignore the click itself.
            if (me.isDualEditable() && el.getAttribute('aria-disabled') !== 'true') {
                me.runDualAction(el.getAttribute('data-action'));
            }
        }
        else if (el.hasCls('nc-dl-item')) {
            // The key is read first: `Ext.fly` shares one object, and getDualListOf uses it too.
            key = el.getAttribute('data-key');
            me.selectDualItem(me.getDualListOf(target), key, e);
        }
    },

    // Double-click moves the item (or the selection that has it) to the other list.
    onDualDblClick: function (e, target) {
        var me = this,
            el = Ext.fly(target),
            key;

        if (el.hasCls('nc-dl-item') && me.isDualEditable()) {
            key = el.getAttribute('data-key');
            me.moveDualFocused(me.getDualListOf(target), key);
        }
    },

    /**
     * Gets the text of the item of a value, for the announcements.
     * @private
     */
    getDualTextOf: function (value) {
        var record = this.getDualRecord(value);

        return record ? String(Ext.valueFrom(record.get(this.getDisplayField()), '')) : String(value);
    },

    /**
     * Tells screen readers what a move did, through the hidden live region.
     * @param {String} kind `'added'`, `'removed'` or `'moved'`.
     * @param {Object[]} values The values that moved.
     * @private
     */
    announceDual: function (kind, values) {
        var me = this,
            texts = me.announceTexts,
            what, text, position;

        if (!values.length) {
            return;
        }

        what = values.length === 1 ? me.getDualTextOf(values[0])
            : Ext.String.format(me.itemsText, values.length);

        if (kind === 'moved') {
            position = NC.duallist.SelectionManager.indexOf(me.getDualValue(), values[0]) + 1;
            text = Ext.String.format(texts.moved, what, position, me.getDualValue().length);
        }
        else {
            text = Ext.String.format(texts[kind], what,
                kind === 'added' ? me.getSelectedTitle() : me.getAvailableTitle());
        }

        me.setDualLive(text);
    },

    /**
     * Puts a text in the live region. The same text twice in a row still gets read: it is made
     * different by a trailing space.
     * @param {String} text
     * @private
     */
    setDualLive: function (text) {
        var me = this,
            live = me.getDualRoot().down('.nc-dl-live');

        if (live) {
            if (text && text === me.dualLiveText) {
                text += ' ';
            }

            me.dualLiveText = text;
            live.setHtml(Ext.String.htmlEncode(text));
        }
    },

    onDualInput: function (e, target) {
        var me = this,
            el = Ext.fly(target),
            which = el.getAttribute('data-list');

        if (!el.hasCls('nc-dl-search')) {
            return;
        }

        me.dualTerms[which] = el.getValue();

        // The list is filtered when the user pauses.
        Ext.undefer(me.dualTimers[which]);
        me.dualTimers[which] = Ext.defer(function () {
            me.dualTimers[which] = null;
            me.drawDualList(which);
            me.refreshDualButtons();
        }, 250);
    },

    // Arrows move the focus, Space selects, Enter moves, Delete removes, Ctrl+A selects all and
    // Ctrl+Up / Ctrl+Down reorder.
    onDualKeyDown: function (e, target) {
        var me = this,
            el = Ext.fly(target),
            key = e.getKey(),
            which, items, index, keyName, shift;

        if (el.hasCls('nc-dl-search')) {
            if (key === e.ESC && el.getValue()) {
                el.dom.value = '';   // native: Ext JS has no setter for the value of an input element
                me.dualTerms[el.getAttribute('data-list')] = '';
                me.drawDualList(el.getAttribute('data-list'));
                me.refreshDualButtons();
                e.stopEvent();
            }

            return;
        }

        if (!el.hasCls('nc-dl-item') || me.isDualDisabled()) {
            return;
        }

        // The key first: `Ext.fly` shares one object, and getDualListOf uses it too.
        keyName = el.getAttribute('data-key');
        which = me.getDualListOf(target);
        items = me.getDualItems(which).visible;
        index = me.indexOfDualKey(items, keyName);
        shift = e.shiftKey;

        if (key === e.DOWN || key === e.UP) {
            if (e.ctrlKey && which === 'selected' && me.getAllowReorder() && me.isDualEditable()) {
                me.reorderDual(key === e.UP ? 'up' : 'down', [keyName]);
            }
            else {
                me.moveDualFocus(which, items, key === e.DOWN ? index + 1 : index - 1, shift);
            }
        }
        else if (key === e.HOME || key === e.END) {
            me.moveDualFocus(which, items, key === e.HOME ? 0 : items.length - 1, shift);
        }
        else if (key === e.SPACE) {
            me.selectDualItem(which, keyName, { ctrlKey: true });
        }
        else if (key === e.ENTER) {
            if (me.isDualEditable()) {
                me.moveDualFocused(which, keyName);
            }
        }
        else if (key === e.DELETE && which === 'selected') {
            if (me.isDualEditable()) {
                me.moveDualFocused(which, keyName);
            }
        }
        else if ((key === e.A || key === 65) && (e.ctrlKey || e.metaKey)) {
            me.dualSel[which] = Ext.Array.pluck(items, 'key');
            me.syncDualSelection(which);
            me.refreshDualButtons();
        }
        else {
            return;
        }

        e.stopEvent();
    },

    /**
     * Gets the list (`'available'` or `'selected'`) an element is in.
     * @param {HTMLElement} el
     * @return {String}
     * @private
     */
    getDualListOf: function (el) {
        return Ext.fly(Ext.fly(el).findParent('.nc-dl-list', 6)).getAttribute('data-list');
    },

    /**
     * Gets the element of a list.
     * @param {String} which
     * @return {Ext.dom.Element}
     * @private
     */
    getDualList: function (which) {
        return this.getDualRoot().down('.nc-dl-list[data-list="' + which + '"]');
    },

    /**
     * Selects the items of a list as the user clicks: one, with Ctrl or Cmd to toggle, with
     * Shift for a range.
     * @param {String} which
     * @param {String} key The key (the value as text) of the item.
     * @param {Object} e An event, or anything with `ctrlKey`, `metaKey` and `shiftKey`.
     * @private
     */
    selectDualItem: function (which, key, e) {
        var me = this,
            items = me.getDualItems(which).visible,
            keys = Ext.Array.pluck(items, 'key'),
            selected = me.dualSel[which],
            anchor = me.dualAnchor[which],
            from, to;

        if (e.shiftKey && anchor !== undefined && Ext.Array.contains(keys, anchor)) {
            from = Math.min(Ext.Array.indexOf(keys, anchor), Ext.Array.indexOf(keys, key));
            to = Math.max(Ext.Array.indexOf(keys, anchor), Ext.Array.indexOf(keys, key));
            selected = keys.slice(from, to + 1);
        }
        else if (e.ctrlKey || e.metaKey) {
            selected = Ext.Array.contains(selected, key)
                ? Ext.Array.remove(selected.slice(), key)
                : selected.concat([key]);
            me.dualAnchor[which] = key;
        }
        else {
            selected = [key];
            me.dualAnchor[which] = key;
        }

        me.dualSel[which] = selected;
        me.dualFocus[which] = key;
        me.syncDualSelection(which);
        me.refreshDualButtons();
    },

    /**
     * Moves the focus to another item, and with Shift extends the selection to it.
     * @private
     */
    moveDualFocus: function (which, items, index, extend) {
        var me = this,
            item = items[Math.max(0, Math.min(items.length - 1, index))];

        if (!item) {
            return;
        }

        if (extend) {
            me.selectDualItem(which, item.key, { shiftKey: true });
        }

        me.dualFocus[which] = item.key;
        me.focusDualItem(which, item.key);
    },

    /**
     * Focuses an item (and makes it the one in the Tab order).
     * @param {String} which
     * @param {String} key
     * @private
     */
    focusDualItem: function (which, key) {
        var me = this,
            list = me.getDualList(which),
            found = null;

        Ext.Array.each(list.query('.nc-dl-item'), function (node) {
            // `Ext.fly` hands out one shared object: only the DOM node can be kept for later.
            var el = Ext.fly(node),
                isIt = el.getAttribute('data-key') === key;

            el.set({ tabindex: isIt ? '0' : '-1' });

            if (isIt) {
                found = node;
            }
        });

        if (found) {
            Ext.fly(found).focus();
        }
    },

    /**
     * Brings the selected state of the items of a list (classes and `aria-selected`) up to date
     * without drawing it again.
     * @param {String} which
     * @private
     */
    syncDualSelection: function (which) {
        var me = this,
            selected = NC.duallist.SelectionManager.toMap(me.dualSel[which]);

        Ext.Array.each(me.getDualList(which).query('.nc-dl-item'), function (node) {
            var el = Ext.fly(node),
                on = NC.duallist.SelectionManager.has(selected, el.getAttribute('data-key'));

            el.toggleCls('nc-dl-selected', on);
            el.set({ 'aria-selected': on ? 'true' : 'false' });
        });
    },

    /**
     * Moves the focused item of a list to the other list: the selection if the item is part of
     * it, otherwise only the item.
     * @param {String} which
     * @param {String} key
     * @private
     */
    moveDualFocused: function (which, key) {
        var me = this,
            items = me.getDualItems(which).visible,
            keys = Ext.Array.contains(me.dualSel[which], key) ? me.dualSel[which] : [key],
            index = me.indexOfDualKey(items, key);

        if (me.runDualMove(which, keys)) {
            // The focus stays in the list, on the item that took the place of the one that moved.
            me.focusDualAt(which, index);
        }
    },

    focusDualAt: function (which, index) {
        var me = this,
            items = me.getDualItems(which).visible,
            item = items[Math.min(index, items.length - 1)];

        if (item) {
            me.dualFocus[which] = item.key;
            me.focusDualItem(which, item.key);
        }
        else {
            me.getDualList(which).focus();
        }
    },

    /**
     * Runs a button.
     * @param {String} action
     * @private
     */
    runDualAction: function (action) {
        var me = this,
            avail = me.getDualItems('available').visible,
            chosen = me.getDualItems('selected').visible;

        if (action === 'addAll') {
            me.runDualMove('available', Ext.Array.pluck(avail, 'key'));
        }
        else if (action === 'add') {
            me.runDualMove('available', me.dualSel.available);
        }
        else if (action === 'remove') {
            me.runDualMove('selected', me.dualSel.selected);
        }
        else if (action === 'removeAll') {
            me.runDualMove('selected', Ext.Array.pluck(chosen, 'key'));
        }
        else {
            me.reorderDual(action, me.dualSel.selected);
        }
    },

    /**
     * Moves items from a list to the other one.
     * @param {String} from `'available'` (they are added) or `'selected'` (they are removed).
     * @param {String[]} keys The keys of the items.
     * @return {Boolean} `true` if the selection changed.
     * @private
     */
    runDualMove: function (from, keys) {
        var me = this,
            values = me.getDualValuesOf(from, keys);

        if (!values.length) {
            return false;
        }

        return from === 'available' ? me.addDualValues(values) : me.removeDualValues(values);
    },

    /**
     * Adds values to the selection, at the end or at a position.
     * @param {Object[]} values
     * @param {Number} [index] A position of the selected list (before the values are added).
     * @return {Boolean} `true` if the selection changed.
     * @private
     */
    addDualValues: function (values, index) {
        var me = this,
            sm = NC.duallist.SelectionManager,
            max = me.getMaxSelections(),
            result = sm.add(me.getDualValue(), values, max),
            value = result.selected,
            changed = false;

        if (result.added.length) {
            if (Ext.isNumber(index)) {
                value = sm.moveTo(value, result.added, index);
            }

            changed = me.requestDualChange(value, result.added, []);
        }

        if (result.rejected) {
            me.setDualStatus(result.added.length
                ? Ext.String.format(me.maxPartialText, result.added.length, max)
                : Ext.String.format(me.maxFullText, max));
        }
        else if (changed) {
            me.setDualStatus('');
        }

        return changed;
    },

    /**
     * Takes values out of the selection.
     * @param {Object[]} values
     * @return {Boolean} `true` if the selection changed.
     * @private
     */
    removeDualValues: function (values) {
        var me = this,
            sm = NC.duallist.SelectionManager,
            locked = me.getLockedValues() || [],
            removable = Ext.Array.filter(values, function (value) {
                return !sm.contains(locked, value);
            }),
            result = sm.remove(me.getDualValue(), removable),
            changed = result.removed.length > 0 &&
                me.requestDualChange(result.selected, [], result.removed);

        // Locked items stay: the user is told.
        if (removable.length < values.length) {
            me.setDualStatus(me.lockedText);
        }
        else if (changed) {
            me.setDualStatus('');
        }

        return changed;
    },

    /**
     * Moves values within the selection (buttons, Ctrl+Up and Ctrl+Down).
     * @param {String} action `'top'`, `'up'`, `'down'` or `'bottom'`.
     * @param {String[]} keys The keys of the items to move.
     * @private
     */
    reorderDual: function (action, keys) {
        var me = this,
            values = me.getDualValuesOf('selected', keys);

        // Not while the list is filtered: its order is not the order of the selection.
        if (!values.length || me.isDualFiltered('selected') || !me.isDualEditable()) {
            return;
        }

        me.setValue(NC.duallist.SelectionManager.reorder(me.getDualValue(), values, action));
        me.focusDualItem('selected', keys[0]);
        me.announceDual('moved', values);
    },

    /**
     * Asks for permission (`beforeselectionchange`) and sets the new value.
     * @param {Object[]} value The new value.
     * @param {Object[]} added The values that are added.
     * @param {Object[]} removed The values that are removed.
     * @return {Boolean} `false` if a listener cancelled it.
     * @private
     */
    requestDualChange: function (value, added, removed) {
        var me = this,
            toRecords = function (values) {
                return Ext.Array.clean(Ext.Array.map(values, function (item) {
                    return me.getDualRecord(item);
                }));
            };

        if (me.fireEvent('beforeselectionchange', me, toRecords(added), toRecords(removed)) === false) {
            return false;
        }

        me.setValue(value);
        me.announceDual(added.length ? 'added' : 'removed', added.length ? added : removed);

        return true;
    },

    /**
     * Gets the values of the items of a list from their keys.
     * @private
     */
    getDualValuesOf: function (which, keys) {
        var byKey = this.getDualItems(which).byKey;

        return Ext.Array.clean(Ext.Array.map(keys, function (key) {
            var item = byKey['$' + key];

            return item ? item.value : null;
        }));
    },

    indexOfDualKey: function (items, key) {
        return Ext.Array.indexOf(Ext.Array.pluck(items, 'key'), key);
    },

    isDualFiltered: function (which) {
        return !!Ext.String.trim(this.dualTerms[which] || '');
    },

    /**
     * Shows a message under the lists (empty to remove it).
     * @param {String} text
     * @private
     */
    setDualStatus: function (text) {
        var status = this.getDualRoot().down('.nc-dl-status');

        if (status) {
            status.setHtml(Ext.String.htmlEncode(text));
        }
    },

    /**
     * Gets the records of the store by the value of each, as text.
     * @return {Object}
     * @private
     */
    getDualRecordMap: function () {
        var me = this,
            store = me.getStore(),
            field = me.getValueField(),
            map = me.dualRecordMapCache;

        if (!map) {
            map = {};

            if (store) {
                store.each(function (record) {
                    var key = '$' + String(record.get(field));

                    // The first record of a value wins.
                    if (!map[key]) {
                        map[key] = record;
                    }
                });
            }

            me.dualRecordMapCache = map;
        }

        return map;
    },

    /**
     * Gets the record of a value, from the map of {@link #getDualRecordMap}.
     * @private
     */
    getDualRecord: function (value) {
        return this.getDualRecordMap()['$' + String(value)];
    },

    /**
     * Tells whether the store has not given its records yet (it is loading, or about to).
     * @return {Boolean}
     * @private
     */
    isDualPending: function () {
        var store = this.getStore();

        return !!store && !!store.hasPendingLoad && store.hasPendingLoad();
    },

    /**
     * Gets the items of a list.
     * @param {String} which
     * @return {Object} `{ all, visible }`: the items, and those that match the search of the
     * list. An item is `{ key, value, text, missing }`.
     * @private
     */
    getDualItems: function (which) {
        var me = this,
            sm = NC.duallist.SelectionManager,
            cache = me.dualItemCache,
            term = Ext.String.trim(me.dualTerms[which] || ''),
            entry = cache[which],
            store, textField, valueField, selected, locked, pending, seen, all, byKey;

        if (!entry) {
            store = me.getStore();
            textField = me.getDisplayField();
            valueField = me.getValueField();
            selected = sm.toMap(me.getDualValue());
            locked = sm.toMap(me.getLockedValues());
            pending = me.isDualPending();
            seen = {};
            all = [];
            byKey = {};

            if (which === 'available') {
                if (store) {
                    store.each(function (record) {
                        var value = record.get(valueField),
                            key = String(value);

                        // A value that is selected is on the other list; a value that the store
                        // has twice is shown once (the first record wins, as for the other list).
                        if (!sm.has(selected, value) && seen['$' + key] !== true) {
                            seen['$' + key] = true;
                            all.push({
                                key: key,
                                value: value,
                                text: String(Ext.valueFrom(record.get(textField), '')),
                                missing: false
                            });
                        }
                    });
                }
            }
            else {
                Ext.Array.each(me.getDualValue(), function (value) {
                    var record = me.getDualRecord(value);

                    all.push({
                        key: String(value),
                        value: value,
                        text: record ? String(Ext.valueFrom(record.get(textField), '')) : String(value),
                        // Not "missing" while the store is still on its way.
                        missing: !record && !pending,
                        pending: !record && pending,
                        locked: sm.has(locked, value)
                    });
                });
            }

            Ext.Array.each(all, function (item) {
                item.lower = item.text.toLowerCase();
                byKey['$' + item.key] = item;
            });

            entry = cache[which] = { all: all, byKey: byKey, term: null };
        }

        // What the search shows is worked out again only when the search changes.
        if (entry.term !== term) {
            entry.term = term;
            entry.visible = term ? Ext.Array.filter(entry.all, function (item) {
                return item.lower.indexOf(term.toLowerCase()) !== -1;
            }) : entry.all;
            entry.visibleKeys = sm.toMap(Ext.Array.pluck(entry.visible, 'key'));
        }

        return entry;
    },

    /**
     * Draws a list, and its count. The markup is only replaced when it changed.
     * @param {String} which
     * @private
     */
    drawDualList: function (which) {
        var me = this,
            sm = NC.duallist.SelectionManager,
            root = me.getDualRoot(),
            list = me.getDualList(which),
            pending = me.isDualPending(),
            disabled = me.isDualDisabled(),
            items, hasFocus, focusKey, filtered, html, count, chosen, emptyText;

        if (!list) {
            return;
        }

        items = me.getDualItems(which);
        hasFocus = list.contains(Ext.Element.getActiveElement());
        focusKey = me.dualFocus[which];
        filtered = me.isDualFiltered(which);

        // The selection only has items that are still there.
        me.dualSel[which] = Ext.Array.filter(me.dualSel[which], function (key) {
            return sm.has(items.visibleKeys, key);
        });
        chosen = sm.toMap(me.dualSel[which]);

        if (!sm.has(items.visibleKeys, focusKey)) {
            focusKey = items.visible.length ? items.visible[0].key : undefined;
            me.dualFocus[which] = focusKey;
        }

        if (filtered && items.all.length) {
            emptyText = me.emptyTexts.noMatch;
        }
        else if (pending && !items.all.length) {
            emptyText = me.loadingText;
        }
        else {
            emptyText = me.emptyTexts[which];
        }

        list.set({ 'aria-busy': pending ? 'true' : undefined });

        html = me.getDualListTpl().apply({
            items: Ext.Array.map(items.visible, function (item) {
                var on = sm.has(chosen, item.key);

                return {
                    key: item.key,
                    text: item.text,
                    selected: on,
                    // A disabled field has no stop in the Tab order.
                    tab: !disabled && item.key === focusKey ? 0 : -1,
                    cls: (on ? ' nc-dl-selected' : '') +
                        (item.missing ? ' nc-dl-missing' : '') +
                        (item.pending ? ' nc-dl-pending' : '') +
                        (item.locked ? ' nc-dl-item-locked' : ''),
                    title: item.locked ? me.lockedTitle : (item.missing ? me.missingText : ''),
                    locked: !!item.locked
                };
            }),
            lockedLabel: me.lockedLabel,
            emptyText: emptyText
        });

        if (html !== me.dualHtml[which]) {
            list.setHtml(html);
            me.dualHtml[which] = html;

            if (hasFocus && !disabled) {
                if (focusKey !== undefined) {
                    me.focusDualItem(which, focusKey);
                }
                else {
                    list.focus();
                }
            }
        }

        count = root.down('.nc-dl-count[data-list="' + which + '"]');

        if (count) {
            count.setHtml(Ext.String.htmlEncode(filtered
                ? '(' + items.visible.length + ' / ' + items.all.length + ')'
                : '(' + items.all.length + ')'));
        }
    },

    /**
     * Enables or disables the buttons according to the selection of the lists.
     * @private
     */
    refreshDualButtons: function () {
        var me = this,
            editable = me.isDualEditable(),
            disabled = me.isDualDisabled(),
            availableVisible = me.getDualItems('available').visible.length,
            selectedVisible = me.getDualItems('selected').visible.length,
            availableSel = me.dualSel.available.length,
            selectedSel = me.dualSel.selected.length,
            filtered = me.isDualFiltered('selected');

        Ext.Array.each(me.getDualRoot().query('.nc-dl-btn'), function (node) {
            var el = Ext.fly(node),
                action = el.getAttribute('data-action'),
                on = editable;

            if (action === 'addAll') {
                on = on && availableVisible > 0;
            }
            else if (action === 'add') {
                on = on && availableSel > 0;
            }
            else if (action === 'remove') {
                on = on && selectedSel > 0;
            }
            else if (action === 'removeAll') {
                on = on && selectedVisible > 0;
            }
            else {
                on = on && selectedSel > 0 && !filtered;
            }

            // A button that is off but could be pressed a moment ago keeps the focus: it is only
            // `aria-disabled`. A disabled field takes the buttons out of the Tab order for good.
            el.set({
                disabled: disabled ? 'disabled' : undefined,
                'aria-disabled': on ? undefined : 'true'
            });
        });
    },

    /**
     * Makes the lists a source and a target of drags, when `allowDragDrop` is on.
     * @private
     */
    initDualDrag: function () {
        var me = this,
            group = 'nc-duallist-' + me.getId();

        me.dualSources = [];
        me.dualTargets = [];
        me.dualFrameDone = true;

        if (!me.getAllowDragDrop()) {
            return;
        }

        Ext.Array.each(['available', 'selected'], function (which) {
            var list = me.getDualList(which);

            me.dualSources.push(new Ext.drag.Source({
                element: list,
                handle: '.nc-dl-item',
                groups: group,
                activateOnLongPress: 'touch',
                activeCls: 'nc-dl-dragging',
                describe: function (info) {
                    me.describeDualDrag(which, info);
                },
                proxy: {
                    type: 'placeholder',
                    cls: 'nc-dl-proxy',
                    getElement: function () {
                        var drag = me.dualDrag;

                        return Ext.getBody().createChild({
                            cls: 'nc-dl-proxy',
                            html: Ext.String.htmlEncode(drag ? drag.text : '')
                        });
                    }
                },
                listeners: {
                    beforedragstart: function () {
                        return me.isDualEditable();
                    },
                    dragend: function () {
                        me.dualDrag = null;
                        me.stopDualScroll();
                        me.clearDualDropMarker();
                    },
                    dragcancel: function () {
                        me.dualDrag = null;
                        me.stopDualScroll();
                        me.clearDualDropMarker();
                    }
                }
            }));

            me.dualTargets.push(new Ext.drag.Target({
                element: list,
                groups: group,
                listeners: {
                    dragmove: function (target, info) {
                        me.onDualDragMove(which, info);
                    },
                    dragleave: function () {
                        me.stopDualScroll();
                        me.clearDualDropMarker();
                    },
                    drop: function (target, info) {
                        me.stopDualScroll();
                        me.onDualDrop(which, info);
                    }
                }
            }));
        });
    },

    destroyDualDrag: function () {
        var me = this;

        me.stopDualScroll();
        Ext.destroy(me.dualSources, me.dualTargets);
        me.dualSources = me.dualTargets = null;
        me.dualDrag = null;
    },

    // What is being dragged: the selection of the list if the item is in it, otherwise the item.
    describeDualDrag: function (which, info) {
        var me = this,
            item = Ext.fly(info.eventTarget).findParent('.nc-dl-item', 6),
            key = item ? Ext.fly(item).getAttribute('data-key') : null,
            all, keys;

        if (key === null) {
            return;
        }

        if (!Ext.Array.contains(me.dualSel[which], key)) {
            me.dualSel[which] = [key];
            me.dualAnchor[which] = key;
            me.syncDualSelection(which);
            me.refreshDualButtons();
        }

        keys = me.dualSel[which];
        all = me.getDualItems(which).all;

        me.dualDrag = {
            from: which,
            keys: keys,
            // What the proxy shows next to the pointer.
            text: Ext.Array.map(keys, function (itemKey) {
                var found = Ext.Array.findBy(all, function (candidate) {
                    return candidate.key === itemKey;
                });

                return found ? found.text : '';
            }).join(', ')
        };

        info.setData('nc-duallist', me.dualDrag);
    },

    // Where in the selected list a drop would go, among the items that are shown.
    getDualDropIndex: function (y) {
        var nodes = this.getDualList('selected').query('.nc-dl-item'),
            index = nodes.length;

        Ext.Array.each(nodes, function (node, i) {
            var el = Ext.fly(node);

            if (y < el.getY() + el.getHeight() / 2) {
                index = i;

                return false;
            }
        });

        return index;
    },

    // A long list scrolls while the pointer is near its top or bottom edge, so an item can be
    // dropped anywhere in it.
    startDualScroll: function (which, info) {
        var me = this,
            list = me.getDualList(which),
            y = info.cursor.current.y,
            top = list.getY(),
            edge = 28,
            step = 0;

        if (y < top + edge) {
            step = -Math.ceil((top + edge - y) / 3);
        }
        else if (y > top + list.getHeight() - edge) {
            step = Math.ceil((y - (top + list.getHeight() - edge)) / 3);
        }

        if (!step) {
            me.stopDualScroll();

            return;
        }

        me.dualScroll = { which: which, step: Math.max(-14, Math.min(14, step)), info: info };

        if (!me.dualScrollTimer) {
            me.dualScrollTimer = Ext.interval(function () {
                var spec = me.dualScroll,
                    target = spec && me.getDualList(spec.which);

                if (!target || me.destroyed) {
                    me.stopDualScroll();

                    return;
                }

                target.setScrollTop(target.getScrollTop() + spec.step);
                // The items moved under the pointer: the drop line moves with them.
                me.onDualDragMove(spec.which, spec.info, true);
            }, 40);
        }
    },

    stopDualScroll: function () {
        var me = this;

        if (me.dualScrollTimer) {
            Ext.uninterval(me.dualScrollTimer);
        }

        me.dualScrollTimer = null;
        me.dualScroll = null;
    },

    onDualDragMove: function (which, info, fromScroll) {
        var me = this,
            drag = me.dualDrag,
            list = me.getDualList(which),
            nodes, index;

        me.clearDualDropMarker();

        if (!fromScroll) {
            me.startDualScroll(which, info);
        }

        if (!drag) {
            return;
        }

        if (which === 'available') {
            // Only the selected items can be dropped here (and removed).
            if (drag.from === 'selected') {
                list.addCls('nc-dl-drop-all');
            }

            return;
        }

        // The selected list. A drag from the list itself is a reorder.
        if (drag.from === 'selected' && !me.canDualReorderByDrop()) {
            return;
        }

        if (me.isDualFiltered('selected')) {
            // A filtered list has no positions: the items go to the end.
            list.addCls('nc-dl-drop-all');
            return;
        }

        nodes = list.query('.nc-dl-item');
        index = me.getDualDropIndex(info.cursor.current.y);

        if (index < nodes.length) {
            Ext.fly(nodes[index]).addCls('nc-dl-drop-before');
        }
        else {
            list.addCls('nc-dl-drop-end');
        }
    },

    onDualDrop: function (which, info) {
        var me = this,
            drag = me.dualDrag,
            values, index;

        me.clearDualDropMarker();

        if (!drag) {
            return;
        }

        values = me.getDualValuesOf(drag.from, drag.keys);

        if (which === 'available') {
            if (drag.from === 'selected') {
                me.removeDualValues(values);
            }

            return;
        }

        // The selected list: a position, unless the list is filtered (then the end).
        index = me.isDualFiltered('selected') ? null : me.getDualDropIndex(info.cursor.current.y);

        if (drag.from === 'available') {
            me.addDualValues(values, index);
        }
        else if (me.canDualReorderByDrop() && index !== null) {
            me.setValue(NC.duallist.SelectionManager.moveTo(me.getDualValue(), values, index));
            me.announceDual('moved', values);
        }
    },

    canDualReorderByDrop: function () {
        return this.getAllowReorder() && !this.isDualFiltered('selected');
    },

    clearDualDropMarker: function () {
        var root = this.getDualRoot();

        Ext.Array.each(root.query('.nc-dl-drop-before'), function (node) {
            Ext.fly(node).removeCls('nc-dl-drop-before');
        });

        Ext.Array.each(root.query('.nc-dl-drop-end, .nc-dl-drop-all'), function (node) {
            Ext.fly(node).removeCls(['nc-dl-drop-end', 'nc-dl-drop-all']);
        });
    },

    privates: {
        // Text on each button (the label is the tooltip and the accessible name).
        dualGlyphs: {
            addAll: '»',
            add: '›',
            remove: '‹',
            removeAll: '«',
            top: '⇑',
            up: '↑',
            down: '↓',
            bottom: '⇓'
        },

        getDualFrameTpl: function () {
            var proto = NC.duallist.DualListMixin.prototype;

            return proto.dualFrameTpl || (proto.dualFrameTpl = new Ext.XTemplate(
                '<div class="nc-dl-body">',
                    '<tpl for="lists">',
                        '<div class="nc-dl-pane nc-dl-pane-{which}">',
                            '<div class="nc-dl-title">',
                                '<span id="{parent.id}-title-{which}" class="nc-dl-titletext">',
                                    '{title:htmlEncode}',
                                '</span> ',
                                '<span class="nc-dl-count" data-list="{which}"></span>',
                            '</div>',
                            '<tpl if="parent.searchable">',
                                '<input type="search" class="nc-dl-search" data-list="{which}" ',
                                    'placeholder="{parent.searchPlaceholder:htmlEncode}" ',
                                    'aria-label="{searchLabel:htmlEncode}" autocomplete="off" ',
                                    'value="{term:htmlEncode}">',
                            '</tpl>',
                            '<ul class="nc-dl-list" data-list="{which}" role="listbox" ',
                                'aria-multiselectable="true" tabindex="-1" ',
                                'aria-labelledby="{parent.id}-title-{which}" ',
                                'style="height:{parent.height}px"></ul>',
                        '</div>',
                        '<tpl if="xindex === 1">',
                            '<div class="nc-dl-buttons" role="group">',
                                '<tpl for="parent.buttons">',
                                    '<button type="button" class="nc-dl-btn{group}" data-action="{action}" ',
                                        'title="{text:htmlEncode}" aria-label="{text:htmlEncode}">',
                                        '<span aria-hidden="true">{glyph}</span>',
                                    '</button>',
                                '</tpl>',
                            '</div>',
                        '</tpl>',
                    '</tpl>',
                '</div>',
                '<div class="nc-dl-status" role="status" aria-live="polite"></div>',
                // What a move did, for screen readers only.
                '<div class="nc-dl-sr nc-dl-live" role="status" aria-live="polite" ',
                    'aria-atomic="true"></div>'
            ));
        },

        getDualListTpl: function () {
            var proto = NC.duallist.DualListMixin.prototype;

            return proto.dualListTpl || (proto.dualListTpl = new Ext.XTemplate(
                '<tpl for="items">',
                    '<li class="nc-dl-item{cls}" role="option" data-key="{key:htmlEncode}" ',
                        'aria-selected="{selected}" tabindex="{tab}"',
                        '<tpl if="title"> title="{title:htmlEncode}"</tpl>>',
                        '{text:htmlEncode}',
                        '<tpl if="locked"><span class="nc-dl-sr">, {parent.lockedLabel:htmlEncode}</span></tpl>',
                    '</li>',
                '</tpl>',
                '<tpl if="!items.length">',
                    '<li class="nc-dl-empty" role="presentation">{emptyText:htmlEncode}</li>',
                '</tpl>'
            ));
        }
    },

    /**
     * Gets the element that receives the markup.
     * @return {Ext.dom.Element}
     * @abstract
     * @protected
     */
    getDualRoot: Ext.emptyFn,

    /**
     * Tells whether the field is disabled.
     * @return {Boolean}
     * @abstract
     * @protected
     */
    isDualDisabled: Ext.emptyFn,

    /**
     * Tells whether the field is read only.
     * @return {Boolean}
     * @abstract
     * @protected
     */
    isDualReadOnly: Ext.emptyFn,

    /**
     * Gets the label of the field as text (`fieldLabel` in Classic, `label` in Modern).
     * @return {String}
     * @abstract
     * @protected
     */
    getDualFieldLabel: Ext.emptyFn
});
