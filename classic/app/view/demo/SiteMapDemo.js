/**
 * Demo page of NC.sitemap.SiteMapBuilder (Classic). The Modern app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.SiteMapDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-sitemap',

    requires: [
        'Ext.button.Button',
        'Ext.toolbar.Toolbar',
        'NC.sitemap.SiteMapBuilder',

        'MyApp.util.SiteMapData',
        'MyApp.view.demo.SiteMapDemoController'
    ],

    controller: 'sitemapdemo',

    title: 'Site Map Builder',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('A corporate site map (29 pages, 3 levels)', me.corporate()),
            me.section('The XML of the sitemap above, as you change it', me.xml()),
            me.section('An empty builder, at most 3 levels', me.empty()),
            me.section('A site map with mistakes: validate it and select each page', me.broken())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'sitemap-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'sitemap-demo-hint',
            html: text
        };
    },

    corporate: function () {
        var me = this;

        return [
            me.hint('Select a page and edit its properties on the right, double-click a title to ' +
                'rename it, drag pages to move them, or use the toolbar and the keyboard: F2 ' +
                'renames, Delete deletes, Alt+Up and Alt+Down move, Alt+Left and Alt+Right ' +
                'outdent and indent.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Read only on / off',
                    handler: 'onToggleReadOnly'
                }, {
                    text: 'Drag and drop on / off',
                    handler: 'onToggleDragDrop'
                }, {
                    text: 'JSON round trip',
                    handler: 'onRoundTrip'
                }, {
                    xtype: 'tbtext',
                    reference: 'roundtrip',
                    text: ''
                }]
            },
            {
                xtype: 'nc-sitemapbuilder',
                reference: 'corporate',
                height: 520,
                baseUrl: 'https://www.acme-example.com',
                maxDepth: 4,
                pages: MyApp.util.SiteMapData.getCorporate(),
                listeners: {
                    change: 'onCorporateChange',
                    pageselect: 'onPageSelect'
                }
            }
        ];
    },

    xml: function () {
        return [{
            xtype: 'component',
            reference: 'xml',
            html: ''
        }];
    },

    empty: function () {
        var me = this;

        return [
            me.hint('Press "Add sibling" to add the first page, then "Add child" for the pages ' +
                'under it. A fourth level is refused.'),
            {
                xtype: 'nc-sitemapbuilder',
                height: 360,
                baseUrl: 'https://www.example.com',
                maxDepth: 3,
                listeners: {
                    change: 'onBuilderChange',
                    pageselect: 'onPageSelect'
                }
            }
        ];
    },

    broken: function () {
        var me = this;

        return [
            me.hint('This site map has a duplicate slug, a page with no title, a page that is too ' +
                'deep, a bad priority, a bad slug and a bad change frequency.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Validate',
                    handler: 'onValidate'
                }]
            },
            {
                xtype: 'container',
                reference: 'problems',
                padding: '8 0'
            },
            {
                xtype: 'nc-sitemapbuilder',
                reference: 'broken',
                height: 400,
                baseUrl: 'https://www.example.com',
                maxDepth: 3,
                pages: MyApp.util.SiteMapData.getBroken()
            }
        ];
    }
});
