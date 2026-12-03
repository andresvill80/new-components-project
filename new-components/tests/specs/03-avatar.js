// Review R01: avatar utility behavior added or fixed in the review.
'use strict';

module.exports = function (t) {
    t.load('src/avatar/AvatarUtil.js');

    var au = t.cls('NC.avatar.AvatarUtil');

    t.test('getInitials keeps a character outside the BMP whole (emoji)', function () {
        t.equal(au.getInitials('😀 Smile'), '😀S');
        t.equal(au.getInitials('👩‍💻'), '👩');
        t.equal(au.getInitials('Ana 😀'), 'A😀');
    });

    t.test('getInitials still works for ordinary names', function () {
        t.equal(au.getInitials('Juan Pérez'), 'JP');
        t.equal(au.getInitials('ÁÉÍ Ñandú'), 'ÁÑ');
        t.equal(au.getInitials('Zoë'), 'Z');
    });

    t.test('fontRatio equals $nc-avatar-font-ratio in SASS', function () {
        var match = /\$nc-avatar-font-ratio:\s*([\d.]+)/.exec(t.read('sass/etc/all.scss'));

        t.equal(+match[1], au.fontRatio);
    });

    t.test('AvatarGroup SASS overlap uses logical properties (right to left)', function () {
        var group = t.read('sass/src/avatar/AvatarGroup.scss'),
            avatar = t.read('sass/src/avatar/Avatar.scss');

        t.equal(/margin-left/.test(group), false, 'group margin-left');
        t.equal(/\bright:\s*0/.test(avatar), false, 'status dot right: 0');
    });
};
