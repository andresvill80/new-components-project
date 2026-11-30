/**
 * Pure helpers of {@link NC.sitemap.SiteMapBuilder}: slugs, addresses, validation, and the JSON and
 * XML conversion. They work on plain nested items, so both toolkits share them and the tests are
 * easy:
 *
 *     {
 *         text: 'About us',
 *         slug: 'about-us',
 *         visible: true,          // goes in the sitemap
 *         priority: 0.8,
 *         changefreq: 'monthly',
 *         lastmod: Date,          // or null
 *         notes: '',
 *         children: [ ... ]
 *     }
 *
 *     var util = NC.sitemap.SiteMapUtil;
 *
 *     util.slugify('Contáctanos hoy!');                     // 'contactanos-hoy'
 *     util.buildUrl('https://example.com/', ['about', 'team']);  // 'https://example.com/about/team'
 */
Ext.define('NC.sitemap.SiteMapUtil', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.Number',
        'Ext.String'
    ],

    /**
     * @property {String[]} changeFrequencies
     * The values of `changefreq` of the sitemaps.org protocol.
     */
    changeFrequencies: ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'],

    /**
     * @property {Object} texts
     * The messages of {@link #validate}: `{0}` is the title of the page. Override for other
     * languages.
     */
    texts: {
        untitled: '(untitled)',
        title: 'A page has no title',
        slug: '"{0}" needs a slug (only the home page can have none)',
        slugChars: 'The slug of "{0}" can only have lowercase letters, digits, hyphens and underscores',
        duplicate: '"{0}" has the same slug as another page at its level',
        depth: '"{0}" is too deep: at most {1} levels are allowed',
        priority: 'The priority of "{0}" must be a number from 0 to 1',
        changefreq: 'The change frequency of "{0}" is not valid'
    },

    /**
     * Makes a slug of a text: lowercase, without accents, with hyphens instead of anything that is
     * not a letter or a digit.
     * @param {String} text
     * @return {String}
     */
    slugify: function (text) {
        // native: Ext JS has no API to split the accents of letters; normalize does, and then they
        // are removed
        var plain = String(Ext.valueFrom(text, '')).normalize('NFD').replace(/[̀-ͯ]/g, '');

        return this.cleanSlug(plain);
    },

    /**
     * Cleans a slug the user typed: lowercase, only letters, digits, hyphens and underscores, no
     * repeated or edge hyphens.
     * @param {String} text
     * @return {String}
     */
    cleanSlug: function (text) {
        // native: no Ext JS API replaces the characters that are not in a set
        return String(Ext.valueFrom(text, ''))
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/-{2,}/g, '-')
            .replace(/^-+|-+$/g, '');
    },

    /**
     * Gets a slug that is not in a list, adding `-2`, `-3`... if it is.
     * @param {String} slug
     * @param {String[]} taken The slugs that cannot be used.
     * @return {String}
     */
    makeUnique: function (slug, taken) {
        var result = slug,
            number = 2;

        while (Ext.Array.contains(taken, result)) {
            result = slug + '-' + number;
            number++;
        }

        return result;
    },

    /**
     * Builds the address of a page.
     * @param {String} baseUrl For example `'https://example.com'`; a final slash is ignored.
     * @param {String[]} slugs The slugs from the first level down to the page. Empty ones (the home
     * page) are ignored.
     * @return {String}
     */
    buildUrl: function (baseUrl, slugs) {
        var base = String(Ext.valueFrom(baseUrl, '')).replace(/\/+$/, ''),
            parts = Ext.Array.filter(slugs, function (slug) {
                return !!slug;
            });

        return base + '/' + parts.join('/');
    },

    /**
     * Makes a page of the shape of the items, with a default for everything that is missing.
     * @param {Object} raw
     * @return {Object} The item, with its children.
     */
    normalizeItem: function (raw) {
        var me = this,
            item = Ext.isObject(raw) ? raw : {},
            priority = Ext.isNumeric(item.priority) ? +item.priority : 0.5,
            lastmod = me.toDate(item.lastmod);

        return {
            text: String(Ext.valueFrom(item.text, '')),
            slug: String(Ext.valueFrom(item.slug, '')),
            visible: item.visible !== false,
            priority: priority,
            changefreq: Ext.isString(item.changefreq) ? item.changefreq : 'monthly',
            lastmod: lastmod,
            notes: String(Ext.valueFrom(item.notes, '')),
            children: me.normalizeItems(item.children)
        };
    },

    /**
     * @param {Object[]} raw
     * @return {Object[]}
     */
    normalizeItems: function (raw) {
        var me = this;

        return Ext.Array.map(Ext.Array.from(raw), function (item) {
            return me.normalizeItem(item);
        });
    },

    /**
     * Reads a date: a Date, or text as `Y-m-d` (or the ISO 8601 form).
     * @param {Date/String} value
     * @return {Date} The date at midnight, or `null`.
     */
    toDate: function (value) {
        var date = Ext.isDate(value) ? value : null;

        if (!date && Ext.isString(value) && value) {
            date = Ext.Date.parse(value, 'Y-m-d', true) || Ext.Date.parse(value, 'c', true);
        }

        return date && !isNaN(date.getTime()) ? Ext.Date.clearTime(date, true) : null;
    },

    /**
     * Reads the JSON of a site map.
     * @param {String/Object/Object[]} json The text, or what it decodes to: an array of pages, or an
     * object with the array in `pages` or `children`.
     * @return {Object[]} The items. It throws an error with a message when the text is not JSON.
     */
    parseJson: function (json) {
        var data = json;

        if (Ext.isString(json)) {
            data = Ext.decode(json, true);

            if (data === null || data === undefined) {
                throw new Error('The text is not valid JSON');
            }
        }

        if (Ext.isObject(data)) {
            data = data.pages || data.children;
        }

        if (!Ext.isArray(data)) {
            throw new Error('A site map is an array of pages');
        }

        return this.normalizeItems(data);
    },

    /**
     * Gets the JSON text of a list of pages. The dates go as `Y-m-d`, and every key is always there,
     * so the result can be read back without loss.
     * @param {Object[]} items
     * @return {String}
     */
    toJson: function (items) {
        // native: Ext.encode cannot indent the text, which is made to be read
        return JSON.stringify(this.toPlain(items), null, 2);
    },

    /**
     * Gets the pages as plain data for JSON (dates as text).
     * @param {Object[]} items
     * @return {Object[]}
     */
    toPlain: function (items) {
        var me = this;

        return Ext.Array.map(items, function (item) {
            return {
                text: item.text,
                slug: item.slug,
                visible: item.visible,
                priority: item.priority,
                changefreq: item.changefreq,
                lastmod: item.lastmod ? Ext.Date.format(item.lastmod, 'Y-m-d') : null,
                notes: item.notes,
                children: me.toPlain(item.children || [])
            };
        });
    },

    /**
     * Lists the pages one after the other (each one followed by its children).
     * @param {Object[]} items
     * @return {Object[]} `{ item, depth, slugs }` for each page; `depth` is 1 for the first level.
     */
    flatten: function (items) {
        var me = this,
            list = [];

        function walk(children, depth, slugs) {
            Ext.Array.each(children, function (item) {
                var path = slugs.concat([item.slug]);

                list.push({ item: item, depth: depth, slugs: path });
                walk(item.children || [], depth + 1, path);
            });
        }

        walk(items, 1, []);

        return list;
    },

    /**
     * Gets the XML of the sitemap (the sitemaps.org protocol): a `url` for each page that goes in
     * the sitemap, with `loc`, `lastmod`, `changefreq` and `priority`. The text is escaped.
     * @param {Object[]} items
     * @param {String} baseUrl
     * @return {String}
     */
    toXml: function (items, baseUrl) {
        var me = this,
            encode = Ext.String.htmlEncode,
            xml = ['<?xml version="1.0" encoding="UTF-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];

        Ext.Array.each(me.flatten(items), function (entry) {
            var item = entry.item;

            if (!item.visible) {
                return;
            }

            xml.push('  <url>');
            xml.push('    <loc>' + encode(me.buildUrl(baseUrl, entry.slugs)) + '</loc>');

            if (item.lastmod) {
                xml.push('    <lastmod>' + Ext.Date.format(item.lastmod, 'Y-m-d') + '</lastmod>');
            }

            if (Ext.Array.contains(me.changeFrequencies, item.changefreq)) {
                xml.push('    <changefreq>' + item.changefreq + '</changefreq>');
            }

            if (me.isValidPriority(item.priority)) {
                xml.push('    <priority>' + Ext.Number.toFixed(item.priority, 1) + '</priority>');
            }

            xml.push('  </url>');
        });

        xml.push('</urlset>');

        return xml.join('\n') + '\n';
    },

    /**
     * Tells whether a priority is a number from 0 to 1.
     * @param {Number} priority
     * @return {Boolean}
     */
    isValidPriority: function (priority) {
        return Ext.isNumber(priority) && priority >= 0 && priority <= 1;
    },

    /**
     * Checks a list of pages. A page can be given an `id` (a node id), which comes back in the
     * problems, so the page can be found.
     * @param {Object[]} items
     * @param {Object} [options]
     * @param {Number} [options.maxDepth] The deepest level that is allowed (1 is the first).
     * @return {Object[]} Problems: `{ id, field, message, text }`. Empty when all is right.
     */
    validate: function (items, options) {
        var me = this,
            texts = me.texts,
            maxDepth = options && options.maxDepth,
            problems = [];

        function problem(item, field, message) {
            problems.push({ id: item.id, field: field, message: message, text: item.text });
        }

        function check(children, depth) {
            var seen = [];

            Ext.Array.each(children, function (item) {
                var name = item.text || texts.untitled;

                if (!Ext.String.trim(item.text || '')) {
                    problem(item, 'text', texts.title);
                }

                if (!item.slug && depth > 1) {
                    problem(item, 'slug', Ext.String.format(texts.slug, name));
                }
                else if (item.slug && !/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(item.slug)) {
                    problem(item, 'slug', Ext.String.format(texts.slugChars, name));
                }

                if (Ext.Array.contains(seen, item.slug)) {
                    problem(item, 'slug', Ext.String.format(texts.duplicate, name));
                }

                seen.push(item.slug);

                if (maxDepth && depth > maxDepth) {
                    problem(item, 'depth', Ext.String.format(texts.depth, name, maxDepth));
                }

                if (!me.isValidPriority(item.priority)) {
                    problem(item, 'priority', Ext.String.format(texts.priority, name));
                }

                if (!Ext.Array.contains(me.changeFrequencies, item.changefreq)) {
                    problem(item, 'changefreq', Ext.String.format(texts.changefreq, name));
                }

                check(item.children || [], depth + 1);
            });
        }

        check(items, 1);

        return problems;
    },

    /**
     * Gets the data to give to a tree store as the children of its root: nodes that are not leaves
     * and know their children (so the tree does not try to load them).
     * @param {Object[]} items
     * @param {Number} [depth=1]
     * @return {Object[]}
     */
    toNodeData: function (items, depth) {
        var me = this,
            level = depth || 1;

        return Ext.Array.map(items, function (item) {
            return {
                text: item.text,
                slug: item.slug,
                inSitemap: item.visible,
                priority: item.priority,
                changefreq: item.changefreq,
                lastmod: item.lastmod,
                notes: item.notes,
                // A slug that is made of the title follows it.
                autoSlug: item.slug === me.slugify(item.text),
                leaf: false,
                // The first level is open.
                expanded: level === 1,
                children: me.toNodeData(item.children || [], level + 1)
            };
        });
    }
});
