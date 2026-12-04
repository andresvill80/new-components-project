/**
 * Pure logic of {@link NC.duallist.DualList}: how values are added to the selection (with a
 * limit), removed, moved up and down, and dropped at a position. No DOM and no records, only
 * arrays of values, so both toolkits share it and it is easy to test. Values are compared as text,
 * so `1` and `'1'` are the same value; the original values are kept.
 *
 * None of the functions changes the arrays it gets.
 *
 *     var sm = NC.duallist.SelectionManager;
 *
 *     sm.add([1, 2], [3, 4, 5], 4);          // { selected: [1, 2, 3, 4], added: [3, 4], rejected: 1 }
 *     sm.reorder([1, 2, 3, 4], [3], 'up');   // [1, 3, 2, 4]
 *     sm.moveTo([1, 2, 3, 4], [1], 3);       // [2, 3, 1, 4]
 */
Ext.define('NC.duallist.SelectionManager', {
    singleton: true,

    requires: [
        'Ext.Array'
    ],

    /**
     * Makes a list of values: an array without duplicates and without empty values.
     * @param {Object/Object[]} values A value, or an array of them.
     * @return {Object[]}
     */
    normalize: function (values) {
        var seen = {},
            result = [];

        Ext.Array.each(Ext.Array.from(values), function (value) {
            var key;

            if (value !== null && value !== undefined && value !== '') {
                key = '$' + String(value);

                // The prefix keeps a value such as "constructor" from clashing with Object.
                if (seen[key] !== true) {
                    seen[key] = true;
                    result.push(value);
                }
            }
        });

        return result;
    },

    /**
     * Gets the position of a value in a list of values (-1 when it is not there).
     * @param {Object[]} values
     * @param {Object} value
     * @return {Number}
     */
    indexOf: function (values, value) {
        var key = String(value),
            index = -1;

        Ext.Array.each(values, function (item, i) {
            if (String(item) === key) {
                index = i;

                return false;
            }
        });

        return index;
    },

    /**
     * Makes a lookup object of a list of values, keyed by the value as text, so that a long list
     * can be checked without scanning it for every item.
     * @param {Object[]} values
     * @return {Object} The lookup; ask it with {@link #has}.
     */
    toMap: function (values) {
        var map = {};

        Ext.Array.each(Ext.Array.from(values), function (value) {
            map['$' + String(value)] = true;
        });

        return map;
    },

    /**
     * Tells whether a lookup made by {@link #toMap} has a value.
     * @param {Object} map
     * @param {Object} value
     * @return {Boolean}
     */
    has: function (map, value) {
        return map['$' + String(value)] === true;
    },

    /**
     * Tells whether a list of values has a value.
     * @param {Object[]} values
     * @param {Object} value
     * @return {Boolean}
     */
    contains: function (values, value) {
        return this.indexOf(values, value) !== -1;
    },

    /**
     * Tells whether two lists of values are the same, in the same order.
     * @param {Object[]} a
     * @param {Object[]} b
     * @return {Boolean}
     */
    isEqual: function (a, b) {
        var toText = function (values) {
            return Ext.Array.map(Ext.Array.from(values), String);
        };

        return Ext.Array.equals(toText(a), toText(b));
    },

    /**
     * Adds values to the end of the selection. A value that is already selected is not added,
     * and with a limit only as many values as fit are.
     * @param {Object[]} selected The selected values.
     * @param {Object[]} toAdd The values to add, in order.
     * @param {Number} [max] The most values that can be selected.
     * @return {Object} `{ selected, added, rejected }`: the new selection, the values that were
     * added and how many were left out because of the limit.
     */
    add: function (selected, toAdd, max) {
        var me = this,
            have = me.toMap(selected),
            fresh = Ext.Array.filter(me.normalize(toAdd), function (value) {
                return !me.has(have, value);
            }),
            room = max ? Math.max(0, max - selected.length) : fresh.length,
            added = fresh.slice(0, room);

        return {
            selected: selected.concat(added),
            added: added,
            rejected: fresh.length - added.length
        };
    },

    /**
     * Takes values out of the selection.
     * @param {Object[]} selected
     * @param {Object[]} toRemove
     * @return {Object} `{ selected, removed }`: the new selection and the values that were in it.
     */
    remove: function (selected, toRemove) {
        var me = this,
            gone = me.toMap(toRemove),
            removed = [];

        return {
            selected: Ext.Array.filter(selected, function (value) {
                var found = me.has(gone, value);

                if (found) {
                    removed.push(value);
                }

                return !found;
            }),
            removed: removed
        };
    },

    /**
     * Moves values within the selection. Several values keep their order among themselves, and
     * values that are already at the end they move to stay there.
     * @param {Object[]} selected
     * @param {Object[]} values The values to move.
     * @param {String} action `'top'`, `'up'`, `'down'` or `'bottom'`.
     * @return {Object[]} The new selection.
     */
    reorder: function (selected, values, action) {
        var me = this,
            result = selected.slice(),
            wanted = me.toMap(values),
            isMoved = function (value) {
                return me.has(wanted, value);
            },
            moved = Ext.Array.filter(result, isMoved),
            others = Ext.Array.filter(result, function (value) {
                return !isMoved(value);
            }),
            i, swap;

        if (action === 'top') {
            return moved.concat(others);
        }

        if (action === 'bottom') {
            return others.concat(moved);
        }

        swap = function (a, b) {
            var value = result[a];

            result[a] = result[b];
            result[b] = value;
        };

        if (action === 'up') {
            for (i = 1; i < result.length; i++) {
                if (isMoved(result[i]) && !isMoved(result[i - 1])) {
                    swap(i, i - 1);
                }
            }
        }
        else if (action === 'down') {
            for (i = result.length - 2; i >= 0; i--) {
                if (isMoved(result[i]) && !isMoved(result[i + 1])) {
                    swap(i, i + 1);
                }
            }
        }

        return result;
    },

    /**
     * Puts values at a position of the selection (a drop). The position is the one the
     * list has now, before the values are taken out of it: dropping on the item 3 means
     * "before the item that is third now".
     * @param {Object[]} selected
     * @param {Object[]} values The values to move; those that are not selected yet are added.
     * @param {Number} index The position, from 0 to the length of the selection.
     * @return {Object[]} The new selection.
     */
    moveTo: function (selected, values, index) {
        var me = this,
            moved = me.normalize(values),
            wanted = me.toMap(moved),
            before = 0,
            rest;

        Ext.Array.each(selected.slice(0, index), function (value) {
            if (me.has(wanted, value)) {
                before++;
            }
        });

        rest = Ext.Array.filter(selected, function (value) {
            return !me.has(wanted, value);
        });

        Ext.Array.insert(rest, Math.max(0, index - before), moved);

        return rest;
    },

    /**
     * Tells whether a text contains a search term, ignoring the case. An empty term matches
     * everything.
     * @param {String} text
     * @param {String} term
     * @return {Boolean}
     */
    matches: function (text, term) {
        return !term || String(text).toLowerCase().indexOf(term.toLowerCase()) !== -1;
    }
});
