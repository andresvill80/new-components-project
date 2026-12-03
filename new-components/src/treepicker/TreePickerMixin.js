/**
 * Shared behavior of {@link NC.treepicker.TreePicker} for both toolkits: the configs, the value (a
 * `valueField` value, or an array of them), the text that the field shows, picking a node,
 * checking nodes for a multiple selection, the search that filters the tree, and opening the
 * picker on the selection. It is a mixin because the field extends each toolkit's own picker
 * field (`Ext.form.field.Picker` in Classic, `Ext.field.Picker` in Modern).
 *
 * The toolkit class must:
 *
 * - make a picker with a tree of the store, call {@link #renderTreeNodeText} to draw the text of a
 *   node, and report taps and checks with {@link #onTreeNodeActivated} and
 *   {@link #onTreeCheckChange}, and the search box with {@link #onTreeSearchChange};
 * - call {@link #syncTreeChecks} and {@link #showTreeSelection} when the picker is shown and
 *   {@link #clearTreeSearch} when it is hidden;
 * - implement {@link #setTreeText}, {@link #revealTreeNode}, {@link #expandAllTreeNodes},
 *   {@link #setTreeSearchValue} and {@link #closeTreePicker};
 * - call {@link #destroyTreePicker} from `doDestroy`, after `callParent` (the picker no longer uses
 *   the store then);
 * - implement {@link #getTreeFieldLabel}, {@link #setTreeAriaLabel} and {@link #rebindTreeStore}
 *   and call {@link #refreshTreeLabel} when the picker is shown.
 *
 * The search adds a filter to the store while the picker is open and removes it when the picker
 * closes. The checked state of a multiple selection is the `checked` field of the nodes (it is
 * not persisted).
 */
