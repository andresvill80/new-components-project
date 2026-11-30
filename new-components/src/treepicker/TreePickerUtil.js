/**
 * Pure helpers of {@link NC.treepicker.TreePicker}: which nodes can be picked, the text of a
 * value (a node, its path, or "A, B, C +2 more"), how a value is normalized and compared, and the
 * search (does a node or one of its descendants match, and the markup that highlights the match).
 * No toolkit classes, so both toolkits share it.
 *
 * Nodes are records of a TreeStore (`Ext.data.NodeInterface`), a value is the `valueField` of a
 * node, or an array of them for a multiple selection.
 *
 *     var util = NC.treepicker.TreePickerUtil;
 *
 *     util.getNodeText(node, 'text', true, ' / ');        // "Europe / Spain / Madrid"
 *     util.getHighlightHtml('Madrid', 'mad');               // '<mark class="nc-tp-mark">Mad</mark>rid'
 */
Ext.define('NC.treepicker.TreePickerUtil', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.String',
        'Ext.data.NodeInterface'
    ],

    /**
     * @property {String} moreText
     * Text after the first names of a multiple selection that has more: `{0}` is how many are
     * left out. Override for other languages.
     */
    moreText: '+{0} more',

    /**
     * Makes a function that tells whether a node can be picked.
     * @param {String/Function} selectable `'leaf'` (only leaf nodes), `'all'`, or a function
     * that gets the node and returns `true` for the nodes that can be picked.
     * @return {Function}
     */
    getSelectableFn: function (selectable) {
        if (Ext.isFunction(selectable)) {
            return function (node) {
                return !node.isRoot() && selectable(node) === true;
            };
        }

        if (selectable === 'all') {
            return function (node) {
                return !node.isRoot();
            };
        }

        return function (node) {
            return !node.isRoot() && node.isLeaf();
        };
    },

    /**
     * Finds the node of a value among the nodes that are loaded.
     * @param {Ext.data.TreeStore} store
     * @param {Object} value A `valueField` value.
     * @param {String} valueField
     * @return {Ext.data.NodeInterface} The node, or `null` when it is not loaded (yet).
     */
    findNode: function (store, value, valueField) {
        var root = store && store.getRoot(),
            node;

        if (!root || value == null) {
            return null;
        }

        if (valueField === root.idProperty) {
            node = store.getNodeById(value);
        }
        else {
            node = root.findChild(valueField, value, true);
        }

        return node || null;
    },

    /**
     * Gets the text of a node: its display field, or with `showPath` the path from the first
     * level ("Europe / Spain / Madrid"). The root node is not part of the path.
     * @param {Ext.data.NodeInterface} node
     * @param {String} displayField
     * @param {Boolean} showPath
     * @param {String} separator
     * @return {String}
     */
    getNodeText: function (node, displayField, showPath, separator) {
        var texts = [];

        if (!showPath) {
            return String(Ext.valueFrom(node.get(displayField), ''));
        }

        node.bubble(function (ancestor) {
            if (!ancestor.isRoot()) {
                texts.unshift(String(Ext.valueFrom(ancestor.get(displayField), '')));
            }
        });

        return texts.join(separator);
    },

    /**
     * Gets what the field shows for a value.
     * @param {Object[]} values The values (one for a single selection).
     * @param {Ext.data.NodeInterface[]} nodes The node of each value, `null` for a value whose
     * node is not loaded (the value itself is shown then).
     * @param {Object} options `{ displayField, showPath, separator, maxTagsShown }`.
     * @return {String}
     */
    getDisplayText: function (values, nodes, options) {
        var me = this,
            max = options.maxTagsShown,
            texts = Ext.Array.map(values, function (value, index) {
                var node = nodes[index];

                return node
                    ? me.getNodeText(node, options.displayField, options.showPath,
                        options.separator)
                    : String(value);
            }),
            shown = max && texts.length > max ? texts.slice(0, max) : texts,
            text = shown.join(', ');

        if (shown.length < texts.length) {
            text += ' ' + Ext.String.format(me.moreText, texts.length - shown.length);
        }

        return text;
    },

    /**
     * Makes a value one of the two shapes: a single value (or `null`), or an array of values
     * without duplicates and without empty ones.
     * @param {Object} value
     * @param {Boolean} multiSelect
     * @return {Object/Object[]}
     */
    normalizeValue: function (value, multiSelect) {
        var values = Ext.Array.from(value);

        values = Ext.Array.filter(values, function (item) {
            return item !== null && item !== undefined && item !== '';
        });

        if (multiSelect) {
            return Ext.Array.unique(values);
        }

        return values.length ? values[0] : null;
    },

    /**
     * Tells whether two values (of the same kind) are equal. Ids are compared as text, so `1`
     * and `'1'` are the same.
     * @param {Object/Object[]} a
     * @param {Object/Object[]} b
     * @return {Boolean}
     */
    isEqualValue: function (a, b) {
        var toText = function (value) {
            return Ext.Array.map(Ext.Array.from(value), String);
        };

        return Ext.Array.equals(toText(a), toText(b));
    },

    /**
     * Tells whether a node matches a search: the term is somewhere in its display text, ignoring
     * the case.
     * @param {Ext.data.NodeInterface} node
     * @param {String} term
     * @param {String} displayField
     * @return {Boolean}
     */
    matches: function (node, term, displayField) {
        var text = String(Ext.valueFrom(node.get(displayField), ''));

        return text.toLowerCase().indexOf(term.toLowerCase()) !== -1;
    },

    /**
     * Tells whether a node, or any of its descendants that are loaded, matches a search. A tree
     * store filters from the top down by default, so a node that holds a match has to pass for the
     * match to be seen.
     * @param {Ext.data.NodeInterface} node
     * @param {String} term
     * @param {String} displayField
     * @return {Boolean}
     */
    hasMatch: function (node, term, displayField) {
        var me = this;

        return me.matches(node, term, displayField) || !!node.findChildBy(function (child) {
            return me.matches(child, term, displayField);
        }, null, true);
    },

    /**
     * Gets the HTML of a text with the part that matches a search in a `<mark>`. The text is
     * HTML-encoded.
     * @param {String} text
     * @param {String} term
     * @return {String}
     */
    getHighlightHtml: function (text, term) {
        var encode = Ext.String.htmlEncode,
            html = '',
            last = 0,
            re, match;

        text = String(Ext.valueFrom(text, ''));

        if (!term) {
            return encode(text);
        }

        // native: Ext JS has no search that finds every match of a text, ignoring the case
        re = new RegExp(Ext.String.escapeRegex(term), 'gi');

        while ((match = re.exec(text)) !== null) {
            html += encode(text.substring(last, match.index)) +
                '<mark class="nc-tp-mark">' + encode(match[0]) + '</mark>';
            last = match.index + match[0].length;
        }

        return html + encode(text.substring(last));
    }
});
