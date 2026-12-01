/**
 * Handlers of the PERT chart demo: the buttons of the first chart (fit, zoom, export, a loop on
 * purpose) and the event log and the text under the charts.
 */
Ext.define('MyApp.view.demo.PertDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.pertdemo',

    requires: [
        'Ext.String',
        'MyApp.view.demo.EventLog'
    ],

    // ---------------------------------------------------------------------------------------
    // The textbook project

    onFit: function () {
        this.lookup('textbook').fit();
    },

    onZoomIn: function () {
        this.lookup('textbook').zoomIn();
    },

    onZoomOut: function () {
        this.lookup('textbook').zoomOut();
    },

    onExport: function () {
        var chart = this.lookup('textbook');

        chart.fit();
        chart.exportImage({ filename: 'textbook-pert' });
    },

    // F needs A, and A leads to F: a loop. The chart shows the scheduler's messages.
    onAddLoop: function () {
        var links = this.lookup('textbook').getDependencyStore();

        if (links.findExact('from', 'F') < 0) {
            links.add({ from: 'F', to: 'A' });
        }
    },

    onRemoveLoop: function () {
        var links = this.lookup('textbook').getDependencyStore(),
            index = links.findExact('from', 'F');

        if (index >= 0) {
            links.removeAt(index);
        }
    },

    // ---------------------------------------------------------------------------------------
    // The events of both charts

    onTaskSelect: function (chart, task) {
        var info = this.lookup(chart === this.lookup('big') ? 'bigInfo' : 'info'),
            result = chart.getScheduleResult(),
            numbers = task && result && result.tasks[String(task.getId())];

        MyApp.view.demo.EventLog.log('taskselect', [chart, task ? task.get('name') : '(none)']);

        info.setHtml(task && numbers
            ? '<b>' + Ext.String.htmlEncode(task.get('name')) + '</b>: ' + task.get('duration') +
                ' days, early ' + numbers.esIndex + ' to ' + numbers.efIndex + ', late ' + numbers.lsIndex +
                ' to ' + numbers.lfIndex + ', slack ' + numbers.totalSlack + (numbers.critical ? ', critical' : '')
            : 'Click a task.');
    },

    onLayoutChange: function (chart) {
        var layout = chart.getPertLayout(),
            result = chart.getScheduleResult();

        MyApp.view.demo.EventLog.log('layoutchange', [chart, layout
            ? layout.layers.length + ' layers, ' + layout.crossings + ' crossings, ' +
                (result ? result.criticalPath.length + ' critical tasks' : '')
            : 'a message']);
    }
});