Ext.define('NC.treepicker.TreePickerMixin', {
    mixinId: 'treepicker',

    requires: [
        'NC.treepicker.TreePickerUtil',
        'Ext.data.StoreManager',
        'Ext.util.Format'
    ],

    /**
     * @event select
     * Fires when the user picks a node (or checks or unchecks one in a multiple selection).
     * @param {NC.treepicker.TreePicker} field This field.
     * @param {Ext.data.NodeInterface/Ext.data.NodeInterface[]} selection The node that was
     * picked, or all the nodes that are checked.
     */

    /**
     * @property {String} searchText
     * Placeholder of the search box. Override for other languages.
     */
    searchText: 'Search...',

    config: {
        /**
         * @cfg {Ext.data.TreeStore} store
         * The tree store (or the configuration of one, or its `storeId`) the picker shows.
         */
        store: null,

        /**
         * @cfg {String} displayField
         * The field of the node that has the text.
         */
        displayField: 'text',

        /**
         * @cfg {String} valueField
         * The field of the node that is the value of the field.
         */
        valueField: 'id',

        /**
         * @cfg {Boolean} multiSelect
         * `true` to check several nodes: the value is then an array. Applied when the picker is
         * created.
         */
        multiSelect: false,

        /**
         * @cfg {String/Function} selectable
         * Which nodes can be picked: `'leaf'` (only leaf nodes), `'all'`, or a function that gets
         * the node and returns a true value for the nodes that can be picked. Other nodes open and
         * close when they are picked. Applied when the picker is created.
         */
        selectable: 'leaf',

        /**
         * @cfg {Boolean} searchable
         * `true` to show a search box in the picker that filters the tree. Applied when the
         * picker is created.
         */
        searchable: false,

        /**
         * @cfg {Boolean} showPath
         * `true` to show a node with the names of its ancestors ("Europe / Spain / Madrid").
         */
        showPath: false,

        /**
         * @cfg {String} pathSeparator
         * Text between the names of the path.
         */
        pathSeparator: ' / ',

        /**
         * @cfg {String} expandOnOpen
         * What the picker opens: `'selected'` (the ancestors of the selection), `'all'` (every
         * node, which loads a lazy tree completely) or `'none'`.
         */
        expandOnOpen: 'selected',

        /**
         * @cfg {Number} pickerHeight
         * Height of the picker, in pixels (the largest height, in Classic).
         */
        pickerHeight: 300,

        /**
         * @cfg {Number} maxTagsShown
         * With `multiSelect`, how many names the field shows before "+N more".
         */
        maxTagsShown: 3,

        /**
         * @cfg {Boolean} cascadeCheck
         * `true` to check (or uncheck) the nodes below a node that is checked (or unchecked). It
         * only affects the nodes that can be picked and are loaded.
         */
        cascadeCheck: false,

        /**
         * @cfg {String} accessibleLabel
         * Name of the picker for screen readers. Without it the label of the field is used. Set it
         * for a field that has no label.
         */
        accessibleLabel: null
    },

    applyStore: function (store) {
        var me = this,
            found;

        if (!store) {
            return null;
        }

        found = Ext.data.StoreManager.lookup(store);

        // A store made from a configuration belongs to the field; one that was passed in (or found
        // by its `storeId`) belongs to whoever made it.
        if (found && !found.isStore) {
            found = null;
        }

        // Taken over by updateStore, which also knows the store that is being replaced.
        me.newOwnedTreeStore = (found && !store.isStore && !Ext.isString(store)) ? found : null;

        return found;
    },

    updateStore: function (store, oldStore) {
        var me = this,
            owned = me.ownedTreeStore;

        Ext.destroy(me.treeStoreListeners);
        me.treeStoreListeners = null;

        me.ownedTreeStore = me.newOwnedTreeStore;
        me.newOwnedTreeStore = null;
        me.currentTreeStore = store;

        // The old store: no filter of ours left on it, and it is destroyed if the field made it.
        me.releaseTreeStore(oldStore, !!oldStore && oldStore === owned);

        me.treeSearchTerm = '';
        me.setTreeSearchValue('');

        if (store) {
            me.treeStoreListeners = store.on({
                load: 'onTreeStoreLoad',
                update: 'onTreeStoreUpdate',
                scope: me,
                destroyable: true
            });
        }

        // An open or built picker shows the new store.
        me.rebindTreeStore(store);

        me.refreshTreeText();
        me.syncTreeChecks();
    },

    applySelectable: function (selectable) {
        return Ext.isFunction(selectable) || selectable === 'all' ? selectable : 'leaf';
    },

    updateAccessibleLabel: function () {
        this.refreshTreeLabel();
    },

    applyPathSeparator: function (separator) {
        return Ext.isString(separator) ? separator : ' / ';
    },

    applyPickerHeight: function (height) {
        return Ext.isNumeric(height) ? Math.max(100, Math.floor(+height)) : 300;
    },

    applyMaxTagsShown: function (count) {
        return Ext.isNumeric(count) ? Math.max(1, Math.floor(+count)) : 3;
    },

    updateDisplayField: function () {
        this.refreshTreeText();
    },

    updateValueField: function () {
        this.refreshTreeText();
    },

    updateShowPath: function () {
        this.refreshTreeText();
    },

    updatePathSeparator: function () {
        this.refreshTreeText();
    },

    updateMaxTagsShown: function () {
        this.refreshTreeText();
    },

    /**
     * Gets the nodes that are selected and loaded.
     * @return {Ext.data.NodeInterface/Ext.data.NodeInterface[]} The node for a single selection
     * (`null` when there is none), an array of nodes for `multiSelect`.
     */
    getSelection: function () {
        var me = this,
            nodes = me.getTreeNodes(),
            found = Ext.Array.clean(nodes);

        return me.getMultiSelect() ? found : (found[0] || null);
    },

    /**
     * Gets the value as it is stored: a single value or `null`, or an array for `multiSelect`.
     * @return {Object/Object[]}
     * @protected
     */
    getTreeValue: function () {
        var me = this;

        return me.treeValue === undefined ? (me.getMultiSelect() ? [] : null) : me.treeValue;
    },

    /**
     * Takes a value (see {@link #getTreeValue}): it is normalized, and what the field shows and
     * the checks of the tree are brought up to date. Call from `setValue`.
     * @param {Object/Object[]} value
     * @return {Object/Object[]} The normalized value.
     * @protected
     */
    applyTreeValue: function (value) {
        var me = this;

        me.treeValue = NC.treepicker.TreePickerUtil.normalizeValue(value, me.getMultiSelect());
        me.refreshTreeText();
        me.syncTreeChecks();

        return me.treeValue;
    },

    /**
     * Gets what the field shows: the text of the selected nodes, or the value for a node that is
     * not loaded (yet).
     * @return {String}
     * @protected
     */
    getTreeText: function () {
        var me = this,
            multi = me.getMultiSelect();

        return NC.treepicker.TreePickerUtil.getDisplayText(
            Ext.Array.from(me.getTreeValue()), me.getTreeNodes(), {
                displayField: me.getDisplayField(),
                showPath: me.getShowPath(),
                separator: me.getPathSeparator(),
                maxTagsShown: multi ? me.getMaxTagsShown() : 0
            });
    },

    /**
     * Shows the text of the value again, for example because a node has just loaded.
     * @protected
     */
    refreshTreeText: function () {
        var me = this;

        if (!me.isDestroying && !me.destroying && !me.destroyed) {
            me.setTreeText(me.getTreeText());
        }
    },

    /**
     * Marks the nodes that are in the value as checked, for `multiSelect`. A node that cannot
     * be picked gets no checkbox.
     * @protected
     */
    syncTreeChecks: function () {
        var me = this,
            store = me.getStore(),
            root = store && store.getRoot(),
            selectable, values, valueField;

        if (!root || !me.getMultiSelect()) {
            return;
        }

        selectable = me.getTreeSelectableFn();
        valueField = me.getValueField();
        values = Ext.Array.map(Ext.Array.from(me.getTreeValue()), String);

        me.syncingTreeChecks = true;

        root.cascade(function (node) {
            var checked = selectable(node)
                ? Ext.Array.contains(values, String(node.get(valueField)))
                : null;

            if (node.get('checked') !== checked) {
                // The checked state is not data: it must not make the record dirty.
                node.set('checked', checked, { dirty: false });
            }
        });

        me.syncingTreeChecks = false;
    },

    /**
     * Gets the text of a node as the tree draws it: HTML-encoded, with the part that the search
     * found marked.
     * @param {Ext.data.NodeInterface} node
     * @return {String}
     * @protected
     */
    renderTreeNodeText: function (node) {
        return NC.treepicker.TreePickerUtil.getHighlightHtml(
            node.get(this.getDisplayField()), this.treeSearchTerm);
    },

    /**
     * The user tapped a node, or pressed Enter on it. A node that cannot be picked opens or
     * closes; in a multiple selection a node that can be picked is checked or unchecked, and in a
     * single selection it is picked and the picker closes.
     * @param {Ext.data.NodeInterface} node
     * @protected
     */
    onTreeNodeActivated: function (node) {
        var me = this,
            value;

        if (!me.getTreeSelectableFn()(node)) {
            if (!node.isLeaf()) {
                node[node.isExpanded() ? 'collapse' : 'expand']();
            }

            return;
        }

        value = node.get(me.getValueField());

        if (me.getMultiSelect()) {
            me.changeTreeChecks([node], !Ext.Array.contains(
                Ext.Array.map(Ext.Array.from(me.getTreeValue()), String), String(value)));
        }
        else {
            me.setValue(value);
            me.fireEvent('select', me, node);
            me.closeTreePicker();
        }
    },

    /**
     * The user checked or unchecked a node (the toolkit reports the tap on a checkbox).
     * @param {Ext.data.NodeInterface} node
     * @param {Boolean} checked
     * @protected
     */
    onTreeCheckChange: function (node, checked) {
        var me = this,
            nodes = [node];

        // The tree itself also sets `checked`, which this method is told about.
        if (me.syncingTreeChecks || !me.getTreeSelectableFn()(node)) {
            return;
        }

        if (me.getCascadeCheck()) {
            node.cascade(function (child) {
                if (child !== node && me.getTreeSelectableFn()(child)) {
                    nodes.push(child);
                }
            });
        }

        me.changeTreeChecks(nodes, checked);
    },

    /**
     * Adds nodes to the value, or removes them from it.
     * @param {Ext.data.NodeInterface[]} nodes
     * @param {Boolean} checked `true` to add them, `false` to remove them.
     * @private
     */
    changeTreeChecks: function (nodes, checked) {
        var me = this,
            field = me.getValueField(),
            values = Ext.Array.from(me.getTreeValue()),
            changed = false;

        Ext.Array.each(nodes, function (node) {
            var value = node.get(field),
                index = Ext.Array.indexOf(Ext.Array.map(values, String), String(value));

            if (checked && index === -1) {
                values.push(value);
                changed = true;
            }
            else if (!checked && index !== -1) {
                Ext.Array.erase(values, index, 1);
                changed = true;
            }
        });

        // The same check can be reported twice (the tree's event and the change of the node).
        if (!changed) {
            return;
        }

        me.setValue(values);
        me.fireEvent('select', me, me.getSelection());
    },

    /**
     * The text of the search box changed: the tree shows the nodes that match, and their
     * ancestors, open.
     * @param {String} text
     * @protected
     */
    onTreeSearchChange: function (text) {
        var me = this,
            util = NC.treepicker.TreePickerUtil,
            store = me.getStore(),
            term = Ext.String.trim(text || ''),
            field = me.getDisplayField();

        if (!store || term === me.treeSearchTerm) {
            return;
        }

        me.treeSearchTerm = term;

        if (term) {
            // Without events: the store filters once, when the new filter is added.
            store.removeFilter('nc-treepicker-search', true);

            // A node passes if it, or a node below it, matches: the store filters from the top
            // down, so the ancestors of a match have to pass for the match to be seen.
            store.addFilter({
                id: 'nc-treepicker-search',
                filterFn: function (node) {
                    return util.hasMatch(node, term, field);
                }
            });
            me.treeFilterStore = store;
        }
        else {
            store.removeFilter('nc-treepicker-search');
            me.treeFilterStore = null;
        }

        store.getRoot().cascade(function (node) {
            // Show the matches: open the nodes that have one below.
            if (term && !node.isLeaf() && node.isLoaded() && !node.isExpanded() &&
                node.findChildBy(function (child) {
                    return util.matches(child, term, field);
                }, null, true)) {
                node.expand();
            }
        });

        if (!term) {
            me.showTreeSelection();
        }
    },

    /**
     * Takes the filter off the tree and empties the search box. Call when the picker is hidden.
     * @protected
     */
    clearTreeSearch: function () {
        var me = this,
            store = me.getStore();

        if (me.treeSearchTerm) {
            me.treeSearchTerm = '';

            if (store) {
                store.removeFilter('nc-treepicker-search');
            }

            me.treeFilterStore = null;
        }

        me.setTreeSearchValue('');
    },

    /**
     * Gives the picker its accessible name again: the `accessibleLabel`, or else the label of the
     * field. Call when the picker is shown.
     * @protected
     */
    refreshTreeLabel: function () {
        var me = this;

        if (!me.destroying && !me.destroyed) {
            me.setTreeAriaLabel(me.getTreeLabel());
        }
    },

    /**
     * Gets the accessible name of the picker and its search box: the `accessibleLabel`, or else
     * the label of the field (without markup), or "".
     * @return {String}
     * @protected
     */
    getTreeLabel: function () {
        var me = this,
            label = me.getAccessibleLabel() || me.getTreeFieldLabel();

        return label ? Ext.String.trim(Ext.util.Format.stripTags(String(label))) : '';
    },

    /**
     * Opens the tree on the selection, according to `expandOnOpen`: the ancestors of the first
     * selected node are expanded and the node is shown (and highlighted).
     * @param {Boolean} [focus] `true` to give the focus to the node.
     * @protected
     */
    showTreeSelection: function (focus) {
        var me = this,
            mode = me.getExpandOnOpen(),
            nodes = Ext.Array.clean(me.getTreeNodes()),
            ancestors = [];

        if (mode === 'all') {
            me.expandAllTreeNodes();
        }

        if (mode === 'none' || !nodes.length) {
            return;
        }

        nodes[0].bubble(function (ancestor) {
            if (ancestor !== nodes[0] && !ancestor.isRoot()) {
                ancestors.unshift(ancestor);
            }
        });

        // From the top down, so each ancestor is loaded when its turn comes.
        Ext.Array.each(ancestors, function (ancestor) {
            if (!ancestor.isExpanded()) {
                ancestor.expand();
            }
        });

        me.revealTreeNode(nodes[0], focus);
    },

    /**
     * Releases what the mixin keeps. Call from `doDestroy`.
     * @protected
     */
    destroyTreePicker: function () {
        var me = this,
            store = me.currentTreeStore;

        Ext.destroy(me.treeStoreListeners);
        me.treeStoreListeners = null;

        // The field can be destroyed with the picker open: the store (which may be shared) must
        // not keep the filter of the search, and a store that the field made goes with it. The
        // toolkit calls this after its own destroy, so the tree no longer uses the store.
        me.releaseTreeStore(store, !!store && store === me.ownedTreeStore);
        me.ownedTreeStore = me.currentTreeStore = null;
    },

    onTreeStoreLoad: function () {
        // Nodes that were not there when the value was set are now.
        this.refreshTreeText();
        this.syncTreeChecks();
    },

    onTreeStoreUpdate: function (store, record, type, modifiedFieldNames) {
        var me = this;

        if (type !== 'edit' || !modifiedFieldNames) {
            return;
        }

        // The text of a selected node changed.
        if (Ext.Array.contains(modifiedFieldNames, me.getDisplayField())) {
            me.refreshTreeText();
        }

        // A node was checked or unchecked without a tap on its checkbox, for example with the
        // keyboard in Modern (the grid toggles `checked` itself): the value follows. A check that
        // the value caused is skipped, and one that is already in the value changes nothing.
        if (Ext.Array.contains(modifiedFieldNames, 'checked') && me.getMultiSelect() &&
                !me.syncingTreeChecks) {
            me.onTreeCheckChange(record, !!record.get('checked'));
        }
    },

    privates: {
        // Takes the search filter off a store that the field stops using, or destroys it.
        releaseTreeStore: function (store, destroy) {
            var me = this;

            if (!store || store.destroyed || store.destroying) {
                return;
            }

            if (destroy) {
                // Its filter goes with it.
                store.destroy();
            }
            else if (me.treeFilterStore === store) {
                store.removeFilter('nc-treepicker-search');
            }

            if (me.treeFilterStore === store) {
                me.treeFilterStore = null;
            }
        },

        // The function that tells which nodes can be picked.
        getTreeSelectableFn: function () {
            var me = this,
                selectable = me.getSelectable();

            if (me.selectableFnSource !== selectable) {
                me.selectableFnSource = selectable;
                me.selectableFn = NC.treepicker.TreePickerUtil.getSelectableFn(selectable);
            }

            return me.selectableFn;
        },

        // The node of each value: `null` for a node that is not loaded.
        getTreeNodes: function () {
            var me = this,
                store = me.getStore(),
                field = me.getValueField();

            return Ext.Array.map(Ext.Array.from(me.getTreeValue()), function (value) {
                return NC.treepicker.TreePickerUtil.findNode(store, value, field);
            });
        }
    },

    /**
     * Shows the text of the value in the field.
     * @param {String} text
     * @abstract
     * @protected
     */
    setTreeText: Ext.emptyFn,

    /**
     * Gets the label of the field (Classic `fieldLabel`, Modern `label`).
     * @return {String}
     * @abstract
     * @protected
     */
    getTreeFieldLabel: Ext.emptyFn,

    /**
     * Gives the tree of the picker (and its search box) an accessible name, if they exist.
     * @param {String} label
     * @abstract
     * @protected
     */
    setTreeAriaLabel: Ext.emptyFn,

    /**
     * Makes the tree of a picker that already exists show a store.
     * @param {Ext.data.TreeStore} store
     * @abstract
     * @protected
     */
    rebindTreeStore: Ext.emptyFn,

    /**
     * Scrolls the tree to a node and highlights it.
     * @param {Ext.data.NodeInterface} node
     * @param {Boolean} focus
     * @abstract
     * @protected
     */
    revealTreeNode: Ext.emptyFn,

    /**
     * Expands every node of the tree.
     * @abstract
     * @protected
     */
    expandAllTreeNodes: Ext.emptyFn,

    /**
     * Sets the text of the search box without searching.
     * @param {String} text
     * @abstract
     * @protected
     */
    setTreeSearchValue: Ext.emptyFn,

    /**
     * Closes the picker and gives the focus back to the field.
     * @abstract
     * @protected
     */
    closeTreePicker: Ext.emptyFn
});
