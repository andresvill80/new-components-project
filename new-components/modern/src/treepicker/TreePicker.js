/**
 * A field for the Modern toolkit whose picker is a tree: one node can be picked, or several
 * (with checkboxes), and a search box can filter the tree.
 *
 *     Ext.create('NC.treepicker.TreePicker', {
 *         renderTo: Ext.getBody(),
 *         label: 'Region',
 *         name: 'region',
 *         store: { type: 'tree', root: { expanded: true, children: [ ... ] } },
 *         searchable: true,
 *         showPath: true,
 *         listeners: {
 *             select: function (field, node) { Ext.toast(node.get('text')); }
 *         }
 *     });
 *
 * The value is the `valueField` of the picked node, or an array of them with `multiSelect`. It
 * takes part in forms like any other field. All our configs, methods and events live in
 * {@link NC.treepicker.TreePickerMixin} and are the same in the Classic toolkit; this class only
 * provides the Modern field plumbing and the tree grid.
 *
 * On a phone the picker is the same floated panel (as wide as the field), not an edge picker.
 */
Ext.define('NC.treepicker.TreePicker', {
    extend: 'Ext.field.Picker',
    xtype: 'nc-treepicker',

    mixins: [
        'NC.treepicker.TreePickerMixin'
    ],

    requires: [
        'NC.treepicker.TreePickerUtil',
        'Ext.Panel',
        'Ext.field.Text',
        'Ext.grid.Tree',
        'Ext.grid.column.Tree'
    ],

    config: {
        // The text of the field is what the tree picked.
        editable: false
    },

    classCls: 'nc-treepicker',

    // An edge picker is made of slots and cannot show a tree, so phones get the floated picker.
    getAutoPickerType: function () {
        return 'floated';
    },

    // A value is the value of a node, or an array of them. A value that is the same as the
    // current one is not a change.
    applyValue: function (value, oldValue) {
        var me = this;

        value = NC.treepicker.TreePickerUtil.normalizeValue(value, me.getMultiSelect());

        if (NC.treepicker.TreePickerUtil.isEqualValue(value, oldValue)) {
            return undefined;
        }

        return me.callParent([value, oldValue]);
    },

    updateValue: function (value, oldValue) {
        var me = this;

        // What the field shows and the checks come first: the input takes its text from them.
        me.applyTreeValue(value);

        me.callParent([value, oldValue]);
    },

    // The framework compares the value with the value that the text of the input stands for, and
    // takes the text if they differ: the text of this field stands for the value.
    rawToValue: function () {
        return this.getTreeValue();
    },

    // The input shows the text of the value, not the value.
    applyInputValue: function (value, oldValue) {
        return this.callParent([this.getTreeText(), oldValue]);
    },

    isEqual: function (value1, value2) {
        return NC.treepicker.TreePickerUtil.isEqualValue(value1, value2);
    },

    // An empty field has no value (the default would turn it into an empty string).
    transformValue: function (value) {
        return value;
    },

    applyPicker: function (picker, oldPicker) {
        picker = this.callParent([picker, oldPicker]);

        if (picker) {
            picker.ownerCmp = this;
        }

        return picker;
    },

    createFloatedPicker: function () {
        var me = this,
            store = me.getStore(),
            items = [];

        if (!store) {
            Ext.raise('NC.treepicker.TreePicker needs a `store` (a tree store) before it can open.');
        }

        me.syncTreeChecks();

        if (me.getSearchable()) {
            items.push({
                xtype: 'textfield',
                itemId: 'treesearch',
                docked: 'top',
                placeholder: me.searchText,
                listeners: {
                    change: {
                        fn: me.onSearchFieldChange,
                        scope: me,
                        buffer: 300
                    },
                    keydown: me.onSearchFieldKey,
                    scope: me
                }
            });
        }

        items.push({
            xtype: 'tree',
            itemId: 'treegrid',
            store: store,
            rootVisible: store.getRootVisible(),
            hideHeaders: true,
            columns: [{
                xtype: 'treecolumn',
                dataIndex: me.getDisplayField(),
                flex: 1,
                // The renderer returns HTML (encoded, with the match in a <mark>): the cell must not
                // encode it again.
                cell: { encodeHtml: false },
                renderer: function (value, record) {
                    return me.renderTreeNodeText(record);
                }
            }],
            listeners: {
                childtap: me.onTreeChildTap,
                checkchange: me.onTreeCheckEvent,
                scope: me
            }
        });

        return {
            xtype: 'panel',
            floated: true,
            cls: 'nc-treepicker-panel',
            height: me.getPickerHeight(),
            layout: 'fit',
            items: items,
            keyMap: {
                ESC: me.onPickerEsc,
                scope: me
            },
            listeners: {
                initialize: function (panel) {
                    panel.element.on('keydown', me.onPickerKeyDown, me);
                }
            }
        };
    },

    // Opens the tree on the selection, with the focus in the search box or in the tree.
    onPickerShow: function () {
        var me = this,
            search;

        me.callParent();

        search = me.getSearchField();

        me.bindTreeKeys();
        me.refreshTreeLabel();
        me.syncTreeChecks();
        me.showTreeSelection(!search);

        if (search) {
            search.focus();
        }
    },

    onPickerHide: function () {
        this.callParent();
        this.clearTreeSearch();
    },

    onSearchFieldChange: function (field, value) {
        this.onTreeSearchChange(value);
    },

    // Esc clears the search, then closes; Down moves into the tree.
    onSearchFieldKey: function (field, e) {
        var me = this,
            key = e.getKey();

        if (key === e.ESC) {
            me.onPickerEsc(e);
        }
        else if (key === e.DOWN) {
            me.getTreeGrid().focus();
            e.stopEvent();
        }
    },

    onPickerEsc: function (e) {
        var me = this,
            search = me.getSearchField();

        if (me.treeSearchTerm && search) {
            search.setValue('');
            search.focus();
        }
        else {
            me.closeTreePicker();
        }

        e.stopEvent();
    },

    // Typing in the tree goes to the search box: the character follows the focus.
    onPickerKeyDown: function (e) {
        var me = this,
            search = me.getSearchField(),
            key = e.getKey();

        if (search && !search.containsFocus && !e.ctrlKey && !e.altKey && !e.metaKey &&
                ((key >= 48 && key <= 90) || (key >= 96 && key <= 111) ||
                (key >= 186 && key <= 222))) {
            search.focus();
        }
    },

    // Enter on a row. The grid's navigation model handles Enter itself (it toggles the check of a node
    // that has a checkbox, and otherwise enters the cell) and never reports a tap, so a single
    // selection would not pick, and a node that cannot be picked would not open. It also stops the
    // event, so it does not reach the panel: this listens on the same element as the navigation model.
    // In a multiple selection the check of a node that can be picked is left to the framework: the
    // value follows the `checked` field (see onTreeStoreUpdate).
    onTreeKeyDown: function (e) {
        var me = this,
            tree = me.getTreeGrid(),
            location = tree && tree.getNavigationModel().getLocation(),
            record = location && location.record;

        // Space does what Enter does (the grid selects the row with it, and never picks).
        if ((e.getKey() !== e.ENTER && e.getKey() !== e.SPACE) || !record ||
                Ext.fly(e.target).isInputField()) {
            return;
        }

        if (!me.getMultiSelect() || record.get('checked') == null) {
            me.onTreeNodeActivated(record);
        }
    },

    onTreeChildTap: function (tree, location) {
        var e = location.event;

        // The arrow and the checkbox of a node do their own thing.
        if (!location.record || (e && e.getTarget && (
                e.getTarget('.' + Ext.baseCSSPrefix + 'expander-el') ||
                e.getTarget('.' + Ext.baseCSSPrefix + 'check-el')))) {
            return;
        }

        this.onTreeNodeActivated(location.record);
    },

    onTreeCheckEvent: function (cell, checked, record) {
        this.onTreeCheckChange(record, checked);
    },

    setTreeText: function (text) {
        // Before the field has its input there is nothing to show; it is shown when it has one.
        if (this.inputElement) {
            this.setInputValue(text);
        }
    },

    getTreeFieldLabel: function () {
        return this.getLabel();
    },

    // The tree is a grid: it needs a name, and so does the search box (a placeholder is not one).
    setTreeAriaLabel: function (label) {
        var tree = this.getTreeGrid(),
            search = this.getSearchField();

        if (tree) {
            // `undefined` removes the attribute.
            tree.element.set({ 'aria-label': label || undefined });
        }

        if (search && search.inputElement) {
            search.inputElement.set({
                'aria-label': label ? label + ': ' + this.searchText : this.searchText
            });
        }
    },

    rebindTreeStore: function (store) {
        var tree = this.getTreeGrid();

        if (tree && store) {
            tree.setRootVisible(store.getRootVisible());
            tree.setStore(store);
        }
    },

    revealTreeNode: function (node, focus) {
        var tree = this.getTreeGrid();

        if (tree && tree.isVisible()) {
            tree.ensureVisible(node, {
                select: true,
                focus: !!focus
            });
        }
    },

    expandAllTreeNodes: function () {
        var tree = this.getTreeGrid();

        if (tree) {
            tree.expandAll();
        }
    },

    setTreeSearchValue: function (text) {
        var field = this.getSearchField();

        if (field) {
            // Without searching: the filter has already been taken care of.
            field.suspendEvent('change');
            field.setValue(text);
            field.resumeEvent('change');
        }
    },

    closeTreePicker: function () {
        var me = this;

        me.collapse();
        me.focus();
    },

    privates: {
        // Not through the config getter: it would create the picker.
        getSearchField: function () {
            var picker = this._picker;

            return picker && picker.isWidget ? picker.down('#treesearch') : null;
        },

        getTreeGrid: function () {
            var picker = this._picker;

            return picker && picker.isWidget ? picker.down('#treegrid') : null;
        },

        // Once for each tree: the key listener goes on the element that the navigation model uses.
        bindTreeKeys: function () {
            var tree = this.getTreeGrid();

            if (tree && !tree.ncKeysBound) {
                tree.ncKeysBound = true;
                tree.getFocusEl().on('keydown', this.onTreeKeyDown, this);
            }
        }
    },

    doDestroy: function () {
        // After the parent: the picker (and its tree) are gone, so the store can be released.
        this.callParent();
        this.destroyTreePicker();
    }
});
