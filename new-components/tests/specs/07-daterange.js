// Review R05: parsing and formatting of ranges, the rules, the month matrix and the presets of
// NC.daterange.DateRangeUtil, and the SASS rules of the review.
'use strict';

module.exports = function (t) {
    t.load('src/daterange/DateRangeUtil.js');

    var util = t.cls('NC.daterange.DateRangeUtil'),
        day = function (y, m, d) { return new Date(y, m - 1, d); },
        text = function (range) {
            return range ? Ext.Date.format(range.start, 'Y-m-d') + '|' + Ext.Date.format(range.end, 'Y-m-d') : null;
        },
        parse = function (value, format, separator) {
            return text(util.parseRange(value, format || 'd/m/Y', separator || ' – ').range);
        };

    t.test('parseRange: the separator of the field', function () {
        t.equal(parse('01/03/2026 – 15/03/2026'), '2026-03-01|2026-03-15');
        t.equal(parse('01/03/2026 to 15/03/2026', 'd/m/Y', ' to '), '2026-03-01|2026-03-15');
    });

    t.test('parseRange: a hyphen, dashes and "to" are accepted whatever the separator', function () {
        t.equal(parse('01/03/2026 - 15/03/2026'), '2026-03-01|2026-03-15', 'hyphen with spaces');
        t.equal(parse('01/03/2026–15/03/2026'), '2026-03-01|2026-03-15', 'en dash, no spaces');
        t.equal(parse('01/03/2026 — 15/03/2026'), '2026-03-01|2026-03-15', 'em dash');
        t.equal(parse('01/03/2026 TO 15/03/2026'), '2026-03-01|2026-03-15', 'to');
        t.equal(parse('01/03/2026 – 15/03/2026', 'd/m/Y', ' - '), '2026-03-01|2026-03-15',
            'the field has a hyphen, the text an en dash');
    });

    t.test('parseRange: a format with hyphens is not cut at its own hyphens', function () {
        t.equal(parse('2026-03-01 - 2026-03-15', 'Y-m-d', ' - '), '2026-03-01|2026-03-15');
        t.equal(parse('2026-03-01 – 2026-03-15', 'Y-m-d'), '2026-03-01|2026-03-15');
        t.equal(parse('2026-03-01-2026-03-15', 'Y-m-d', ' - '), null, 'bare hyphen is ambiguous');
    });

    t.test('parseRange: text that is not a range is not one', function () {
        t.equal(parse(''), null);
        t.equal(parse(null), null);
        t.equal(parse('01/03/2026'), null, 'one date');
        t.equal(parse('31/02/2026 – 15/03/2026'), null, 'a date that does not exist');
        t.equal(parse('01/03/2026 – abc'), null);
        t.equal(parse('01/03/2026 – 02/03/2026 – 03/03/2026'), null, 'three dates');
    });

    t.test('parseRange keeps the order typed; getErrors reports it', function () {
        var range = util.parseRange('15/03/2026 – 01/03/2026', 'd/m/Y', ' – ').range;

        t.equal(text(range), '2026-03-15|2026-03-01');
        t.equal(util.getErrors(range, {}), ['order']);
    });

    t.test('formatRange and parseDate', function () {
        t.equal(util.formatRange({ start: day(2026, 3, 1), end: day(2026, 3, 15) }, 'd/m/Y', ' – '),
            '01/03/2026 – 15/03/2026');
        t.equal(util.formatRange(null, 'd/m/Y', ' – '), '');
        t.equal(Ext.Date.format(util.parseDate(' 5/3/2026 ', 'j/n/Y'), 'Y-m-d'), '2026-03-05');
        t.equal(util.parseDate('', 'd/m/Y'), null);
    });

    t.test('toRange and isEqualRange', function () {
        t.equal(text(util.toRange([day(2026, 3, 1), day(2026, 3, 2)])), '2026-03-01|2026-03-02');
        t.equal(util.toRange([day(2026, 3, 1)]), null);
        t.equal(util.toRange({ start: new Date('x'), end: day(2026, 3, 2) }), null);
        t.equal(util.isEqualRange(null, null), true);
        t.equal(util.isEqualRange(null, { start: day(2026, 3, 1), end: day(2026, 3, 1) }), false);
        t.equal(util.isEqualRange([day(2026, 3, 1), day(2026, 3, 5)],
            { start: new Date(2026, 2, 1, 15), end: day(2026, 3, 5) }), true, 'time of day is ignored');
    });

    t.test('getErrors: min, max, span and same day', function () {
        var range = { start: day(2026, 3, 10), end: day(2026, 3, 20) };

        t.equal(util.getErrors(range, {}), []);
        t.equal(util.getErrors(range, { minDate: day(2026, 3, 11) }), ['min']);
        t.equal(util.getErrors(range, { maxDate: day(2026, 3, 19) }), ['max']);
        t.equal(util.getErrors(range, { maxSpan: 11 }), [], 'both ends count: 11 days');
        t.equal(util.getErrors(range, { maxSpan: 10 }), ['span']);
        t.equal(util.getErrors({ start: day(2026, 3, 10), end: day(2026, 3, 10) },
            { allowSameDay: false }), ['sameDay']);
        t.equal(util.getErrors(null, { maxSpan: 1 }), [], 'no range, no errors');
    });

    t.test('isDayDisabled: limits, and the range that the first click would make', function () {
        var rules = { minDate: day(2026, 3, 5), maxDate: day(2026, 3, 25), maxSpan: 7 };

        t.equal(util.isDayDisabled(day(2026, 3, 4), rules), true);
        t.equal(util.isDayDisabled(day(2026, 3, 26), rules), true);
        t.equal(util.isDayDisabled(day(2026, 3, 20), rules), false, 'no first click yet');
        t.equal(util.isDayDisabled(day(2026, 3, 12), rules, day(2026, 3, 10)), false);
        t.equal(util.isDayDisabled(day(2026, 3, 16), rules, day(2026, 3, 10)), false, '7 days');
        t.equal(util.isDayDisabled(day(2026, 3, 17), rules, day(2026, 3, 10)), true, '8 days');
        t.equal(util.isDayDisabled(day(2026, 3, 4), rules, day(2026, 3, 10)), true, 'before min');
        t.equal(util.isDayDisabled(day(2026, 3, 10), { allowSameDay: false }, day(2026, 3, 10)), true);
    });

    t.test('addMonths and getSpanDays', function () {
        t.equal(Ext.Date.format(util.addMonths(day(2026, 1, 31), 1), 'Y-m-d'), '2026-02-28');
        t.equal(Ext.Date.format(util.addMonths(day(2026, 3, 15), -3), 'Y-m-d'), '2025-12-15');
        t.equal(util.getSpanDays(day(2026, 3, 1), day(2026, 3, 1)), 1);
        t.equal(util.getSpanDays(day(2026, 3, 1), day(2026, 3, 15)), 15);
        t.equal(util.getSpanDays(day(2026, 3, 15), day(2026, 3, 1)), 15, 'order does not matter');
    });

    t.test('getMonthMatrix: six weeks, starting on the day asked', function () {
        var sunday = util.getMonthMatrix(2026, 1, 0),
            monday = util.getMonthMatrix(2026, 1, 1);

        t.equal(sunday.length, 6);
        t.equal(sunday[0].length, 7);
        t.equal(Ext.Date.format(sunday[0][0].date, 'Y-m-d'), '2026-02-01', 'February 2026 starts on a Sunday');
        t.equal(sunday[0][0].inMonth, true);
        t.equal(Ext.Date.format(monday[0][0].date, 'Y-m-d'), '2026-01-26');
        t.equal(monday[0][0].inMonth, false);
        t.equal(Ext.Date.format(monday[5][6].date, 'Y-m-d'), '2026-03-08');
    });

    t.test('getWeekdayNames starts on the day asked', function () {
        var names = util.getWeekdayNames(1);

        t.equal(names[0], { full: 'Monday', abbr: 'Mon' });
        t.equal(names[6], { full: 'Sunday', abbr: 'Sun' });
    });

    t.test('default presets: seven, valid ranges', function () {
        var presets = util.getDefaultPresets(),
            today = util.today(),
            ranges = presets.map(function (p) { return p.getRange(); });

        t.equal(presets.length, 7);
        t.equal(util.isEqualRange(ranges[0], [today, today]), true, 'today');
        t.equal(util.getSpanDays(ranges[2].start, ranges[2].end), 7, 'last 7 days');
        t.equal(util.getSpanDays(ranges[3].start, ranges[3].end), 30, 'last 30 days');
        t.equal(ranges[4].start.getDate(), 1, 'this month starts on the 1st');
        t.equal(ranges[5].end.getMonth(), util.addMonths(ranges[4].start, -1).getMonth(), 'last month');

        ranges.forEach(function (range) {
            t.equal(util.getErrors(range, {}), []);
        });
    });

    t.test('the calendar SASS is right to left safe and has the custom properties', function () {
        var scss = t.read('sass/src/daterange/RangeCalendar.scss');

        t.equal(/margin-right|padding-right|border-right|text-align:\s*left/.test(scss), false,
            'logical properties only');
        t.equal(/--nc-daterange-background/.test(scss), true);
        t.equal(/--nc-daterange-accent-text/.test(scss), true);
        t.equal(/pointer: coarse/.test(scss), true);
    });
};
