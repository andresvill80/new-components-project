/**
 * Shared base of {@link NC.timeline.Timeline} for both toolkits: a vertical line of events with
 * a marker each, drawn from the records of a store. It holds every config, the grouping and the
 * dates, the selection and the keyboard, and the refresh of the relative dates. The toolkit
 * classes only say which element is the root.
 *
 * The whole timeline is drawn from an `Ext.XTemplate`, so both toolkits render the same markup:
 *
 *     .nc-tl-groups (ol)
 *       li.nc-tl-group
 *         h3.nc-tl-grouptitle          only with `groupBy`
 *         ol.nc-tl-items
 *           li.nc-tl-item              + nc-timeline-status-<status>, nc-tl-selected, nc-tl-odd
 *             span.nc-tl-marker        the dot, or the icon
 *             div.nc-tl-card           the content: the default one, or `itemTpl`
 *
 * Toolkit classes must set `timelineReady = true` once the component can take CSS classes
 * (`initComponent` in Classic, `initialize` in Modern) and `timelineDomReady = true` once the root
 * element exists, calling {@link #initTimelineEvents} and {@link #refreshTimeline}, and implement
 * {@link #getTimelineRoot}.
 *
 * @abstract
 */
Ext.define('NC.timeline.TimelineBase', {
    extend: 'Ext.Component',

    requires: [
        'NC.timeline.TimelineUtil',
        'Ext.Date',
        'Ext.String',
        'Ext.TaskManager',
        'Ext.XTemplate',
        'Ext.data.StoreManager'
    ],

    baseCls: 'nc-timeline',

    /**
     * @event itemselect
     * Fires when the user picks an item (pointer, or Enter / Space). Only possible when
     * {@link #cfg-selectable} is `true`.
     * @param {NC.timeline.Timeline} timeline This timeline.
     * @param {Ext.data.Model} record The record of the item.
     */

    /**
     * @property {Object} statusLabels
     * Accessible text of each status (it is read, not shown). A status that is not here has no
     * text. Override for other languages.
     */
    statusLabels: {
        success: 'Completed',
        warning: 'Warning',
        error: 'Error',
        info: 'Information'
    },

    config: {
        /**
         * @cfg {Ext.data.Store} store
         * The store with the events, in the order they are shown (sort it by date). A store
         * configuration or a `storeId` also work.
         */
        store: null,

        /**
         * @cfg {String} dateField
         * Field of the record with the date of the event (a Date, or text, see
         * {@link NC.timeline.TimelineUtil#toDate}).
         */
        dateField: 'date',

        /**
         * @cfg {String} titleField
         * Field of the record with the title.
         */
        titleField: 'title',

        /**
         * @cfg {String} textField
         * Field of the record with the text.
         */
        textField: 'text',

        /**
         * @cfg {String} iconField
         * Field of the record with the CSS class of an icon for the marker, such as
         * `'x-fa fa-check'`.
         */
        iconField: 'icon',

        /**
         * @cfg {String} statusField
         * Field of the record with the status: the item gets the class
         * `nc-timeline-status-<status>` (`success`, `warning`, `error` and `info` have a color).
         */
        statusField: 'status',

        /**
         * @cfg {String} personField
         * Field of the record with the name of a person: the item shows an avatar with the
         * initials of the name, in a color that is always the same for that name.
         */
        personField: 'person',

        /**
         * @cfg {String} dateFormat
         * `Ext.Date` format of a date that is not shown as relative, and of the tooltip of one
         * that is.
         */
        dateFormat: 'M j, Y H:i',

        /**
         * @cfg {Boolean} relativeDates
         * `true` to show the dates of the last 7 days as "3 hours ago". They are brought up to
         * date every minute.
         */
        relativeDates: true,

        /**
         * @cfg {String} groupBy
         * `'day'` or `'month'` to put a title ("Today", "March 2026") over each group of
         * consecutive items of the same day or month; `null` for no titles.
         */
        groupBy: null,

        /**
         * @cfg {String} align
         * `'left'` (the line is on the left) or `'alternate'` (the line is in the middle and the
         * items go to one side and the other). A timeline narrower than `narrowWidth` is always
         * `'left'`.
         */
        align: 'left',

        /**
         * @cfg {String/String[]/Ext.XTemplate} itemTpl
         * A template for the content of an item, instead of the default one. It gets the data of
         * the record and, with the names of the fields above, `title`, `text`, `person`,
         * `status`, `dateText` (relative or formatted), `exactText` (formatted), `isoDate`,
         * `initials` and `index`. Encode the text with `{title:htmlEncode}`.
         */
        itemTpl: null,

        /**
         * @cfg {String} emptyText
         * Text shown when the store has no records (plain text, it is encoded).
         */
        emptyText: 'Nothing to show',

        /**
         * @cfg {Boolean} selectable
         * `true` to let the user pick an item, with the pointer or the keyboard. The items are
         * then in the Tab order.
         */
        selectable: true,

        /**
         * @cfg {Number} narrowWidth
         * Below this width (in pixels) the alternate layout is the left one.
         */
        narrowWidth: 480,

        /**
         * @cfg {Number} refreshInterval
         * Milliseconds between the updates of the dates (and groups) that depend on the time.
         */
        refreshInterval: 60000,

        /**
         * @cfg {String} accessibleLabel
         * Name of the timeline for screen readers (it becomes a labelled region). Without it the
         * timeline is an unnamed list.
         */
        accessibleLabel: null
    },

    updateAccessibleLabel: function () {
        this.syncTimelineLabel();
    },

    applyStore: function (store) {
        var found = store ? Ext.data.StoreManager.lookup(store) : null;

        // A store made from a configuration belongs to the timeline; one that was passed in (or
        // found by its `storeId`) belongs to whoever made it. Taken over by updateStore.
        this.newOwnedTimelineStore = found && !store.isStore && !Ext.isString(store) ? found : null;

        return found;
    },

    applyGroupBy: function (groupBy) {
        return groupBy === 'day' || groupBy === 'month' ? groupBy : null;
    },

    applyAlign: function (align) {
        return align === 'alternate' ? 'alternate' : 'left';
    },

    applyItemTpl: function (tpl) {
        if (!tpl) {
            return null;
        }

        return tpl.isTemplate ? tpl : new Ext.XTemplate(tpl);
    },

    applyNarrowWidth: function (width) {
        return Ext.isNumeric(width) ? +width : 480;
    },

    applyRefreshInterval: function (interval) {
        return Ext.isNumeric(interval) && +interval >= 1000 ? +interval : 60000;
    },

    updateStore: function (store, oldStore) {
        var me = this,
            owned = me.ownedTimelineStore;

        Ext.destroy(me.timelineStoreListeners);
        me.timelineStoreListeners = null;

        me.ownedTimelineStore = me.newOwnedTimelineStore;
        me.newOwnedTimelineStore = null;

        // The selection belongs to the old store.
        me.selectedRecord = null;

        // The store that the timeline made and now replaces goes away with its listeners.
        if (oldStore && oldStore === owned && !oldStore.destroyed) {
            oldStore.destroy();
        }

        if (store) {
            me.timelineStoreListeners = store.on({
                datachanged: 'onTimelineStoreChange',
                update: 'onTimelineStoreChange',
                refresh: 'onTimelineStoreChange',
                scope: me,
                destroyable: true
            });
        }

        me.refreshTimeline();
    },

    updateDateField: function () {
        this.refreshTimeline();
    },

    updateTitleField: function () {
        this.refreshTimeline();
    },

    updateTextField: function () {
        this.refreshTimeline();
    },

    updateIconField: function () {
        this.refreshTimeline();
    },

    updateStatusField: function () {
        this.refreshTimeline();
    },

    updatePersonField: function () {
        this.refreshTimeline();
    },

    updateDateFormat: function () {
        this.refreshTimeline();
    },

    updateRelativeDates: function () {
        this.refreshTimeline();
    },

    updateGroupBy: function () {
        this.refreshTimeline();
    },

    updateAlign: function () {
        this.refreshTimeline();
    },

    updateItemTpl: function () {
        this.refreshTimeline();
    },

    updateEmptyText: function () {
        this.refreshTimeline();
    },

    updateSelectable: function () {
        this.refreshTimeline();
    },

    updateNarrowWidth: function () {
        this.refreshTimeline();
    },

    updateRefreshInterval: function () {
        // A new interval: the task starts again.
        if (this.timelineDomReady) {
            this.startTimelineTask();
        }
    },

    /**
     * Gets the record that is selected.
     * @return {Ext.data.Model} The record, or `null` when there is none (or it left the store).
     */
    getSelection: function () {
        var me = this,
            store = me.getStore(),
            record = me.selectedRecord;

        return record && store && store.indexOf(record) !== -1 ? record : null;
    },

    /**
     * Selects the item of a record (this does not fire `itemselect`: only the user does).
     * @param {Ext.data.Model} record The record, or `null` to clear the selection.
     */
    setSelection: function (record) {
        var me = this,
            store = me.getStore(),
            index = record && store ? store.indexOf(record) : -1;

        me.selectedRecord = index === -1 ? null : record;

        if (index !== -1) {
            me.focusIndex = index;
        }

        me.showTimelineSelection();
    },

    /**
     * Draws the timeline again from the store and the configs. Nothing changes in the DOM when
     * the markup is the same as before.
     * @protected
     */
    refreshTimeline: function () {
        var me = this,
            root, html, hadFocus, target;

        if (!me.timelineReady || !me.timelineDomReady || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        root = me.getTimelineRoot();
        html = me.getTimelineTpl().apply(me.getTimelineData());

        root.removeCls(['nc-timeline-left', 'nc-timeline-alternate']);
        root.addCls('nc-timeline-' + me.getAlign());
        root[me.getGroupBy() ? 'addCls' : 'removeCls']('nc-timeline-grouped');
        me.checkNarrow(root.getWidth());
        me.syncTimelineLabel();

        if (html !== me.renderedHtml) {
            hadFocus = root.contains(Ext.Element.getActiveElement());

            if (hadFocus) {
                // The focused element is about to be replaced. Focus the root meanwhile, so the
                // focus does not go to the page.
                me.focusElement(root);
            }

            root.setHtml(html);
            me.renderedHtml = html;

            if (hadFocus) {
                target = root.down('.nc-tl-item[tabindex="0"]');

                if (target) {
                    me.focusElement(target);
                }
            }
        }
    },

    /**
     * Shows the selection that changed (the selected item, `aria-current` and the item in the
     * Tab order) without drawing the whole timeline again: with many items that is slow, and it
     * would drop any text the user has selected.
     * @protected
     */
    showTimelineSelection: function () {
        var me = this,
            store = me.getStore(),
            selected = me.getSelection(),
            index = selected && store ? store.indexOf(selected) : -1,
            root, old, item, tab;

        if (!me.timelineReady || !me.timelineDomReady || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        root = me.getTimelineRoot();
        old = root.down('.nc-tl-selected');
        item = index === -1 ? null : root.down('.nc-tl-item[data-index="' + index + '"]');

        // The item is not drawn (the store has just changed): draw everything.
        if (index !== -1 && !item) {
            me.refreshTimeline();

            return;
        }

        if (old) {
            old.removeCls('nc-tl-selected');
            // `undefined` removes the attribute.
            old.set({ 'aria-current': undefined });
        }

        if (item) {
            item.addCls('nc-tl-selected');
            item.set({ 'aria-current': 'true' });

            if (me.getSelectable()) {
                tab = root.down('.nc-tl-item[tabindex="0"]');

                if (tab && tab.dom !== item.dom) {
                    tab.set({ tabindex: '-1' });
                }

                item.set({ tabindex: '0' });
            }
        }

        // The DOM now shows what the markup says: the next draw finds nothing to change.
        me.renderedHtml = me.getTimelineTpl().apply(me.getTimelineData());
    },

    // Gives the root its role and name (a region) when there is an `accessibleLabel`.
    syncTimelineLabel: function () {
        var me = this,
            label = me.getAccessibleLabel(),
            root;

        if (!me.timelineReady || !me.timelineDomReady || me.isDestroying || me.destroying ||
                me.destroyed) {
            return;
        }

        root = me.getTimelineRoot();

        if (label) {
            root.set({ role: 'region', 'aria-label': label });
            me.labelRole = true;
        }
        else if (me.labelRole) {
            // `undefined` removes the attributes.
            root.set({ role: undefined, 'aria-label': undefined });
            me.labelRole = false;
        }
    },

    /**
     * Listens to the events of the timeline and starts the task that updates the dates. Call once
     * the DOM exists.
     * @protected
     */
    initTimelineEvents: function () {
        var me = this,
            root = me.getTimelineRoot();

        me.mon(root, {
            click: 'onTimelineClick',
            delegate: '.nc-tl-item',
            scope: me
        });
        me.mon(root, {
            keydown: 'onTimelineKeyDown',
            scope: me
        });

        me.on({
            resize: 'onTimelineResize',
            show: 'onTimelineShow',
            scope: me
        });

        me.startTimelineTask();
    },

    onTimelineResize: function (timeline, width) {
        var me = this,
            wasHidden = !me.timelineWidth;

        me.timelineWidth = width;
        me.checkNarrow(width);

        // It was hidden (width 0) and is shown now: the dates may be old.
        if (wasHidden && width > 0) {
            me.refreshTimeline();
        }
    },

    // The task does not run its updates while the timeline is hidden: bring the dates up to date.
    onTimelineShow: function () {
        this.refreshTimeline();
    },

    // A narrow timeline is the left one, whatever `align` says.
    checkNarrow: function (width) {
        var me = this;

        me.getTimelineRoot()[width > 0 && width < me.getNarrowWidth() ? 'addCls' : 'removeCls'](
            'nc-timeline-narrow');
    },

    onTimelineStoreChange: function () {
        var me = this;

        // A store fires several events for one change; the timeline is drawn once.
        if (!me.refreshTimer) {
            me.refreshTimer = Ext.defer(function () {
                me.refreshTimer = null;
                me.refreshTimeline();
            }, 10);
        }
    },

    onTimelineClick: function (e, target) {
        var me = this;

        if (me.getSelectable()) {
            me.pickItem(+Ext.fly(target).getAttribute('data-index'));
        }
    },

    // Arrows, Home and End move the focus between the items; Enter and Space pick one.
    onTimelineKeyDown: function (e, target) {
        var me = this,
            store = me.getStore(),
            item = me.getSelectable() && store ? Ext.fly(target).findParent('.nc-tl-item', 8) : null,
            index = item ? +Ext.fly(item).getAttribute('data-index') : -1,
            key = e.getKey(),
            last = store ? store.getCount() - 1 : -1;

        if (index < 0) {
            return;
        }

        if (key === e.DOWN) {
            me.moveFocus(Math.min(last, index + 1));
        }
        else if (key === e.UP) {
            me.moveFocus(Math.max(0, index - 1));
        }
        else if (key === e.HOME) {
            me.moveFocus(0);
        }
        else if (key === e.END) {
            me.moveFocus(last);
        }
        else if ((key === e.ENTER || key === e.SPACE) && target === item) {
            me.pickItem(index);
        }
        else {
            return;
        }

        e.stopEvent();
    },

    /**
     * The user picks an item.
     * @param {Number} index
     * @private
     */
    pickItem: function (index) {
        var me = this,
            store = me.getStore(),
            record = store && store.getAt(index);

        if (!record) {
            return;
        }

        me.selectedRecord = record;
        me.focusIndex = index;
        me.showTimelineSelection();

        // The keyboard needs the focus on the item.
        me.focusItem(index);
        me.fireEvent('itemselect', me, record);
    },

    /**
     * Gets the focus to an item, without drawing the timeline again.
     * @param {Number} index
     * @private
     */
    moveFocus: function (index) {
        var me = this,
            root = me.getTimelineRoot(),
            old = root.down('.nc-tl-item[tabindex="0"]');

        if (old) {
            Ext.fly(old).set({ tabindex: '-1' });
        }

        me.focusIndex = index;
        me.focusItem(index);
    },

    /**
     * @param {Number} index
     * @private
     */
    focusItem: function (index) {
        var item = this.getTimelineRoot().down('.nc-tl-item[data-index="' + index + '"]');

        if (item) {
            item.set({ tabindex: '0' });
            item.focus();
        }
    },

    /**
     * Starts the task that updates the dates and the groups (they depend on the time), and
     * stops the one that was running.
     * @private
     */
    startTimelineTask: function () {
        var me = this;

        me.stopTimelineTask();

        me.timelineTask = Ext.TaskManager.start({
            run: me.onTimelineTick,
            scope: me,
            interval: me.getRefreshInterval()
        });
    },

    stopTimelineTask: function () {
        var me = this;

        if (me.timelineTask) {
            Ext.TaskManager.stop(me.timelineTask);
            me.timelineTask = null;
        }
    },

    // Not while the timeline is hidden: the dates are brought up to date when it is shown.
    onTimelineTick: function () {
        var me = this;

        if (me.destroyed) {
            // Returning false stops the task.
            return false;
        }

        if (me.getTimelineRoot().isVisible(true)) {
            me.refreshTimeline();
        }
    },

    privates: {
        // The current date and time. A subclass can override it, for a clock that does not move.
        getNow: function () {
            // native: Ext JS has no factory for the current date
            return new Date();
        },

        // Focuses an element without letting the browser scroll to it.
        focusElement: function (el) {
            // native: Ext.dom.Element#focus has no option to prevent the scroll
            el.dom.focus({ preventScroll: true });
        },

        // What the markup needs for one record: the data of the record, and the values from the
        // fields that are mapped.
        getItemValues: function (record, index, now) {
            var me = this,
                util = NC.timeline.TimelineUtil,
                date = util.toDate(record.get(me.getDateField())),
                format = me.getDateFormat(),
                person = Ext.String.trim(me.getFieldText(record, me.getPersonField())),
                status = util.getStatusName(record.get(me.getStatusField())),
                personInfo = util.getPersonInfo(person),
                exact = date ? Ext.Date.format(date, format) : '',
                relative = date && me.getRelativeDates() ? util.getRelativeText(date, now) : null;

            return Ext.apply(Ext.apply({}, record.data), {
                index: index,
                title: me.getFieldText(record, me.getTitleField()),
                text: me.getFieldText(record, me.getTextField()),
                person: person,
                initials: personInfo.initials,
                colorIndex: personInfo.colorIndex,
                status: status,
                statusLabel: status ? Ext.valueFrom(me.statusLabels[status], '') : '',
                iconCls: util.getIconCls(record.get(me.getIconField())),
                dateText: relative || exact,
                exactText: exact,
                isoDate: date ? Ext.Date.format(date, 'c') : '',
                date: date,
                group: util.getGroup(date, me.getGroupBy(), now)
            });
        },

        getFieldText: function (record, field) {
            return String(Ext.valueFrom(record.get(field), ''));
        },

        // The groups of items for the template.
        getTimelineData: function () {
            var me = this,
                store = me.getStore(),
                records = store ? store.getRange() : [],
                now = me.getNow(),
                groupBy = me.getGroupBy(),
                selected = me.getSelection(),
                selectable = me.getSelectable(),
                tpl = me.getItemTpl() || me.getDefaultItemTpl(),
                focusIndex = selected ? Ext.Array.indexOf(records, selected) : -1,
                groups = [];

            if (me.focusIndex !== undefined) {
                focusIndex = me.focusIndex;
            }

            // The item in the Tab order exists.
            focusIndex = Math.max(0, Math.min(focusIndex, records.length - 1));

            Ext.Array.each(records, function (record, index) {
                var values = me.getItemValues(record, index, now),
                    group = groups[groups.length - 1],
                    cls = ['nc-tl-item', 'nc-timeline-status-' + (values.status || 'default')];

                if (!group || (groupBy && group.key !== values.group.key)) {
                    group = {
                        key: values.group.key,
                        label: values.group.label,
                        showTitle: !!groupBy,
                        items: []
                    };
                    groups.push(group);
                }

                if (index % 2) {
                    cls.push('nc-tl-odd');
                }

                if (record === selected) {
                    cls.push('nc-tl-selected');
                }

                if (selectable) {
                    cls.push('nc-tl-selectable');
                }

                group.items.push({
                    index: index,
                    cls: cls.join(' '),
                    iconCls: values.iconCls,
                    tabAttr: selectable ? ' tabindex="' + (index === focusIndex ? 0 : -1) + '"' : '',
                    currentAttr: record === selected ? ' aria-current="true"' : '',
                    content: tpl.apply(values)
                });
            });

            return {
                empty: !records.length,
                emptyText: me.getEmptyText(),
                groups: groups
            };
        },

        getTimelineTpl: function () {
            var proto = NC.timeline.TimelineBase.prototype;

            return proto.timelineTpl || (proto.timelineTpl = new Ext.XTemplate(
                '<tpl if="empty">',
                    '<div class="nc-tl-empty">{emptyText:htmlEncode}</div>',
                '<tpl else>',
                    '<ol class="nc-tl-groups">',
                        '<tpl for="groups">',
                            '<li class="nc-tl-group">',
                                '<tpl if="showTitle"><h3 class="nc-tl-grouptitle">{label:htmlEncode}</h3></tpl>',
                                '<ol class="nc-tl-items">',
                                    '<tpl for="items">',
                                        '<li class="{cls}" data-index="{index}"{tabAttr}{currentAttr}>',
                                            '<span class="nc-tl-marker" aria-hidden="true">',
                                                '<tpl if="iconCls"><span class="{iconCls}"></span></tpl>',
                                            '</span>',
                                            '<div class="nc-tl-card">{content}</div>',
                                        '</li>',
                                    '</tpl>',
                                '</ol>',
                            '</li>',
                        '</tpl>',
                    '</ol>',
                '</tpl>'
            ));
        },

        // The content of an item when there is no `itemTpl`. Everything that comes from a record
        // is encoded.
        getDefaultItemTpl: function () {
            var proto = NC.timeline.TimelineBase.prototype;

            return proto.defaultItemTpl || (proto.defaultItemTpl = new Ext.XTemplate(
                '<div class="nc-tl-head">',
                    '<tpl if="person">',
                        '<span class="nc-avatar nc-avatar-circle nc-avatar-small ',
                            'nc-avatar-color-{colorIndex}" aria-hidden="true">',
                            '<span class="nc-avatar-inner">',
                                '<span class="nc-avatar-initials">{initials:htmlEncode}</span>',
                            '</span>',
                        '</span>',
                    '</tpl>',
                    '<span class="nc-tl-heading">',
                        '<tpl if="title"><span class="nc-tl-title">{title:htmlEncode}</span></tpl>',
                        '<tpl if="person"><span class="nc-tl-person">{person:htmlEncode}</span></tpl>',
                    '</span>',
                    '<tpl if="statusLabel"><span class="nc-tl-sr">{statusLabel:htmlEncode}</span></tpl>',
                    '<tpl if="dateText">',
                        '<time class="nc-tl-date" datetime="{isoDate}" title="{exactText:htmlEncode}">',
                            '{dateText:htmlEncode}',
                        '</time>',
                    '</tpl>',
                '</div>',
                '<tpl if="text"><div class="nc-tl-text">{text:htmlEncode}</div></tpl>'
            ));
        }
    },

    doDestroy: function () {
        var me = this;

        me.timelineReady = me.timelineDomReady = false;
        me.stopTimelineTask();
        Ext.undefer(me.refreshTimer);
        Ext.destroy(me.timelineStoreListeners);
        me.timelineStoreListeners = null;
        me.callParent();

        // After the parent: nothing draws from the store any more.
        if (me.ownedTimelineStore && !me.ownedTimelineStore.destroyed) {
            me.ownedTimelineStore.destroy();
        }

        me.ownedTimelineStore = null;
    },

    /**
     * Gets the element that receives the markup: the component's own element.
     * @return {Ext.dom.Element}
     * @abstract
     * @protected
     */
    getTimelineRoot: Ext.emptyFn
});
