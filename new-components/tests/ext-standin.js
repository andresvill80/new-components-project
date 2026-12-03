// A tiny stand-in for the parts of Ext JS that the pure classes in new-components/src use, so their
// logic can run in Node with no browser. It is NOT Ext JS: add a function here only when a tested
// class needs it, and keep it behaving like the real one (see the SDK in classic/ext).
'use strict';

var classes = {};

function each(array, fn, scope, reverse) {
    var i, length;

    array = Ext.Array.from(array);
    length = array.length;

    if (reverse) {
        for (i = length - 1; i >= 0; i--) {
            if (fn.call(scope, array[i], i, array) === false) {
                return i;
            }
        }
    } else {
        for (i = 0; i < length; i++) {
            if (fn.call(scope, array[i], i, array) === false) {
                return i;
            }
        }
    }

    return true;
}

var Ext = {
    // Same as Ext.define for plain classes: a singleton becomes the object itself.
    define: function (name, config) {
        var parts = name.split('.'),
            target = classes,
            instance = config;

        // Like Ext, the members of `privates` end up on the class.
        if (config.privates) {
            Ext.apply(config, config.privates);
        }

        parts.slice(0, -1).forEach(function (part) {
            target = target[part] = target[part] || {};
        });
        target[parts[parts.length - 1]] = instance;
        Ext.ClassMap[name] = instance;

        return instance;
    },
    ClassMap: {},
    NC: undefined,

    valueFrom: function (value, defaultValue) {
        return value === null || value === undefined || value === '' ? defaultValue : value;
    },
    isEmpty: function (value, allowEmptyString) {
        return value == null || (!allowEmptyString ? value === '' : false) ||
            (Array.isArray(value) && value.length === 0);
    },
    isArray: Array.isArray,
    isNumeric: function (v) { return !isNaN(parseFloat(v)) && isFinite(v); },
    isString: function (v) { return typeof v === 'string'; },
    isNumber: function (v) { return typeof v === 'number' && isFinite(v); },
    isObject: function (v) { return Object.prototype.toString.call(v) === '[object Object]'; },
    isDate: function (v) { return Object.prototype.toString.call(v) === '[object Date]'; },
    apply: function (object, config) {
        var key;

        for (key in config) {
            object[key] = config[key];
        }

        return object;
    },
    emptyFn: function () {},
    now: Date.now,
    raise: function (message) {
        throw new Error(typeof message === 'string' ? message : message.msg);
    },

    Array: {
        each: each,
        from: function (value) {
            if (value === undefined || value === null) {
                return [];
            }

            return Array.isArray(value) ? value : [value];
        },
        filter: function (array, fn, scope) { return array.filter(fn, scope); },
        clean: function (array) {
            return array.filter(function (item) { return !Ext.isEmpty(item); });
        },
        map: function (array, fn, scope) { return array.map(fn, scope); },
        clone: function (array) { return array.slice(); },
        contains: function (array, item) { return array.indexOf(item) !== -1; },
        indexOf: function (array, item) { return array.indexOf(item); },
        pluck: function (array, name) {
            return array.map(function (item) { return item && item[name]; });
        },
        remove: function (array, item) {
            var index = array.indexOf(item);

            if (index !== -1) {
                array.splice(index, 1);
            }

            return array;
        },
        insert: function (array, index, items) {
            Array.prototype.splice.apply(array, [index, 0].concat(items));

            return array;
        },
        equals: function (a, b) {
            return a.length === b.length && a.every(function (item, i) { return item === b[i]; });
        }
    },

    Object: {
        each: function (object, fn, scope) {
            var key;

            for (key in object) {
                if (Object.prototype.hasOwnProperty.call(object, key) &&
                    fn.call(scope, key, object[key], object) === false) {
                    return;
                }
            }
        }
    },

    String: {
        trim: function (s) { return String(s).trim(); },
        splitWords: function (words) {
            return words ? words.split(/\s+/).filter(Boolean) : [];
        },
        capitalize: function (s) { return s.charAt(0).toUpperCase() + s.slice(1); },
        format: function (text) {
            var args = Array.prototype.slice.call(arguments, 1);

            return text.replace(/\{(\d+)\}/g, function (m, i) { return args[i]; });
        }
    },

    util: {
        Format: {
            uppercase: function (s) { return String(s).toUpperCase(); },
            lowercase: function (s) { return String(s).toLowerCase(); }
        }
    }
};

// Just enough of Ext.XTemplate for the templates of the package: `{name}` and a `<tpl for="name">`
// loop over an array (no nesting, no functions, no formats).
function renderTpl(source, data) {
    return source.replace(/<tpl for="([^"]+)">([\s\S]*?)<\/tpl>/g, function (match, key, body) {
        return (data[key] || []).map(function (item) {
            return renderTpl(body, item);
        }).join('');
    }).replace(/\{(\w+)\}/g, function (match, key) {
        return data[key];
    });
}

Ext.XTemplate = function (source) {
    this.source = Array.isArray(source) ? source.join('') : source;
};

Ext.XTemplate.prototype.apply = function (data) {
    return renderTpl(this.source, data);
};

module.exports = { Ext: Ext, classes: classes };
