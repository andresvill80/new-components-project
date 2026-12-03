// Unit tests of pure utility classes.
'use strict';

module.exports = function (t) {
    t.load('src/duallist/SelectionManager.js');
    t.load('src/avatar/AvatarUtil.js');
    t.load('src/otp/OtpUtil.js');

    var sm = t.cls('NC.duallist.SelectionManager'),
        au = t.cls('NC.avatar.AvatarUtil'),
        otp = t.cls('NC.otp.OtpUtil');

    t.test('SelectionManager.add respects the limit', function () {
        t.equal(sm.add([1, 2], [3, 4, 5], 4), { selected: [1, 2, 3, 4], added: [3, 4], rejected: 1 });
    });

    t.test('SelectionManager.add ignores duplicates and treats 1 and "1" as equal', function () {
        t.equal(sm.add([1], ['1', 2, 2]).selected, [1, 2]);
    });

    t.test('SelectionManager.remove reports what was removed', function () {
        t.equal(sm.remove([1, 2, 3], [2, 9]), { selected: [1, 3], removed: [2] });
    });

    t.test('SelectionManager.reorder up and moveTo', function () {
        t.equal(sm.reorder([1, 2, 3, 4], [3], 'up'), [1, 3, 2, 4]);
        t.equal(sm.moveTo([1, 2, 3, 4], [1], 3), [2, 3, 1, 4]);
    });

    t.test('SelectionManager does not change its input', function () {
        var list = [1, 2, 3];

        sm.add(list, [4]);
        sm.remove(list, [1]);
        sm.reorder(list, [3], 'top');
        t.equal(list, [1, 2, 3]);
    });

    t.test('AvatarUtil.getInitials', function () {
        t.equal(au.getInitials('Juan Pérez'), 'JP');
        t.equal(au.getInitials('  ana  '), 'A');
        t.equal(au.getInitials('Ana María de la Cruz'), 'AC');
        t.equal(au.getInitials(''), '');
        t.equal(au.getInitials(null), '');
    });

    t.test('AvatarUtil.getColorIndex is stable, case-insensitive and in range', function () {
        t.equal(au.getColorIndex('Ana'), au.getColorIndex('  ana '));
        ['', 'a', 'Zoë', 'x'.repeat(500)].forEach(function (name) {
            var index = au.getColorIndex(name);

            if (index < 0 || index >= au.paletteSize || index !== Math.floor(index)) {
                throw new Error('out of range for ' + name.slice(0, 10) + ': ' + index);
            }
        });
    });

    t.test('OtpUtil.sanitize and toChars', function () {
        t.equal(otp.sanitize('12-ab 3', 'numeric'), '123');
        t.equal(otp.sanitize('12-ab 3', 'alphanumeric'), '12ab3');
        t.equal(otp.toChars('12', 4, 'numeric'), ['1', '2', '', '']);
        t.equal(otp.toChars(['1', 'x', '2'], 3, 'numeric'), ['1', '2', '']);
    });

    t.test('OtpUtil.distribute fills from the start box and clamps the focus', function () {
        t.equal(otp.distribute(['', '', '', ''], 1, '9 8', 'numeric'), { chars: ['', '9', '8', ''], next: 3, count: 2 });
        // A text that is too long for the boxes after the start box is a whole code (R04): see 06-otp.js.
        t.equal(otp.distribute(['', '', '', '', ''], 1, '12', 'numeric'), { chars: ['', '1', '2', '', ''], next: 3, count: 2 });
    });

    t.test('OtpUtil.extractTyped keeps the new character', function () {
        t.equal(otp.extractTyped('1', '12'), '2');
        t.equal(otp.extractTyped('1', '21'), '2');
        t.equal(otp.extractTyped('', '5'), '5');
    });
};
