/**
 * A field for the Modern toolkit with two lists: the items that are available and the items that
 * are selected. The user moves items between them with buttons, the keyboard, a double-click or
 * dragging, and can search each list, put the selected ones in order and limit how many there can
 * be.
 *
 *     Ext.create('NC.duallist.DualList', {
 *         renderTo: Ext.getBody(),
 *         label: 'Permissions',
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
 * {@link NC.duallist.DualListMixin} and are the same in the Classic toolkit; this class only
 * provides the Modern field plumbing.
 */
Ext.define('NC.duallist.DualList', {
    extend: 'Ext.field.Field',
    xtype: 'nc-duallist',

    mixins: [
        'NC.duallist.DualListMixin'
    ],

    requires: [
        'NC.duallist.SelectionManager',
        'Ext.util.Format'
    ],

    cls: 'nc-duallist',

    ariaRole: 'group',
    ariaEl: 'dualElement',
    focusEl: 'dualElement',

    config: {
        /**
         * @cfg {Boolean} readOnly
         * `true` to show the selection but not let the user change it.
         */
        readOnly: false
    },

    getBodyTemplate: function () {
        return [{
            reference: 'dualElement',
            cls: 'nc-dl-root'
        }];
    },

    initialize: function () {
        var me = this;

        me.callParent();

        me.initDual();
    },

    getDualRoot: function () {
        return this.dualElement;
    },

    isDualDisabled: function () {
        return !!this.getDisabled();
    },

    isDualReadOnly: function () {
        return !!this.getReadOnly();
    },

    getDualFieldLabel: function () {
        return Ext.util.Format.stripTags(this.getLabel() || '');
    },

    updateLabel: function (label, oldLabel) {
        this.callParent([label, oldLabel]);
        this.syncDualNames();
    },

    // A value is an array of values; one that is the same as the current one is not a change.
    applyValue: function (value, oldValue) {
        var sm = NC.duallist.SelectionManager,
            normalized = sm.normalize(value);

        if (sm.isEqual(normalized, oldValue)) {
            return undefined;
        }

        return this.callParent([normalized, oldValue]);
    },

    updateValue: function (value, oldValue) {
        this.applyDualValue(value);
        this.callParent([value, oldValue]);
    },

    isEqual: function (value1, value2) {
        return NC.duallist.SelectionManager.isEqual(value1, value2);
    },

    // A required field needs at least one item (an empty array is not "empty" for the framework).
    doValidate: function (value, errors, skipLazy) {
        var me = this;

        me.callParent([value, errors, skipLazy]);

        if (me.getRequired() && !Ext.Array.from(value).length) {
            errors.push(me.getRequiredMessage());
        }
    },

    updateReadOnly: function () {
        this.refreshDualState();
    },

    updateDisabled: function (disabled, oldDisabled) {
        this.callParent([disabled, oldDisabled]);
        this.refreshDualState();
    },

    focus: function () {
        var item = this.dualElement && this.dualElement.down('.nc-dl-item[tabindex="0"]');

        if (item) {
            item.focus();
        }

        return this;
    },

    doDestroy: function () {
        var me = this;

        me.destroyDual();
        me.callParent();

        // After the parent: nothing draws from the store any more.
        me.releaseDualStore();
    }
});
