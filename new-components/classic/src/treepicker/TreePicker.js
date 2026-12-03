/**
 * A field for the Classic toolkit whose picker is a tree: one node can be picked, or several
 * (with checkboxes), and a search box can filter the tree.
 *
 *     Ext.create('NC.treepicker.TreePicker', {
 *         renderTo: Ext.getBody(),
 *         fieldLabel: 'Region',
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
 * {@link NC.treepicker.TreePickerMixin} and are the same in the Modern toolkit; this class only
 * provides the Classic field plumbing and the tree panel.
 *
 * Unlike `Ext.ux.TreePicker` it also has a multiple selection, a search box and a path in the
 * text of the field.
 */
Ext.define('NC.treepicker.TreePicker', {
    extend: 'Ext.form.field.Picker',
    xtype: 'nc-treepicker',

    mixins: [
        'NC.treepicker.TreePickerMixin'
    ],

    requires: [
        'NC.treepicker.TreePickerUtil',
        'Ext.form.field.Text',
        'Ext.tree.Column',
        'Ext.tree.Panel'
    ],

    triggerCls: Ext.baseCSSPrefix + 'form-arrow-trigger',

    // The text of the field is what the tree picked.
    editable: false,

    cls: 'nc-treepicker',

    getValue: function () {
        return this.getTreeValue();
    },

    setValue: function (value) {
        var me = this;

        me.value = me.applyTreeValue(value);
        me.checkChange();

        return me;
    },

    getSubmitValue: function () {
        return this.getTreeValue();
    },

    /**
     * Gets what a form submit sends: the name with the value, which is an array (the name is sent
     * once for each value) with `multiSelect`.
     * @return {Object} The parameters, or `null` for a disabled field.
     */
    getSubmitData: function () {
        var me = this,
            data = null,
            value;

        if (!me.disabled && me.submitValue) {
            value = me.getTreeValue();
            data = {};
            data[me.getName()] = Ext.isEmpty(value) ? '' : value;
        }

        return data;
    },

    isEqual: function (value1, value2) {
        return NC.treepicker.TreePickerUtil.isEqualValue(value1, value2);
    },

    createPicker: function () {
        var me = this,
            store = me.getStore(),
            height = me.getPickerHeight(),
            picker;

        if (!store) {
            Ext.raise('NC.treepicker.TreePicker needs a `store` (a tree store) before it can open.');
        }

        me.syncTreeChecks();

        // Like the other pickers, it finds its floating parent through `pickerField`.
        picker = Ext.create('Ext.tree.Panel', {
            id: me.id + '-picker',
            pickerField: me,
            baseCls: Ext.baseCSSPrefix + 'boundlist',
            cls: 'nc-treepicker-panel',
            shrinkWrapDock: 2,
            floating: true,
            hidden: true,
            store: store,
            rootVisible: store.getRootVisible(),
            hideHeaders: true,
            useArrows: true,
            // The rows are measured to give the picker its height: they must not be animating.
            animate: false,
            columns: [{
                xtype: 'treecolumn',
                dataIndex: me.getDisplayField(),
                flex: 1,
                renderer: function (value, metaData, record) {
                    return me.renderTreeNodeText(record);
                }
            }],
            // A height is given from the start: a panel that is first sized by its content and later
            // given a height keeps the first one (see fitTreePicker).
            height: 100,
            minHeight: 100,
            maxHeight: height,
            manageHeight: false,
            shadow: false,
            dockedItems: me.getSearchable() ? [{
                xtype: 'textfield',
                itemId: 'treesearch',
                dock: 'top',
                emptyText: me.searchText,
                listeners: {
                    change: {
                        fn: me.onSearchFieldChange,
                        scope: me,
                        buffer: 300
                    },
                    specialkey: me.onSearchFieldKey,
                    scope: me
                }
            }] : [],
            listeners: {
                scope: me,
                itemclick: me.onTreeItemClick,
                itemkeydown: me.onTreeItemKeyDown,
                checkchange: me.onTreeCheckEvent
            }
        });

        // The panel measures its content once, when it opens (`manageHeight: false`): without this it
        // keeps that height when nodes open, load or are filtered, and the rows are cut off.
        picker.getView().on({
            itemadd: me.fitTreePicker,
            itemremove: me.fitTreePicker,
            refresh: me.fitTreePicker,
            scope: me,
            buffer: 20
        });

        return picker;
    },

    /**
     * Gives the picker the height of its rows (and its search box), between its minimum and its
     * `pickerHeight`, and puts it in place again. Called when the rows change.
     * @private
     */
    fitTreePicker: function () {
        var me = this,
            picker = me.picker,
            rows = 0,
            height;

        if (me.destroyed || !picker || !picker.rendered || !picker.isVisible()) {
            return;
        }

        Ext.Array.each(picker.getView().getNodes(), function (node) {
            rows += Ext.fly(node).getHeight();
        });

        Ext.Array.each(picker.getDockedItems(), function (item) {
            if (item.isVisible()) {
                rows += item.getHeight();
            }
        });

        height = Math.max(picker.minHeight, Math.min(picker.maxHeight, rows + picker.el.getBorderWidth('tb')));

        if (picker.getHeight() !== height) {
            // setHeight, not setSize(null, height): that would clear the width the picker has to match the field
            picker.setHeight(height);
            me.alignPicker();
        }
    },

    // Opens the tree on the selection, with the focus in the search box or in the tree.
    onExpand: function () {
        var me = this,
            picker = me.picker,
            search = me.getSearchField();

        me.refreshTreeLabel();
        me.syncTreeChecks();
        me.showTreeSelection(!search);
        me.fitTreePicker();

        if (search) {
            search.focus();
        }
        else if (!Ext.Array.clean(me.getTreeNodes()).length) {
            picker.getView().focus();
        }
    },

    onCollapse: function () {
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
            if (field.getValue()) {
                field.setValue('');
            }
            else {
                me.closeTreePicker();
            }

            e.stopEvent();
        }
        else if (key === e.DOWN) {
            me.picker.getView().focus();
            e.stopEvent();
        }
    },

    onTreeItemClick: function (view, record, node, rowIndex, e) {
        // The arrow and the checkbox of a node do their own thing.
        if (e.getTarget('.' + Ext.baseCSSPrefix + 'tree-expander') ||
                e.getTarget('.' + Ext.baseCSSPrefix + 'tree-checkbox')) {
            return;
        }

        this.onTreeNodeActivated(record);
    },

    onTreeItemKeyDown: function (view, record, item, index, e) {
        var me = this,
            search = me.getSearchField(),
            key = e.getKey();

        // Space does what Enter does. In a multiple selection the navigation model toggles the
        // checkbox of a node that has one, and the value follows (see onTreeStoreUpdate): toggling
        // it here too would undo it.
        if (key === e.ENTER || key === e.SPACE) {
            if (!me.getMultiSelect() || record.get('checked') == null) {
                me.onTreeNodeActivated(record);
            }

            e.stopEvent();
        }
        else if (key === e.ESC) {
            if (me.treeSearchTerm && search) {
                search.setValue('');
                search.focus();
            }
            else {
                me.closeTreePicker();
            }

            e.stopEvent();
        }
        else if (search && me.isTypingKey(e)) {
            // Typing goes to the search box: the character follows the focus.
            search.focus();
        }
    },

    onTreeCheckEvent: function (node, checked) {
        this.onTreeCheckChange(node, checked);
    },

    setTreeText: function (text) {
        this.setRawValue(text);
    },

    getTreeFieldLabel: function () {
        return this.getFieldLabel();
    },

    // The tree is a treegrid: it needs a name, and so does the search box (a placeholder is not one).
    setTreeAriaLabel: function (label) {
        var picker = this.picker,
            search = this.getSearchField();

        if (picker && picker.rendered) {
            // `undefined` removes the attribute.
            picker.ariaEl.set({ 'aria-label': label || undefined });
        }

        if (search && search.rendered) {
            search.inputEl.set({
                'aria-label': label ? label + ': ' + this.searchText : this.searchText
            });
        }
    },

    rebindTreeStore: function (store) {
        var picker = this.picker;

        if (picker && store) {
            // The panel gives its `rootVisible` to the store it is given: keep the store's own.
            picker.rootVisible = store.getRootVisible();
            picker.setStore(store);
        }
    },

    revealTreeNode: function (node, focus) {
        var picker = this.picker;

        if (picker && picker.isVisible()) {
            picker.ensureVisible(node, {
                select: true,
                focus: !!focus
            });
        }
    },

    expandAllTreeNodes: function () {
        this.picker.expandAll();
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

        me.inputEl.focus();
        me.collapse();
    },

    privates: {
        getSearchField: function () {
            return this.picker ? this.picker.down('#treesearch') : null;
        },

        // A key that types a character (not a combination, and not a key that only moves).
        isTypingKey: function (e) {
            var key = e.getKey();

            return !e.ctrlKey && !e.altKey && !e.metaKey &&
                ((key >= 48 && key <= 90) || (key >= 96 && key <= 111) || (key >= 186 && key <= 222));
        }
    },

    doDestroy: function () {
        // After the parent: the picker (and its tree) are gone, so the store can be released.
        this.callParent();
        this.destroyTreePicker();
    }
});
