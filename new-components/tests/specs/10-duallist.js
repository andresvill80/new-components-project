// Review R08: the lookups of NC.duallist.SelectionManager, the items of the lists (cached, without
// repeated values, "pending" while a store loads), the store ownership of the field, and the SASS
// rules of the review.
'use strict';

module.exports = function (t) {
    t.load('src/duallist/SelectionManager.js');
    t.load('src/duallist/DualListMixin.js');

    var sm = t.cls('NC.duallist.SelectionManager'),
        mixin = t.cls('NC.duallist.DualListMixin');

    // ---- the lookups ----
    t.test('toMap and has: values are compared as text, and odd values do not clash with Object', function () {
        var map = sm.toMap([1, 'constructor', '__proto__', 'hasOwnProperty']);

        t.equal([sm.has(map, '1'), sm.has(map, 1), sm.has(map, 'constructor'), sm.has(map, '__proto__'),
            sm.has(map, 'hasOwnProperty')], [true, true, true, true, true]);
        t.equal([sm.has(map, 2), sm.has(map, 'toString'), sm.has(sm.toMap(null), 1)], [false, false, false]);
    });

    t.test('normalize, add, remove, reorder and moveTo keep working with such values', function () {
        t.equal(sm.normalize(['constructor', 'constructor', '__proto__', '', null, 0, '0']), ['constructor', '__proto__', 0]);
        t.equal(sm.add(['constructor'], ['__proto__', 'constructor']).selected, ['constructor', '__proto__']);
        t.equal(sm.remove(['a', 'constructor', 'b'], ['constructor']), { selected: ['a', 'b'], removed: ['constructor'] });
        t.equal(sm.reorder(['a', '__proto__', 'b'], ['__proto__'], 'top'), ['__proto__', 'a', 'b']);
        t.equal(sm.moveTo(['a', 'b', 'toString'], ['toString'], 0), ['toString', 'a', 'b']);
    });

    t.test('a long selection is worked on without scanning it for every value', function () {
        var all = [], i, t0, selected, result;

        for (i = 0; i < 20000; i++) {
            all.push(i);
        }

        t0 = Date.now();
        selected = all.slice(0, 10000);
        result = sm.add(selected, all.slice(5000), 15000);
        t.equal(result.added.length, 5000);
        t.equal(sm.remove(all, all.slice(0, 10000)).selected.length, 10000);
        t.equal(sm.reorder(all, all.slice(100, 200), 'up').length, 20000);
        t.equal(sm.moveTo(all, all.slice(0, 1000), 15000).length, 20000);
        // The old code was quadratic here (hundreds of millions of comparisons).
        t.equal(Date.now() - t0 < 1500, true, 'took ' + (Date.now() - t0) + ' ms');
    });

    // ---- the items of the lists ----
    function makeStore(rows, pending) {
        var s = {
            isStore: true,
            destroyed: false,
            pending: !!pending,
            on: function () { return { destroy: function () {} }; },
            destroy: function () { s.destroyed = true; },
            hasPendingLoad: function () { return s.pending; },
            each: function (fn) {
                rows.forEach(function (row) {
                    fn({ get: function (name) { return row[name]; } });
                });
            }
        };

        return s;
    }

    function makeDual(store, value, locked) {
        var d = Object.assign({}, mixin);

        d.callParent = function () {};
        d.dualTerms = { available: '', selected: '' };
        d.dualValue = value || [];
        d.getStore = function () { return store; };
        d.getDisplayField = function () { return 'text'; };
        d.getValueField = function () { return 'id'; };
        d.getLockedValues = function () { return locked || null; };
        d.invalidateDualItems();

        return d;
    }

    var rows = [
        { id: 1, text: 'One' },
        { id: 2, text: 'Two' },
        { id: 2, text: 'Two again' },
        { id: 3, text: 'Three' }
    ];

    t.test('the available list has the records that are not selected, a repeated value once', function () {
        var d = makeDual(makeStore(rows), [3]);

        t.equal(d.getDualItems('available').all.map(function (i) { return i.text; }), ['One', 'Two']);
        t.equal(d.getDualItems('selected').all.map(function (i) { return i.text; }), ['Three']);
    });

    t.test('the items are kept until the value or the store change, and the search only filters them', function () {
        var d = makeDual(makeStore(rows), []),
            first = d.getDualItems('available');

        t.equal(d.getDualItems('available') === first, true, 'the same object');
        d.dualTerms.available = 'T';
        t.equal(d.getDualItems('available').visible.map(function (i) { return i.text; }), ['Two', 'Three']);
        t.equal(d.getDualItems('available').all.length, 3);
        t.equal(sm.has(d.getDualItems('available').visibleKeys, 1), false);

        d.dualValue = [1];
        t.equal(d.getDualItems('available') === first, true, 'not out of date until it is told');
        d.invalidateDualItems();
        t.equal(d.getDualItems('available').all.length, 2);
    });

    t.test('a selected value without a record is "missing", but only once the store has loaded', function () {
        var store = makeStore(rows, true),
            d = makeDual(store, ['ghost', 1]),
            items = d.getDualItems('selected').all;

        t.equal([items[0].missing, items[0].pending, items[1].missing, items[1].pending], [false, true, false, false]);
        t.equal(d.isDualPending(), true);

        store.pending = false;
        d.invalidateDualItems();
        items = d.getDualItems('selected').all;
        t.equal([items[0].missing, items[0].pending], [true, false]);
    });

    t.test('locked values and the records of the selected values', function () {
        var d = makeDual(makeStore(rows), [1, 3], ['3']),
            items = d.getDualItems('selected').all;

        t.equal([items[0].locked, items[1].locked], [false, true]);
        t.equal(d.getDualValuesOf('selected', ['3', 'zzz']), [3]);
    });

    // ---- the store of the field ----
    t.test('a store made from a configuration is destroyed when it is replaced and with the field', function () {
        var d, made, shared;

        Ext.data = Ext.data || {};
        Ext.data.StoreManager = {
            lookup: function (value) { return value && value.isStore ? value : makeStore([]); }
        };

        d = makeDual(null);
        made = d.applyStore({ fields: ['text'] });
        shared = makeStore([]);
        d.updateStore(made, undefined);
        d.applyStore(shared);
        d.updateStore(shared, made);
        t.equal(made.destroyed, true, 'the replaced store of the field');
        t.equal(shared.destroyed, false);

        d.releaseDualStore();
        t.equal(shared.destroyed, false, 'a store that was passed in stays');

        d = makeDual(null);
        made = d.applyStore({ fields: ['text'] });
        d.updateStore(made, undefined);
        d.releaseDualStore();
        t.equal(made.destroyed, true, 'its own store goes with the field');
    });

    // ---- SASS ----
    t.test('the SASS is right to left safe, has the custom properties and the aria-disabled style', function () {
        var scss = t.read('sass/src/duallist/DualList.scss'),
            code = scss.replace(/^\s*\/\/.*$/gm, '');

        t.equal(/(^|[\s{;])(left|right)\s*:/.test(code), false, 'no left: or right:');
        t.equal(/\b(margin|padding|border)-(left|right)\b/.test(code), false, 'no margin-left, padding-right...');
        ['color', 'background', 'muted', 'border', 'disabled', 'missing', 'lock', 'hover', 'selected', 'focus',
            'drop', 'status'].forEach(function (name) {
            t.equal(code.indexOf('var(--nc-dl-' + name + ',') !== -1, true, name);
        });
        t.equal(code.indexOf("[aria-disabled='true']") !== -1, true);
    });
};
