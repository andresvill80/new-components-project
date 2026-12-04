/**
 * A field for the Classic toolkit with two lists: the items that are available and the items that
 * are selected. The user moves items between them with buttons, the keyboard, a double-click or
 * dragging, and can search each list, put the selected ones in order and limit how many there can
 * be.
 *
 *     Ext.create('NC.duallist.DualList', {
 *         renderTo: Ext.getBody(),
 *         fieldLabel: 'Permissions',
 *         name: 'permissions',
 *         store: store,
 *         displayField: 'name',
 *         valueField: 'code',
 *         searchable: true,
 *         maxSelections: 5,
 *         value: ['read', 'write'],
 *         listeners: {
 *             beforeselectionchange: function (field, toAdd, toRemove) { return true; }
 *         }
 *     });
 *
 * The value is an array of the `valueField` of the selected records, in the order of the selected
 * list. It takes part in forms like any other field. All our configs, methods and events live in
 * {@link NC.duallist.DualListMixin} and are the same in the Modern toolkit; this class only
 * provides the Classic field plumbing.
 *
 * Unlike `Ext.ux.form.ItemSelector` it has a search box, "add all" and "remove all", a limit and
 * drag and drop that works with touch, and it also exists in Modern.
 */
Ext.define('NC.duallist.DualList', {
    extend: 'Ext.form.field.Base',
    xtype: 'nc-duallist',

    mixins: [
        'NC.duallist.DualListMixin'
    ],

    requires: [
        'NC.duallist.SelectionManager',
        'Ext.util.Format'
    ],

    /**
     * @cfg {Boolean} allowBlank
     * `false` to require at least one selected item.
     */
    allowBlank: true,

    requiredCls: Ext.baseCSSPrefix + 'form-required-field',

    cls: 'nc-duallist',

    // `inputEl` is a hidden input: the framework needs one, the value is an array.
    fieldSubTpl: [
        '<input id="{id}" data-ref="inputEl" type="hidden">',
        '<div class="nc-dl-root"></div>',
        {
            compiled: true
        }
    ],

    initComponent: function () {
        var me = this;

        me.callParent();

        if (!me.allowBlank) {
            me.addCls(me.requiredCls);
        }
    },

    afterRender: function () {
        var me = this;

        me.callParent();

        me.dualRoot = me.el.down('.nc-dl-root');
        // The hidden input cannot carry these: the group does (the name is set by the mixin).
        me.dualRoot.set({ 'aria-required': me.allowBlank ? undefined : 'true' });
        me.initDual();
    },

    getDualRoot: function () {
        return this.dualRoot;
    },

    getDualFieldLabel: function () {
        return Ext.util.Format.stripTags(this.fieldLabel || '');
    },

    setFieldLabel: function (label) {
        this.callParent([label]);
        this.syncDualNames();
    },

    markInvalid: function (errors) {
        this.callParent([errors]);

        if (this.dualRoot) {
            this.dualRoot.set({ 'aria-invalid': 'true' });
        }
    },

    clearInvalid: function () {
        this.callParent();

        if (this.dualRoot) {
            this.dualRoot.set({ 'aria-invalid': undefined });
        }
    },

    isDualDisabled: function () {
        return !!this.disabled;
    },

    isDualReadOnly: function () {
        return !!this.readOnly;
    },

    getValue: function () {
        return this.getDualValue();
    },

    setValue: function (value) {
        var me = this;

        me.value = me.applyDualValue(value);
        me.checkChange();

        return me;
    },

    getSubmitValue: function () {
        return this.getDualValue();
    },

    /**
     * Gets what a form submit sends: the name with the array of values (the name is sent once for
     * each value).
     * @return {Object} The parameters, or `null` for a disabled field.
     */
    getSubmitData: function () {
        var me = this,
            data = null;

        if (!me.disabled && me.submitValue) {
            data = {};
            data[me.getName()] = me.getDualValue();
        }

        return data;
    },

    isEqual: function (value1, value2) {
        return NC.duallist.SelectionManager.isEqual(value1, value2);
    },

    getErrors: function () {
        var me = this,
            errors = me.callParent(arguments);

        if (!me.allowBlank && !me.getDualValue().length) {
            errors.push(me.blankText);
        }

        return errors;
    },

    onDisable: function () {
        this.callParent();
        this.refreshDualState();
    },

    onEnable: function () {
        this.callParent();
        this.refreshDualState();
    },

    setReadOnly: function (readOnly) {
        this.callParent([readOnly]);
        this.refreshDualState();
    },

    privates: {
        // The item that is in the Tab order, so a form can focus the field.
        getFocusEl: function () {
            var root = this.dualRoot,
                item = root && root.down('.nc-dl-item[tabindex="0"]');

            return item || this.callParent();
        }
    },

    doDestroy: function () {
        var me = this;

        me.destroyDual();
        me.callParent();

        // After the parent: nothing draws from the store any more.
        me.releaseDualStore();
    }
});
