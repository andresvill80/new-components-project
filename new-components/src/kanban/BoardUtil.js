/**
 * Pure helpers of the Kanban board: the columns, the order of the cards of a column, the plan of a
 * move, the WIP limit and the dates. No DOM and no components, so both toolkits get the same
 * result and the logic can be used on its own.
 *
 * A card belongs to a column by the value of its `statusField` and has a place in it by the value
 * of its `orderField`. {@link #planMove} says which cards change and to what, and never changes a
 * record itself.
 */
Ext.define('NC.kanban.BoardUtil', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.String'
    ],

    /**
     * Gets the columns as the board uses them.
     * @param {Object[]/String[]} columns Each one `{ value, title, wipLimit, cls, collapsed, done }`,
     * or just the value.
     * @return {Object[]} `title` is the value when there is none, `wipLimit` a number or `null`.
     */
    normalizeColumns: function (columns) {
        return Ext.Array.map(Ext.Array.from(columns), function (column) {
            var item = Ext.isObject(column) ? column : { value: column },
                limit = parseInt(item.wipLimit, 10);

            return {
                value: item.value,
                title: Ext.isEmpty(item.title) ? String(item.value) : String(item.title),
                wipLimit: limit > 0 ? limit : null,
                cls: item.cls || null,
                collapsed: item.collapsed === true,
                done: item.done === true
            };
        });
    },

    /**
     * Gets the records of a column in the order of their place. A card with no place goes after the
     * ones that have one, and cards with the same place keep the order they have in `records`.
     * @param {Ext.data.Model[]} records Every card.
     * @param {Object} fields `{ status, order }`: the names of the fields.
     * @param {Object} value The value of the column.
     * @return {Ext.data.Model[]}
     */
    getColumnCards: function (records, fields, value) {
        var list = [];

        Ext.Array.each(records, function (record, index) {
            var order = parseFloat(record.get(fields.order));

            if (record.get(fields.status) === value) {
                list.push({ record: record, index: index, order: isNaN(order) ? Infinity : order });
            }
        });

        list.sort(function (a, b) {
            if (a.order === b.order) {
                return a.index - b.index;
            }

            return a.order < b.order ? -1 : 1;
        });

        return Ext.Array.pluck(list, 'record');
    },

    /**
     * Works out what a move changes, without changing anything. The destination column is
     * renumbered 1, 2, 3... with the card in its new place, and so is the column the card left
     * when it is another one.
     *
     * @param {Ext.data.Model[]} records Every card.
     * @param {Object} fields `{ status, order }`: the names of the fields.
     * @param {Ext.data.Model} record The card that moves.
     * @param {Object} toStatus The value of the destination column.
     * @param {Number} [index] The place in the destination column once the card is in it (0 is the
     * top). It is the place among the other cards of the column. The end if omitted.
     * @return {Object} `{ from, to, index, changes }`. `index` is the place the card ends up in;
     * `changes` is a list of `{ record, values }` (the values to `set`), empty when nothing changes.
     */
    planMove: function (records, fields, record, toStatus, index) {
        var me = this,
            from = record.get(fields.status),
            changes = [],
            target = Ext.Array.filter(me.getColumnCards(records, fields, toStatus), function (card) {
                return card !== record;
            }),
            place = Ext.isNumber(index) ? Math.max(0, Math.min(index, target.length)) : target.length;

        function renumber(cards) {
            Ext.Array.each(cards, function (card, i) {
                var values = {};

                if (card === record) {
                    if (from !== toStatus) {
                        values[fields.status] = toStatus;
                    }
                }

                if (card.get(fields.order) !== i + 1) {
                    values[fields.order] = i + 1;
                }

                if (!Ext.Object.isEmpty(values)) {
                    changes.push({ record: card, values: values });
                }
            });
        }

        target.splice(place, 0, record);
        renumber(target);

        if (from !== toStatus) {
            renumber(Ext.Array.filter(me.getColumnCards(records, fields, from), function (card) {
                return card !== record;
            }));
        }

        return { from: from, to: toStatus, index: place, changes: changes };
    },

    /**
     * Tells how full a column is.
     * @param {Number} count Cards in the column.
     * @param {Number} limit The WIP limit, or a falsy value for none.
     * @return {String} `'none'` (no limit), `'ok'`, `'full'` (at the limit) or `'over'`.
     */
    getWipState: function (count, limit) {
        if (!limit) {
            return 'none';
        }

        if (count > limit) {
            return 'over';
        }

        return count === limit ? 'full' : 'ok';
    },

    /**
     * Tells whether a card may enter a column.
     * @param {Number} count Cards in the destination column, not counting the card.
     * @param {Number} limit The WIP limit, or a falsy value for none.
     * @param {Boolean} enforce `true` to block what would go past the limit.
     * @param {Boolean} sameColumn `true` when the card is already in the column (it is not added).
     * @return {Boolean}
     */
    canEnter: function (count, limit, enforce, sameColumn) {
        return !enforce || !limit || sameColumn || count < limit;
    },

    /**
     * Gets the place a card dropped at a height would take.
     * @param {Object[]} boxes `{ top, height }` of each card of the column in order, not counting
     * the card that is dragged.
     * @param {Number} y The height of the pointer, in the same units as `top`.
     * @return {Number} The place: before the first card whose middle is under the pointer.
     */
    getDropIndex: function (boxes, y) {
        var index = boxes.length;

        Ext.Array.each(boxes, function (box, i) {
            if (y < box.top + box.height / 2) {
                index = i;

                return false;
            }
        });

        return index;
    },

    /**
     * Reads a date that may be a `Date`, a `'Y-m-d'` text or an ISO text.
     * @param {Date/String} value
     * @return {Date} `null` if there is none or it cannot be read.
     */
    toDate: function (value) {
        var date = null;

        if (Ext.isDate(value)) {
            date = value;
        }
        else if (Ext.isString(value) && value) {
            date = Ext.Date.parse(value, 'Y-m-d') || Ext.Date.parse(value, 'c') || null;
        }

        return date && !isNaN(date.getTime()) ? date : null;
    },

    /**
     * Tells whether a due date is before today.
     * @param {Date} date
     * @param {Date} [now] Defaults to the current time.
     * @return {Boolean}
     */
    isOverdue: function (date, now) {
        return !!date && Ext.Date.clearTime(date, true) < Ext.Date.clearTime(now || new Date(), true);
    },

    /**
     * Makes a text usable as part of a CSS class name.
     * @param {Object} value
     * @return {String}
     */
    toClassName: function (value) {
        return Ext.String.trim(String(Ext.valueFrom(value, ''))).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    }
});
