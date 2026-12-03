// Runs the Node tests of the pure logic of the package: `node tests/run.js` from new-components/.
// No dependencies. Each file in tests/specs/ exports function (t) { ... }.
'use strict';

var fs = require('fs'),
    path = require('path'),
    vm = require('vm'),
    standin = require('./ext-standin'),
    root = path.resolve(__dirname, '..'),
    specsDir = path.join(__dirname, 'specs'),
    passed = 0,
    failed = 0,
    context;

// Loads a source file of the package (relative to new-components/) into the stand-in's Ext.
global.Ext = standin.Ext;
context = vm.createContext({ Ext: standin.Ext, console: console, Math: Math, JSON: JSON, String: String });

// The classes defined so far, as the `NC` namespace, for source files that call other classes.
Object.defineProperty(context, 'NC', {
    get: function () { return standin.classes.NC; }
});

function load(file) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}

function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8');
}

var t = {
    load: load,
    read: read,
    cls: function (name) { return standin.Ext.ClassMap[name]; },
    test: function (name, fn) {
        try {
            fn();
            passed++;
            console.log('  ok   ' + name);
        } catch (e) {
            failed++;
            console.log('  FAIL ' + name + '\n       ' + e.message);
        }
    },
    equal: function (actual, expected, message) {
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
            throw new Error((message ? message + ': ' : '') + 'expected ' + JSON.stringify(expected) +
                ' but got ' + JSON.stringify(actual));
        }
    }
};

fs.readdirSync(specsDir).filter(function (f) { return /\.js$/.test(f); }).sort().forEach(function (file) {
    console.log(file);
    require(path.join(specsDir, file))(t);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
