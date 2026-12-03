// Review R07: the dates, the relative text, the groups and the class names of NC.timeline.TimelineUtil,
// the store ownership of the timeline, and the SASS rules of the review.
'use strict';

module.exports = function (t) {
    t.load('src/avatar/AvatarUtil.js');
    t.load('src/timeline/TimelineUtil.js');
    t.load('src/timeline/TimelineBase.js');

    var util = t.cls('NC.timeline.TimelineUtil'),
        base = t.cls('NC.timeline.TimelineBase'),
        // Tuesday, 10 March 2026, 12:00 (local time).
        now = new Date(2026, 2, 10, 12, 0, 0);

    function ago(ms) { return new Date(now.getTime() - ms); }

    var MIN = 60000,
        HOUR = 60 * MIN;

    t.test('toDate: dates, milliseconds, ISO text (zone, fractions) and what is not a date', function () {
        var d = new Date(2026, 2, 2, 10, 30, 0);

        t.equal(util.toDate(d) === d, true, 'a Date is the same Date');
        t.equal(util.toDate(d.getTime()).getTime(), d.getTime());
        t.equal(util.toDate('2026-03-02T10:30:00Z').getTime(), Date.UTC(2026, 2, 2, 10, 30, 0));
        t.equal(util.toDate('2026-03-02T10:30:00.123Z').getTime(), Date.UTC(2026, 2, 2, 10, 30, 0));
        t.equal(util.toDate('2026-03-02T10:30:00+02:00').getTime(), Date.UTC(2026, 2, 2, 8, 30, 0));
        t.equal(util.toDate('2026-03-02 10:30:00').getTime(), d.getTime(), 'Y-m-d H:i:s is local');
        t.equal(util.toDate('2026-03-02').getTime(), new Date(2026, 2, 2).getTime());
        t.equal([util.toDate(''), util.toDate(null), util.toDate('yesterday'), util.toDate({}),
            util.toDate(new Date(NaN)), util.toDate('2026-02-31')], [null, null, null, null, null, null]);
    });

    t.test('getRelativeText: minutes, hours, calendar days, and what is not relative', function () {
        t.equal(util.getRelativeText(ago(30 * 1000), now), 'just now');
        t.equal(util.getRelativeText(ago(MIN), now), '1 minute ago');
        t.equal(util.getRelativeText(ago(5 * MIN), now), '5 minutes ago');
        t.equal(util.getRelativeText(ago(59 * MIN), now), '59 minutes ago');
        t.equal(util.getRelativeText(ago(HOUR), now), '1 hour ago');
        t.equal(util.getRelativeText(ago(23 * HOUR), now), '23 hours ago');
        t.equal(util.getRelativeText(ago(30 * HOUR), now), '1 day ago', 'Mar 9, 06:00 is yesterday');
        t.equal(util.getRelativeText(new Date(2026, 2, 4, 23, 0), now), '6 days ago');
        t.equal(util.getRelativeText(new Date(2026, 2, 3, 12, 0), now), null, '7 days is the date itself');
        t.equal(util.getRelativeText(new Date(now.getTime() + MIN), now), null, 'the future');
    });

    t.test('getGroup: day (Today, Yesterday, a date with or without the year), month, no date', function () {
        t.equal(util.getGroup(ago(HOUR), 'day', now), { key: '2026-03-10', label: 'Today' });
        t.equal(util.getGroup(new Date(2026, 2, 9, 23, 0), 'day', now), { key: '2026-03-09', label: 'Yesterday' });
        t.equal(util.getGroup(new Date(2026, 2, 2, 9, 0), 'day', now), { key: '2026-03-02', label: 'Monday, March 2' });
        t.equal(util.getGroup(new Date(2025, 11, 25, 9, 0), 'day', now),
            { key: '2025-12-25', label: 'Thursday, December 25, 2025' });
        t.equal(util.getGroup(new Date(2026, 0, 31), 'month', now), { key: '2026-01', label: 'January 2026' });
        t.equal(util.getGroup(null, 'day', now), { key: 'none', label: 'No date' });
        t.equal(util.getGroup(null, 'month', now), { key: 'none', label: 'No date' });
    });

    t.test('getStatusName and getIconCls: values from records can only make safe class names', function () {
        t.equal(util.getStatusName('Success'), 'success');
        t.equal(util.getStatusName('in-progress'), 'in-progress');
        t.equal(util.getStatusName('"><script>'), 'script');
        t.equal(util.getStatusName(null), '');
        t.equal(util.getIconCls('x-fa fa-check'), 'x-fa fa-check');
        t.equal(util.getIconCls('fa_x" onclick="x'), 'fa_x onclickx');
        t.equal(util.getIconCls(undefined), '');
    });

    t.test('getPersonInfo: initials, and the same color for the same name', function () {
        var a = util.getPersonInfo('Ann Lee'),
            b = util.getPersonInfo('  Ann Lee ');

        t.equal(a.initials, 'AL');
        t.equal(a.colorIndex, b.colorIndex);
        t.equal(typeof a.colorIndex, 'number');
        t.equal(util.getPersonInfo(''), { initials: '', colorIndex: null });
        t.equal(util.getPersonInfo(null).colorIndex, null);
    });

    // ---- the store of the timeline ----
    function makeStore() {
        var s = {
            isStore: true,
            destroyed: false,
            on: function () { return { destroy: function () {} }; },
            destroy: function () { s.destroyed = true; },
            indexOf: function () { return -1; }
        };

        return s;
    }

    Ext.data = {
        StoreManager: {
            lookup: function (value) { return value && value.isStore ? value : makeStore(); }
        }
    };

    function makeTimeline() {
        var tl = Object.assign({}, base);

        tl.callParent = function () {};

        return tl;
    }

    t.test('a store made from a configuration is destroyed when it is replaced and with the timeline', function () {
        var tl = makeTimeline(),
            made = tl.applyStore({ fields: ['title'] }),
            shared = makeStore();

        tl.updateStore(made, undefined);
        tl.applyStore(shared);
        tl.updateStore(shared, made);
        t.equal(made.destroyed, true, 'the replaced store of the timeline');
        t.equal(shared.destroyed, false);

        tl.doDestroy();
        t.equal(shared.destroyed, false, 'a store that was passed in stays');

        tl = makeTimeline();
        made = tl.applyStore({ fields: ['title'] });
        tl.updateStore(made, undefined);
        tl.doDestroy();
        t.equal(made.destroyed, true, 'its own store goes with the timeline');
    });

    t.test('a store found by its id is not destroyed, and the selection does not outlive its store', function () {
        var tl = makeTimeline(),
            store = makeStore(),
            lookup = Ext.data.StoreManager.lookup;

        Ext.data.StoreManager.lookup = function () { return store; };
        tl.applyStore('events');
        tl.updateStore(store, undefined);
        tl.selectedRecord = { id: 1 };
        tl.updateStore(makeStore(), store);
        t.equal(store.destroyed, false);
        t.equal(tl.selectedRecord, null);
        Ext.data.StoreManager.lookup = lookup;
    });

    // ---- SASS ----
    t.test('the SASS is right to left safe and has the custom properties', function () {
        var scss = t.read('sass/src/timeline/Timeline.scss'),
            code = scss.replace(/^\s*\/\/.*$/gm, '');

        t.equal(/(^|[\s{;])(left|right)\s*:/.test(code), false, 'no left: or right:');
        t.equal(/\b(margin|padding|border)-(left|right)\b/.test(code), false, 'no margin-left, padding-right...');
        ['background', 'color', 'muted', 'line', 'card-background', 'card-border', 'selected-background',
            'focus', 'default', 'success', 'warning', 'error', 'info'].forEach(function (name) {
            t.equal(code.indexOf('var(--nc-timeline-' + name + ',') !== -1, true, name);
        });
    });
};
