// Review R02: the markup of the skeleton shapes and presets, and the SASS rules of the review.
'use strict';

module.exports = function (t) {
    t.load('src/skeleton/SkeletonTpl.js');

    var tpl = t.cls('NC.skeleton.SkeletonTpl');

    function count(html, text) {
        return html.split(text).length - 1;
    }

    t.test('text shape: lines, with the last one shorter', function () {
        var html = tpl.build({ shape: 'text', lines: 3 });

        t.equal(count(html, 'nc-skeleton-text'), 3);
        t.equal(count(html, 'width:100%'), 2);
        t.equal(count(html, 'width:60%'), 1);
    });

    t.test('text shape with one line is full width', function () {
        t.equal(count(tpl.build({ shape: 'text', lines: 1 }), 'width:100%'), 1);
    });

    t.test('bad lines fall back to 3 and a bad shape to text', function () {
        [0, -2, 'x', null].forEach(function (lines) {
            t.equal(count(tpl.build({ shape: 'text', lines: lines }), 'nc-skeleton-text'), 3, String(lines));
        });
        t.equal(count(tpl.build({ shape: 'triangle' }), 'nc-skeleton-text'), 3);
    });

    t.test('circle and rect', function () {
        t.equal(count(tpl.build({ shape: 'circle' }), 'nc-skeleton-circle'), 1);
        t.equal(count(tpl.build({ shape: 'rect' }), 'nc-skeleton-rect'), 1);
    });

    t.test('presets use their default number of rows', function () {
        t.equal(count(tpl.build({ preset: 'list' }), 'nc-skeleton-list-row'), 5);
        t.equal(count(tpl.build({ preset: 'card' }), 'nc-skeleton-card"'), 1);
        t.equal(count(tpl.build({ preset: 'form' }), 'nc-skeleton-form-row'), 4);
        t.equal(count(tpl.build({ preset: 'table' }), 'nc-skeleton-table-row'), 6);
    });

    t.test('rows repeats a preset, and a bad value means the default', function () {
        t.equal(count(tpl.build({ preset: 'list', rows: 2 }), 'nc-skeleton-list-row'), 2);
        t.equal(count(tpl.build({ preset: 'list', rows: '3' }), 'nc-skeleton-list-row'), 3);
        [0, -1, 'x', null].forEach(function (rows) {
            t.equal(count(tpl.build({ preset: 'list', rows: rows }), 'nc-skeleton-list-row'), 5, String(rows));
        });
    });

    t.test('a table row has four cells; list rows do not all have the same widths', function () {
        var html = tpl.build({ preset: 'table', rows: 1 });

        t.equal(count(html, 'nc-skeleton-cell"'), 4);
        t.equal(tpl.build({ preset: 'list', rows: 2 }) !== tpl.build({ preset: 'list', rows: 1 }) +
            tpl.build({ preset: 'list', rows: 1 }), true);
    });

    t.test('a preset wins over a shape, and an unknown preset means the shape', function () {
        t.equal(count(tpl.build({ preset: 'list', shape: 'circle', rows: 1 }), 'nc-skeleton-list-row'), 1);
        t.equal(count(tpl.build({ preset: 'bogus', shape: 'rect' }), 'nc-skeleton-rect'), 1);
    });

    t.test('SASS: colors have a custom property with a fallback', function () {
        var scss = t.read('sass/src/skeleton/Skeleton.scss');

        ['--nc-skeleton-color', '--nc-skeleton-highlight', '--nc-skeleton-overlay-background'].forEach(function (name) {
            t.equal(scss.indexOf('var(' + name + ', #{$nc-skeleton-') !== -1, true, name);
        });
    });

    t.test('SASS: right to left uses logical properties and no fixed sizes', function () {
        var scss = t.read('sass/src/skeleton/Skeleton.scss');

        t.equal(/margin-left|padding-right/.test(scss), false, 'left/right');
        t.equal(/border-radius:\s*4px/.test(scss), false, 'radius');
    });
};
