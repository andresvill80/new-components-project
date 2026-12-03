// Review R06: the rules of the tree picker (which nodes can be picked, the value, the text, the
// search) and the bookkeeping of the field (store ownership, the search filter, checks).
'use strict';

module.exports = function (t) {
    t.load('src/treepicker/TreePickerUtil.js');
    t.load('src/treepicker/TreePickerMixin.js');

    var util = t.cls('NC.treepicker.TreePickerUtil'),
        mixin = t.cls('NC.treepicker.TreePickerMixin');

    // A tree of mock nodes: root > Europe (1) > Spain (2) > Madrid (3), Barcelona (4); France (5) > Paris (6).
    function makeNode(data, children, parent) {
        var n = {
            data: data,
            parent: parent || null,
            childNodes: [],
            get: function (key) { return n.data[key]; },
            isRoot: function () { return !n.parent; },
            isLeaf: function () { return !n.childNodes.length; },
            bubble: function (fn) {
                var cur = n;

                while (cur) {
                    cur = fn(cur) === false ? null : cur.parent;
                }
            },
            findChildBy: function (fn, scope, deep) {
                var i, child, found;

                for (i = 0; i < n.childNodes.length; i++) {
                    child = n.childNodes[i];

                    if (fn.call(scope, child)) {
                        return child;
                    }

                    found = deep && child.findChildBy(fn, scope, deep);

                    if (found) {
                        return found;
                    }
                }

                return null;
            }
        };

        (children || []).forEach(function (c) {
            n.childNodes.push(makeNode(c.data, c.children, n));
        });

        return n;
    }

    function makeTree() {
        return makeNode({ id: 'root', text: 'Root' }, [
            { data: { id: 1, text: 'Europe' }, children: [
                { data: { id: 2, text: 'Spain' }, children: [
                    { data: { id: 3, text: 'Madrid' } },
                    { data: { id: 4, text: 'Barcelona' } }
                ] }
            ] },
            { data: { id: 5, text: 'France' }, children: [
                { data: { id: 6, text: 'Paris' } }
            ] }
        ]);
    }

    var root = makeTree(),
        europe = root.childNodes[0],
        spain = europe.childNodes[0],
        madrid = spain.childNodes[0],
        barcelona = spain.childNodes[1];

    t.test('getSelectableFn: leaf, all, and a function with a true value', function () {
        var leaf = util.getSelectableFn('leaf'),
            all = util.getSelectableFn('all'),
            fn = util.getSelectableFn(function (node) { return node.get('id') === 2 ? 1 : 0; });

        t.equal([leaf(madrid), leaf(spain), leaf(root)], [true, false, false]);
        t.equal([all(madrid), all(spain), all(root)], [true, true, false]);
        t.equal([fn(spain), fn(madrid), fn(root)], [true, false, false], 'a true value is enough');
        t.equal(util.getSelectableFn('other')(madrid), true, 'unknown text is leaf');
    });

    t.test('normalizeValue: single or array, no empty values, no duplicates', function () {
        t.equal(util.normalizeValue([3, 4], false), 3);
        t.equal(util.normalizeValue([], false), null);
        t.equal(util.normalizeValue('', false), null);
        t.equal(util.normalizeValue([3, null, '', 3, 4], true), [3, 4]);
        t.equal(util.normalizeValue(3, true), [3]);
        t.equal(util.normalizeValue(null, true), []);
    });

    t.test('isEqualValue: ids compare as text', function () {
        t.equal(util.isEqualValue(1, '1'), true);
        t.equal(util.isEqualValue([1, 2], ['1', '2']), true);
        t.equal(util.isEqualValue([1, 2], [2, 1]), false);
        t.equal(util.isEqualValue(null, []), true);
    });

    t.test('getNodeText: text or path without the root', function () {
        t.equal(util.getNodeText(madrid, 'text', false, ' / '), 'Madrid');
        t.equal(util.getNodeText(madrid, 'text', true, ' / '), 'Europe / Spain / Madrid');
        t.equal(util.getNodeText(madrid, 'text', true, ' > '), 'Europe > Spain > Madrid');
    });

    t.test('getDisplayText: unloaded values, and "+N more"', function () {
        var opts = { displayField: 'text', showPath: false, separator: ' / ', maxTagsShown: 2 };

        t.equal(util.getDisplayText([3, 99], [madrid, null], opts), 'Madrid, 99');
        t.equal(util.getDisplayText([3, 4, 6], [madrid, barcelona, null], opts), 'Madrid, Barcelona +1 more');
        t.equal(util.getDisplayText([], [], opts), '');
        opts.maxTagsShown = 0;
        t.equal(util.getDisplayText([3, 4, 6], [madrid, barcelona, null], opts), 'Madrid, Barcelona, 6');
    });

    t.test('matches and hasMatch: ignore the case, and look below the node', function () {
        t.equal(util.matches(madrid, 'MAD', 'text'), true);
        t.equal(util.matches(spain, 'mad', 'text'), false);
        t.equal(util.hasMatch(spain, 'mad', 'text'), true, 'a child matches');
        t.equal(util.hasMatch(europe, 'barce', 'text'), true, 'a grandchild matches');
        t.equal(util.hasMatch(root.childNodes[1], 'mad', 'text'), false);
    });

    t.test('getHighlightHtml: marks every match, encodes, and takes regex characters as text', function () {
        t.equal(util.getHighlightHtml('Madrid', 'mad'), '<mark class="nc-tp-mark">Mad</mark>rid');
        t.equal(util.getHighlightHtml('a b a', 'a'),
            '<mark class="nc-tp-mark">a</mark> b <mark class="nc-tp-mark">a</mark>');
        t.equal(util.getHighlightHtml('<b>x</b>', ''), '&lt;b&gt;x&lt;/b&gt;');
        t.equal(util.getHighlightHtml('1+1=2', '+'), '1<mark class="nc-tp-mark">+</mark>1=2');
        t.equal(util.getHighlightHtml('a(b', '('), 'a<mark class="nc-tp-mark">(</mark>b');
        t.equal(util.getHighlightHtml(null, 'x'), '');
    });

    // ---- the field's bookkeeping, with the pieces Ext and the toolkit would give it ----
    var storeSeq = 0;

    function makeStore() {
        var s = {
            isStore: true,
            id: ++storeSeq,
            removed: [],
            destroyed: false,
            removeFilter: function (id) { s.removed.push(id); },
            on: function () { return { destroy: function () {} }; },
            getRoot: function () { return null; },
            destroy: function () { s.destroyed = true; }
        };

        return s;
    }

    Ext.data = {
        StoreManager: {
            lookup: function (value) {
                return value && value.isStore ? value : makeStore();
            }
        }
    };

    function makeField(config) {
        var f = Object.assign({}, mixin, config || {}),
            cfg = { multiSelect: true, selectable: 'all', cascadeCheck: false, accessibleLabel: null };

        f.fired = [];
        f.getStore = function () { return f.currentTreeStore; };
        f.getMultiSelect = function () { return cfg.multiSelect; };
        f.getValueField = function () { return 'id'; };
        f.getDisplayField = function () { return 'text'; };
        f.getShowPath = function () { return false; };
        f.getPathSeparator = function () { return ' / '; };
        f.getMaxTagsShown = function () { return 3; };
        f.getSelectable = function () { return cfg.selectable; };
        f.getCascadeCheck = function () { return cfg.cascadeCheck; };
        f.getAccessibleLabel = function () { return cfg.accessibleLabel; };
        f.setAccessibleLabel = function (v) { cfg.accessibleLabel = v; };
        f.setValue = function (v) { f.treeValue = v; };
        f.fireEvent = function (name) { f.fired.push(name); };

        return f;
    }

    t.test('selectable: a function or "all", anything else is "leaf"', function () {
        var f = makeField(),
            fn = function () {};

        t.equal(f.applySelectable('all'), 'all');
        t.equal(f.applySelectable(fn) === fn, true);
        t.equal(f.applySelectable('whatever'), 'leaf');
        t.equal(f.applySelectable(null), 'leaf');
    });

    t.test('a store made from a configuration is destroyed with the field, one passed in is not', function () {
        var f = makeField(),
            made, shared;

        made = f.applyStore({ type: 'tree' });
        f.updateStore(made, undefined);
        shared = makeStore();
        f.applyStore(shared);
        f.updateStore(shared, made);
        t.equal(made.destroyed, true, 'the replaced store of the field is destroyed');
        t.equal(shared.destroyed, false);

        f.destroyTreePicker();
        t.equal(shared.destroyed, false, 'a shared store stays');

        f = makeField();
        made = f.applyStore({ type: 'tree' });
        f.updateStore(made, undefined);
        f.destroyTreePicker();
        t.equal(made.destroyed, true, 'its own store goes with the field');
    });

    t.test('a store found by its id belongs to its owner', function () {
        var f = makeField(),
            store = makeStore();

        Ext.data.StoreManager.lookup = function () { return store; };
        f.applyStore('myStore');
        f.updateStore(store, undefined);
        f.destroyTreePicker();
        t.equal(store.destroyed, false);

        Ext.data.StoreManager.lookup = function (value) { return value && value.isStore ? value : makeStore(); };
    });

    t.test('the search filter does not stay on a store when the field is destroyed or the store replaced', function () {
        var f = makeField(),
            first = makeStore(),
            second = makeStore();

        f.applyStore(first);
        f.updateStore(first, undefined);
        f.treeFilterStore = first;
        f.applyStore(second);
        f.updateStore(second, first);
        t.equal(first.removed, ['nc-treepicker-search'], 'the replaced store');
        t.equal(f.treeSearchTerm, '');

        f.treeFilterStore = second;
        f.destroyTreePicker();
        t.equal(second.removed, ['nc-treepicker-search'], 'the destroyed field');
        t.equal(second.destroyed, false);

        f = makeField();
        f.applyStore(first);
        f.updateStore(first, undefined);
        first.removed = [];
        f.destroyTreePicker();
        t.equal(first.removed, [], 'no filter was added: nothing to remove');
    });

    t.test('the accessible name: accessibleLabel, else the label of the field, without markup', function () {
        var f = makeField();

        f.getTreeFieldLabel = function () { return '<b>Region</b> '; };
        t.equal(f.getTreeLabel(), 'Region');
        f.setAccessibleLabel('Pick a region');
        t.equal(f.getTreeLabel(), 'Pick a region');
        f.setAccessibleLabel(null);
        f.getTreeFieldLabel = function () { return undefined; };
        t.equal(f.getTreeLabel(), '');
    });

    t.test('a check the tree changed on its own (keyboard) makes the value follow, once', function () {
        var f = makeField(),
            node = { data: { id: 3, checked: true }, get: function (k) { return this.data[k]; }, isRoot: function () { return false; }, isLeaf: function () { return true; } };

        f.treeValue = [];
        f.onTreeStoreUpdate(null, node, 'edit', ['checked']);
        t.equal(f.treeValue, [3]);
        f.fired = [];

        // The same check reported again (the event of the tree) changes nothing and tells nothing.
        f.onTreeCheckChange(node, true);
        t.equal(f.fired, [], 'no second select');

        node.data.checked = false;
        f.onTreeStoreUpdate(null, node, 'edit', ['checked']);
        t.equal(f.treeValue, []);
    });

    t.test('a check that the value caused is not taken as a change by the user', function () {
        var f = makeField(),
            node = { data: { id: 3, checked: true }, get: function (k) { return this.data[k]; }, isRoot: function () { return false; }, isLeaf: function () { return true; } };

        f.treeValue = [];
        f.syncingTreeChecks = true;
        f.onTreeStoreUpdate(null, node, 'edit', ['checked']);
        t.equal(f.treeValue, []);
    });

    t.test('the SASS reads custom properties with the variable as the fallback', function () {
        var scss = t.read('sass/src/treepicker/TreePicker.scss');

        ['background', 'mark-background', 'mark-color'].forEach(function (name) {
            t.equal(scss.indexOf('var(--nc-treepicker-' + name + ', #{$nc-treepicker-' + name + '})') !== -1, true, name);
        });
    });
};
