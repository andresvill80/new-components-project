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
    isFunction: function (v) { return typeof v === 'function'; },
    destroy: function () {
        Array.prototype.slice.call(arguments).forEach(function (item) {
            if (item && item.destroy) {
                item.destroy();
            }
        });
    },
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
    undefer: function (id) { if (id) { clearTimeout(id); } },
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
        },
        unique: function (array) {
            return array.filter(function (item, i) { return array.indexOf(item) === i; });
        },
        erase: function (array, index, count) {
            array.splice(index, count);

            return array;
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
        htmlEncode: function (s) {
            return String(s).replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/</g, '&lt;')
                .replace(/"/g, '&quot;');
        },
        escapeRegex: function (s) { return String(s).replace(/([-.*+?\^${}()|\[\]\/\\])/g, '\\$1'); },
        format: function (text) {
            var args = Array.prototype.slice.call(arguments, 1);

            return text.replace(/\{(\d+)\}/g, function (m, i) { return args[i]; });
        }
    },

    // Dates: the units and formats the date range code uses (d j m n Y y H M F l D and any text).
    // Parsing is strict like Ext.Date.parse(text, format, true).
    Date: (function () {
        var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
                'September', 'October', 'November', 'December'],
            pad = function (n) { return (n < 10 ? '0' : '') + n; },
            D = {
                DAY: 'd',
                MONTH: 'mo',
                dayNames: days,
                monthNames: months,
                firstDayOfWeek: 0,
                defaultFormat: 'm/d/Y',
                getShortDayName: function (day) { return days[day].substring(0, 3); },
                clearTime: function (date, clone) {
                    date = clone ? new Date(date.getTime()) : date;
                    date.setHours(0, 0, 0, 0);

                    return date;
                },
                add: function (date, unit, value) {
                    var d = new Date(date.getTime()),
                        day;

                    if (unit === D.DAY) {
                        d.setDate(d.getDate() + value);
                    } else {
                        // A day that does not exist in the new month becomes its last day.
                        day = d.getDate();
                        d.setDate(1);
                        d.setMonth(d.getMonth() + value);
                        d.setDate(Math.min(day, D.getDaysInMonth(d)));
                    }

                    return d;
                },
                diff: function (min, max, unit) {
                    var adjusted = (+max - min) +
                        (min.getTimezoneOffset() - max.getTimezoneOffset()) * 60000;

                    if (unit !== D.DAY) {
                        throw new Error('stand-in: only DAY');
                    }

                    return Math.floor(adjusted / 86400000);
                },
                getDaysInMonth: function (date) {
                    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
                },
                getFirstDateOfMonth: function (date) {
                    return new Date(date.getFullYear(), date.getMonth(), 1);
                },
                getLastDateOfMonth: function (date) {
                    return new Date(date.getFullYear(), date.getMonth() + 1, 0);
                },
                formatContainsHourInfo: function (format) { return /[gGhHisu]/.test(format); },
                format: function (date, format) {
                    // 'c' is ISO 8601 with the offset of the date (like Ext.Date's 'c').
                    if (format === 'c') {
                        var off = -date.getTimezoneOffset(),
                            abs = Math.abs(off);

                        return D.format(date, 'Y-m-dTH:i:s') + (off < 0 ? '-' : '+') +
                            pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
                    }

                    return format.replace(/[djmnYyHMFlDis]/g, function (c) {
                        switch (c) {
                            case 'i': return pad(date.getMinutes());
                            case 's': return pad(date.getSeconds());
                            case 'd': return pad(date.getDate());
                            case 'j': return String(date.getDate());
                            case 'm': return pad(date.getMonth() + 1);
                            case 'n': return String(date.getMonth() + 1);
                            case 'Y': return String(date.getFullYear());
                            case 'y': return pad(date.getFullYear() % 100);
                            case 'H': return pad(date.getHours());
                            case 'M': return months[date.getMonth()].substring(0, 3);
                            case 'F': return months[date.getMonth()];
                            case 'l': return days[date.getDay()];
                            default: return D.getShortDayName(date.getDay());
                        }
                    });
                },
                parse: function (text, format) {
                    var iso, offset, utc;

                    // 'c': ISO 8601, with fractions of a second and a zone (Z or +hh:mm) or none (local).
                    if (format === 'c') {
                        iso = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(text);

                        if (!iso) {
                            return null;
                        }

                        if (!iso[7]) {
                            return D.parse(iso[1] + '-' + iso[2] + '-' + iso[3] + ' ' + iso[4] + ':' +
                                iso[5] + ':' + iso[6], 'Y-m-d H:i:s');
                        }

                        offset = iso[7] === 'Z' ? 0 : (iso[7].charAt(0) === '-' ? -1 : 1) *
                            (+iso[7].substr(1, 2) * 60 + +iso[7].substr(-2));
                        utc = Date.UTC(+iso[1], +iso[2] - 1, +iso[3], +iso[4], +iso[5], +iso[6]) - offset * 60000;

                        return new Date(utc);
                    }

                    var names = [],
                        re = new RegExp('^' + format.replace(/[djmnYHis]/g, function (c) {
                            names.push(c);

                            return c === 'Y' ? '(\\d{4})' : (c === 'j' || c === 'n' ? '(\\d{1,2})' : '(\\d{2})');
                        }).replace(/([/.\- ])/g, '\\$1') + '$'),
                        match = re.exec(text),
                        v = { Y: 1970, m: 1, d: 1, H: 0, i: 0, s: 0 },
                        date;

                    if (!match) {
                        return null;
                    }

                    names.forEach(function (c, i) {
                        v[c === 'j' ? 'd' : (c === 'n' ? 'm' : c)] = +match[i + 1];
                    });
                    date = new Date(v.Y, v.m - 1, v.d, v.H, v.i, v.s);

                    // Strict: 31/02 is not a date.
                    return date.getMonth() === v.m - 1 && date.getDate() === v.d ? date : null;
                }
            };

        return D;
    }()),

    util: {
        Format: {
            uppercase: function (s) { return String(s).toUpperCase(); },
            lowercase: function (s) { return String(s).toLowerCase(); },
            stripTags: function (s) { return String(s).replace(/<\/?[^>]+>/gi, ''); }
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
