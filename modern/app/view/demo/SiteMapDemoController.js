/**
 * Handlers of the site map demo: print the events to the event log, show the XML of the corporate
 * site map as it changes, do the JSON round trip, and list the problems of the broken site map
 * (each one selects its page).
 */
Ext.define('MyApp.view.demo.SiteMapDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.sitemapdemo',

    requires: [
        'MyApp.view.demo.EventLog',
        'NC.sitemap.SiteMapUtil'
    ],

    onBuilderChange: function (builder) {
        MyApp.view.demo.EventLog.log('change', [builder]);
    },

    onPageSelect: function (builder, node) {
        MyApp.view.demo.EventLog.log('pageselect', [builder, node ? node.get('text') : '(none)']);
    },

    // The XML preview follows the corporate site map.
    onCorporateChange: function (builder) {
        this.onBuilderChange(builder);

        this.lookup('xml').setHtml('<pre class="sitemap-demo-pre">' +
            Ext.String.htmlEncode(builder.exportXml()) + '</pre>');
    },

    onToggleReadOnly: function () {
        var builder = this.lookup('corporate');

        builder.setReadOnly(!builder.getReadOnly());
    },

    onToggleDragDrop: function () {
        var builder = this.lookup('corporate');

        builder.setAllowDragDrop(!builder.getAllowDragDrop());
    },

    // Export, clear, import: the JSON has to be the same.
    onRoundTrip: function () {
        var builder = this.lookup('corporate'),
            before = builder.exportJson(),
            count = NC.sitemap.SiteMapUtil.flatten(builder.getSiteMap()).length,
            same;

        builder.loadSiteMap([]);
        builder.loadSiteMap(before);

        same = builder.exportJson() === before;

        this.lookup('roundtrip').setHtml(same
            ? 'Round trip: <b>identical</b> (' + count + ' pages)'
            : 'Round trip: <b>the JSON is different</b>');
    },

    onValidate: function () {
        var me = this,
            builder = me.lookup('broken'),
            problems = builder.validate(),
            list = me.lookup('problems');

        list.removeAll(true);

        if (!problems.length) {
            list.add({ xtype: 'component', html: 'No problems' });

            return;
        }

        list.add(Ext.Array.map(problems, function (problem) {
            return {
                xtype: 'button',
                text: Ext.String.htmlEncode(problem.message),
                textAlign: 'left',
                margin: '0 0 4 0',
                handler: function () {
                    builder.selectPage(problem.node);
                }
            };
        }));
    }
});
