/**
 * Shared behavior of {@link NC.avatar.AvatarGroup} for both toolkits: the configs, the
 * `avatars` / `store` handling, the split between visible avatars and the "+N" bubble, the
 * keyboard path and the events. It is a mixin because the group extends each toolkit's own
 * container class.
 *
 * The toolkit class must:
 *
 * - call {@link #initAvatarGroup} at the end of `initComponent` (Classic) or `initialize`
 *   (Modern), and {@link #destroyAvatarGroup} from `doDestroy`;
 * - call {@link #initAvatarGroupDom} once its element exists (`afterRender` in Classic, right
 *   after `initAvatarGroup` in Modern);
 * - implement {@link #getAvatarGroupRoot}.
 *
 * When the people change, the avatars that are already there are updated in place (a picture
 * that did not change is not loaded again); they are only created again when the number of
 * avatars or the "+N" bubble appears or goes away.
 */
Ext.define('NC.avatar.AvatarGroupMixin', {
    mixinId: 'avatargroup',

    requires: [
        'NC.avatar.Avatar',
        'Ext.data.StoreManager'
    ],

    /**
     * @event avatarselect
     * Fires when one of the visible avatars is activated.
     * @param {NC.avatar.AvatarGroup} group This group.
     * @param {Object/Ext.data.Model} data The entry of the avatar: the object from
     * {@link #cfg-avatars}, or the record when the group uses a {@link #cfg-store}.
     */

    /**
     * @event overflowselect
     * Fires when the "+N" bubble is activated.
     * @param {NC.avatar.AvatarGroup} group This group.
     * @param {Array} hiddenItems The entries that are not visible (objects or records).
     */

    /**
     * @property {String} overflowLabel
     * Accessible label of the "+N" bubble; `{0}` is the number of hidden avatars. Override
     * for other languages.
     */
    overflowLabel: '{0} more',

    config: {
        /**
         * @cfg {Object[]} avatars
         * The people to show: objects with `name`, `src`, `status`, and optionally `initials`
         * and `colorIndex`. Ignored when a {@link #cfg-store} is set.
         * Named `avatars` because `data` is the template data config of `Ext.Component`.
         */
        avatars: null,

        /**
         * @cfg {String/Ext.data.Store} store
         * A store (or store id) whose records have the same fields as {@link #cfg-avatars}.
         */
        store: null,

        /**
         * @cfg {Number} max
         * How many avatars are shown before the rest collapse into a "+N" bubble.
         */
        max: 4,

        /**
         * @cfg {String/Number} avatarSize
         * Size of every avatar, see {@link NC.avatar.Avatar#cfg-avatarSize}.
         */
        avatarSize: 'medium',

        /**
         * @cfg {String} shape
         * Shape of every avatar, see {@link NC.avatar.Avatar#cfg-shape}.
         */
        shape: 'circle',

        /**
         * @cfg {Boolean} overlap
         * `true` to overlap the avatars.
         */
        overlap: true,

        /**
         * @cfg {Boolean} selectable
         * `true` to make the avatars and the "+N" bubble focusable and to fire
         * {@link #event-avatarselect} and {@link #event-overflowselect}. With `false` the group
         * only displays the people. The left and right arrow keys, Home and End move between
         * the avatars, and the group is one stop in the Tab order.
         */
        selectable: true,

        /**
         * @cfg {String} accessibleLabel
         * Accessible name of the group (`aria-label`), for example "Project members".
         */
        accessibleLabel: null
    },

    applyStore: function (store) {
        return store ? Ext.data.StoreManager.lookup(store) : null;
    },

    applyMax: function (max) {
        return Ext.isNumeric(max) ? Math.max(1, Math.floor(+max)) : 4;
    },

    updateAvatars: function () {
        this.refreshAvatarGroup();
    },

    updateStore: function (store) {
        var me = this;

        Ext.destroy(me.avatarStoreListeners);
        me.avatarStoreListeners = null;

        if (store) {
            me.avatarStoreListeners = store.on({
                datachanged: 'refreshAvatarGroup',
                update: 'refreshAvatarGroup',
                scope: me,
                destroyable: true
            });
        }

        me.refreshAvatarGroup();
    },

    updateMax: function () {
        this.refreshAvatarGroup();
    },

    updateAvatarSize: function () {
        this.refreshAvatarGroup();
    },

    updateShape: function () {
        this.refreshAvatarGroup();
    },

    updateSelectable: function () {
        this.refreshAvatarGroup();
    },

    updateAccessibleLabel: function () {
        this.syncAvatarGroupAria();
    },

    updateOverlap: function (overlap) {
        var me = this;

        if (me.avatarGroupReady) {
            me[overlap ? 'addCls' : 'removeCls']('nc-avatargroup-overlap');
        }
    },

    /**
     * Gets how many avatars are visible (without the "+N" bubble).
     * @return {Number}
     */
    getVisibleCount: function () {
        return Math.min(this.getAvatarEntries().length, this.getMax());
    },

    /**
     * Call at the end of `initComponent` / `initialize`.
     * @protected
     */
    initAvatarGroup: function () {
        var me = this;

        me.avatarGroupReady = true;
        me.updateOverlap(me.getOverlap());
        me.refreshAvatarGroup();
    },

    /**
     * Call once the group's element exists: sets the ARIA attributes and listens to the keys.
     * @protected
     */
    initAvatarGroupDom: function () {
        var me = this;

        me.avatarGroupDomReady = true;
        me.mon(me.getAvatarGroupRoot(), {
            keydown: 'onAvatarGroupKeyDown',
            focusin: 'onAvatarGroupFocusIn',
            scope: me
        });
        me.syncAvatarGroupAria();
    },

    /**
     * Call from `doDestroy`, before the parent.
     * @protected
     */
    destroyAvatarGroup: function () {
        var me = this;

        me.avatarGroupReady = me.avatarGroupDomReady = false;
        me.avatarItems = null;
        me.avatarStoreListeners = Ext.destroy(me.avatarStoreListeners);
    },

    /**
     * Gets the element that receives the ARIA attributes and the keyboard events: the
     * component's own element.
     * @return {Ext.dom.Element}
     * @abstract
     * @protected
     */
    getAvatarGroupRoot: Ext.emptyFn,

    /**
     * Normalizes the people of the group to plain entries, from the store when there is one.
     * `source` is the original object or record.
     * @return {Object[]}
     * @private
     */
    getAvatarEntries: function () {
        var store = this.getStore(),
            entries = [];

        if (store) {
            store.each(function (record) {
                entries.push({
                    name: record.get('name'),
                    src: record.get('src'),
                    status: record.get('status'),
                    initials: record.get('initials'),
                    colorIndex: record.get('colorIndex'),
                    source: record
                });
            });
        }
        else {
            Ext.Array.each(this.getAvatars(), function (item) {
                entries.push(Ext.apply({ source: item }, item));
            });
        }

        return entries;
    },

    /**
     * Brings the avatars up to date with the current configs. The avatars that exist are
     * updated in place when the group keeps the same number of avatars and the same bubble.
     * @protected
     */
    refreshAvatarGroup: function () {
        var me = this,
            entries, max, hidden, hiddenNames, plans, items, same;

        if (!me.avatarGroupReady || me.isDestroying || me.destroying || me.destroyed) {
            return;
        }

        entries = me.getAvatarEntries();
        max = me.getMax();
        hidden = Ext.Array.slice(entries, max);
        hiddenNames = '';
        plans = [];

        Ext.Array.each(Ext.Array.slice(entries, 0, max), function (entry) {
            plans.push({ kind: 'person', entry: entry, values: me.getPersonValues(entry) });
        });

        if (hidden.length) {
            Ext.Array.each(hidden, function (entry) {
                if (entry.name) {
                    hiddenNames += (hiddenNames ? '\n' : '') + entry.name;
                }
            });
            plans.push({
                kind: 'overflow',
                hidden: hidden,
                values: me.getOverflowValues(hidden, hiddenNames)
            });
        }

        items = me.avatarItems;
        same = !!items && items.length === plans.length;

        if (same) {
            Ext.Array.each(plans, function (plan, i) {
                same = same && items[i].avatarKind === plan.kind;
            });
        }

        if (same) {
            Ext.Array.each(plans, function (plan, i) {
                me.updateAvatarItem(items[i], plan);
            });
        }
        else {
            // The arguments mean "destroy the avatars" in both toolkits.
            me.removeAll(true, true);
            items = [];
            Ext.Array.each(plans, function (plan) {
                items.push(me.createAvatarConfig(plan));
            });
            me.avatarItems = Ext.Array.from(me.add(items));
        }

        me.syncAvatarTabStops();
    },

    /**
     * The configs of the avatar of a person.
     * @private
     */
    getPersonValues: function (entry) {
        var me = this;

        return {
            name: Ext.valueFrom(entry.name, ''),
            src: Ext.valueFrom(entry.src, null),
            status: Ext.valueFrom(entry.status, null),
            initials: Ext.valueFrom(entry.initials, null),
            colorIndex: Ext.valueFrom(entry.colorIndex, null),
            avatarSize: me.getAvatarSize(),
            shape: me.getShape(),
            selectable: me.getSelectable()
        };
    },

    /**
     * The configs of the "+N" bubble.
     * @private
     */
    getOverflowValues: function (hidden, hiddenNames) {
        var me = this;

        return {
            initials: '+' + hidden.length,
            accessibleLabel: Ext.String.format(me.overflowLabel, hidden.length),
            tipText: hiddenNames,
            avatarSize: me.getAvatarSize(),
            shape: me.getShape(),
            selectable: me.getSelectable()
        };
    },

    createAvatarConfig: function (plan) {
        var me = this,
            overflow = plan.kind === 'overflow';

        var config = Ext.apply({
            xtype: 'nc-avatar',
            avatarKind: plan.kind,
            avatarEntry: plan.entry,
            overflowEntries: plan.hidden,
            listeners: {
                select: overflow ? 'onGroupOverflowSelect' : 'onGroupAvatarSelect',
                scope: me
            }
        }, plan.values);

        if (overflow) {
            config.cls = 'nc-avatar-overflow';
        }

        return config;
    },

    /**
     * Updates an avatar the group already has.
     * @private
     */
    updateAvatarItem: function (item, plan) {
        item.avatarEntry = plan.entry;
        item.overflowEntries = plan.hidden;
        item.setConfig(plan.values);
    },

    /**
     * Makes one avatar the tab stop of the group (the others get `tabindex="-1"`).
     * @private
     */
    syncAvatarTabStops: function () {
        var me = this,
            items = me.avatarItems || [];

        me.avatarActive = Math.max(0, Math.min(me.avatarActive || 0, items.length - 1));

        Ext.Array.each(items, function (item, i) {
            var tab = i === me.avatarActive ? 0 : -1;

            if (item.avatarTabIndex !== tab) {
                item.avatarTabIndex = tab;
                item.refreshAvatar();
            }
        });
    },

    syncAvatarGroupAria: function () {
        var me = this;

        if (me.avatarGroupDomReady && !me.destroyed) {
            // `undefined` removes the attribute.
            me.getAvatarGroupRoot().set({
                role: 'group',
                'aria-label': me.getAccessibleLabel() || undefined
            });
        }
    },

    /**
     * Gets the position of the avatar that holds an element (-1 when none does).
     * @private
     */
    indexOfAvatarEl: function (dom) {
        var found = -1;

        Ext.Array.each(this.avatarItems || [], function (item, i) {
            if (item.getAvatarRoot().contains(dom)) {
                found = i;

                return false;
            }
        });

        return found;
    },

    onAvatarGroupFocusIn: function (e) {
        var me = this,
            index = me.indexOfAvatarEl(e.getTarget());

        if (index !== -1 && index !== me.avatarActive) {
            me.avatarActive = index;
            me.syncAvatarTabStops();
        }
    },

    onAvatarGroupKeyDown: function (e) {
        var me = this,
            items = me.avatarItems || [],
            key = e.getKey(),
            index = me.indexOfAvatarEl(e.getTarget()),
            rtl = me.getAvatarGroupRoot().getStyle('direction') === 'rtl',
            step = 0,
            next;

        if (index === -1) {
            return;
        }

        if (key === e.RIGHT) {
            step = rtl ? -1 : 1;
        }
        else if (key === e.LEFT) {
            step = rtl ? 1 : -1;
        }
        else if (key === e.HOME) {
            next = 0;
        }
        else if (key === e.END) {
            next = items.length - 1;
        }
        else {
            return;
        }

        if (step) {
            next = index + step;
        }

        e.stopEvent();

        // Disabled avatars cannot take the focus: skip them.
        while (next >= 0 && next < items.length && items[next].isDisabled()) {
            next += step || (key === e.HOME ? 1 : -1);
        }

        if (next >= 0 && next < items.length && next !== index) {
            me.avatarActive = next;
            me.syncAvatarTabStops();
            items[next].getAvatarRoot().focus();
        }
    },

    onGroupAvatarSelect: function (avatar) {
        this.fireEvent('avatarselect', this, avatar.avatarEntry.source);
    },

    onGroupOverflowSelect: function (avatar) {
        var hidden = [];

        Ext.Array.each(avatar.overflowEntries, function (entry) {
            hidden.push(entry.source);
        });

        this.fireEvent('overflowselect', this, hidden);
    }
});
