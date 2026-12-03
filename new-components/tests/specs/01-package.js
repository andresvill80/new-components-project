// Checks that tie the package files together (versions, SASS values that must match code).
'use strict';

module.exports = function (t) {
    t.test('NC.Version matches package.json', function () {
        var pkg = JSON.parse(t.read('package.json').replace(/\/\*[\s\S]*?\*\//g, '')),
            match = /version:\s*'([^']+)'/.exec(t.read('src/Version.js'));

        t.equal(match && match[1], pkg.sencha.version);
    });

    t.test('CHANGELOG top entry matches package.json version', function () {
        var pkg = JSON.parse(t.read('package.json').replace(/\/\*[\s\S]*?\*\//g, '')),
            match = /^## (\S+)/m.exec(t.read('CHANGELOG.md'));

        t.equal(match && match[1], pkg.sencha.version);
    });

    t.test('avatar palette in SASS has paletteSize entries', function () {
        var scss = t.read('sass/etc/all.scss'),
            block = /\$nc-avatar-palette:\s*\(([\s\S]*?)\)\s*!default/.exec(scss),
            colors = block[1].match(/#[0-9a-fA-F]{3,8}/g);

        t.load('src/avatar/AvatarUtil.js');
        t.equal(colors.length, t.cls('NC.avatar.AvatarUtil').paletteSize);
    });

    t.test('kanban collapsed width in SASS equals kanbanCollapsedWidth', function () {
        var scss = /\$nc-kanban-collapsed-width:\s*(\d+)px/.exec(t.read('sass/etc/all.scss')),
            js = /kanbanCollapsedWidth:\s*(\d+)/.exec(t.read('src/kanban/ColumnMixin.js'));

        t.equal(scss[1], js[1]);
    });

    t.test('every SASS variable is prefixed $nc- and has !default', function () {
        var bad = t.read('sass/etc/all.scss').split(/\r?\n/).filter(function (line) {
            return /^\$/.test(line) && (!/^\$nc-/.test(line) ||
                (/;\s*$/.test(line) && !/!default;\s*$/.test(line)));
        });

        t.equal(bad, []);
    });

    t.test('every doc page is listed in docs/README.md', function () {
        var fs = require('fs'),
            path = require('path'),
            index = t.read('docs/README.md'),
            missing = fs.readdirSync(path.join(__dirname, '..', '..', 'docs')).filter(function (f) {
                return /\.md$/.test(f) && f !== 'README.md' && index.indexOf('(' + f + ')') === -1;
            });

        t.equal(missing, []);
    });
};
