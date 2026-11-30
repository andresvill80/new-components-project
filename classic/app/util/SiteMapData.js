/**
 * Demo data for the site map builder demos: a corporate site, and a site map with mistakes (to
 * show the validation). A page is `{ text, slug, visible, priority, changefreq, lastmod, notes,
 * children }`; everything but the title and the slug is optional.
 */
Ext.define('MyApp.util.SiteMapData', {
    singleton: true,

    /** A corporate site of 28 pages on three levels. */
    getCorporate: function () {
        return [{
            text: 'Home',
            slug: '',
            priority: 1,
            changefreq: 'daily',
            lastmod: '2026-11-01'
        }, {
            text: 'Products',
            slug: 'products',
            priority: 0.9,
            changefreq: 'weekly',
            children: [{
                text: 'Platform',
                slug: 'platform',
                children: [
                    { text: 'Features', slug: 'features' },
                    { text: 'Integrations', slug: 'integrations' },
                    { text: 'Security', slug: 'security', priority: 0.7 }
                ]
            }, {
                text: 'Mobile app',
                slug: 'mobile-app'
            }, {
                text: 'Pricing',
                slug: 'pricing',
                priority: 0.9,
                lastmod: '2026-10-15'
            }]
        }, {
            text: 'Solutions',
            slug: 'solutions',
            children: [
                { text: 'For startups', slug: 'startups' },
                { text: 'For enterprise', slug: 'enterprise' },
                {
                    text: 'Case studies',
                    slug: 'case-studies',
                    children: [
                        { text: 'Retail', slug: 'retail' },
                        { text: 'Healthcare', slug: 'healthcare' }
                    ]
                }
            ]
        }, {
            text: 'Company',
            slug: 'company',
            changefreq: 'yearly',
            children: [
                { text: 'About us', slug: 'about-us', priority: 0.8 },
                { text: 'Our team', slug: 'team' },
                {
                    text: 'Careers',
                    slug: 'careers',
                    children: [
                        { text: 'Open positions', slug: 'open-positions', changefreq: 'weekly' }
                    ]
                }
            ]
        }, {
            text: 'Resources',
            slug: 'resources',
            children: [
                { text: 'Blog', slug: 'blog', changefreq: 'daily' },
                {
                    text: 'Documentation',
                    slug: 'docs',
                    children: [
                        { text: 'Getting started', slug: 'getting-started' },
                        { text: 'API reference', slug: 'api' }
                    ]
                },
                {
                    text: 'Support',
                    slug: 'support',
                    children: [
                        {
                            text: 'FAQ & help',
                            slug: 'faq-help',
                            notes: 'Has <b>special</b> characters: they are escaped in the XML.'
                        }
                    ]
                }
            ]
        }, {
            text: 'Contact',
            slug: 'contact',
            priority: 0.6
        }, {
            text: 'Legal',
            slug: 'legal',
            visible: false,
            notes: 'Not in the sitemap.',
            children: [
                { text: 'Privacy policy', slug: 'privacy-policy', visible: false }
            ]
        }];
    },

    /** A site map with mistakes of every kind (with `maxDepth: 3`). */
    getBroken: function () {
        return [
            { text: 'Home', slug: '' },
            { text: 'About', slug: 'about' },
            { text: 'About us', slug: 'about' },
            { text: '', slug: 'no-title' },
            {
                text: 'Products',
                slug: 'products',
                children: [{
                    text: 'Level 2',
                    slug: 'level-2',
                    children: [{
                        text: 'Level 3',
                        slug: 'level-3',
                        children: [{ text: 'Level 4 (too deep)', slug: 'level-4' }]
                    }]
                }, {
                    text: 'No slug',
                    slug: ''
                }]
            },
            { text: 'Bad priority', slug: 'bad-priority', priority: 3 },
            { text: 'Bad slug', slug: 'Not Valid!' },
            { text: 'Bad frequency', slug: 'bad-frequency', changefreq: 'sometimes' }
        ];
    }
});
