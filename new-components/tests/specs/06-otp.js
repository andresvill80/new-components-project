// Review R04: when `complete` fires, where a whole code goes, and the SASS rules of the review.
'use strict';

module.exports = function (t) {
    t.load('src/otp/OtpUtil.js');
    t.load('src/otp/OtpFieldMixin.js');

    var util = t.cls('NC.otp.OtpUtil'),
        mixin = t.cls('NC.otp.OtpFieldMixin');

    t.test('shouldFireComplete: complete and not announced before', function () {
        t.equal(util.shouldFireComplete(null, true, '123456'), true);
        t.equal(util.shouldFireComplete(null, false, '123'), false);
        t.equal(util.shouldFireComplete('123456', true, '123456'), false, 'same code');
        t.equal(util.shouldFireComplete('123456', true, '123457'), true, 'a corrected digit');
        t.equal(util.shouldFireComplete('123456', false, '12345'), false);
    });

    // The field's own bookkeeping, with the pieces Ext and the toolkit would give it.
    function makeField(value) {
        var f = Object.assign({}, mixin);

        f.otpReady = true;
        f.fired = [];
        f.chars = value.split('');
        f.isComplete = function () { return f.chars.join('').length === 6; };
        f.fireEvent = function (name, field, v) { f.fired.push(v); };
        f.otpCompleteValue = f.isComplete() ? f.chars.join('') : null;

        return f;
    }

    function type(f, value) {
        f.chars = value.split('');
        f.otpValueChanged(value);
    }

    t.test('complete fires again when a digit of a finished code is changed', function () {
        var f = makeField('');

        type(f, '12345');
        type(f, '123456');
        type(f, '123457');
        type(f, '123457');
        t.equal(f.fired, ['123456', '123457']);
    });

    t.test('complete fires again after the code was emptied and typed again', function () {
        var f = makeField('123456');

        t.equal(f.fired, [], 'a prefilled code does not fire');
        type(f, '12345');
        type(f, '123456');
        t.equal(f.fired, ['123456']);
    });

    t.test('a whole code fills from the first box wherever it was pasted', function () {
        var empty = ['', '', '', '', '', ''];

        t.equal(util.distribute(empty, 3, '123456', 'numeric'),
            { chars: ['1', '2', '3', '4', '5', '6'], next: 5, count: 6 });
        t.equal(util.distribute(empty, 4, '12 34-56 78', 'numeric').chars, ['1', '2', '3', '4', '5', '6']);
    });

    t.test('a part of a code still starts at the box that received it', function () {
        t.equal(util.distribute(['', '', '', '', '', ''], 2, '12', 'numeric'),
            { chars: ['', '', '1', '2', '', ''], next: 4, count: 2 });
        t.equal(util.distribute(['9', '', '', ''], 1, '5', 'numeric').chars, ['9', '5', '', '']);
    });

    t.test('a one-box field takes the typed character', function () {
        t.equal(util.distribute([''], 0, '7', 'numeric'), { chars: ['7'], next: 0, count: 1 });
    });

    t.test('SASS: logical row, gap, colors with custom properties', function () {
        var scss = t.read('sass/src/otp/OtpField.scss');

        t.equal(/margin:\s*0 \$nc-otp-gap/.test(scss), false, 'no trailing margins');
        t.equal(scss.indexOf('column-gap: $nc-otp-gap') !== -1, true, 'gap');
        t.equal(scss.indexOf('direction: ltr') !== -1, true, 'row order');

        ['border', 'color', 'background', 'focus', 'invalid', 'locked-background', 'separator'].forEach(function (name) {
            t.equal(scss.indexOf('var(--nc-otp-' + name + ', #{$nc-otp-') !== -1, true, name);
        });
    });
};
