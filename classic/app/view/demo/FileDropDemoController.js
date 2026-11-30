/**
 * Handlers of the file drop demo: print the events of the zones to the event log and drive the
 * zone that uploads by hand.
 */
Ext.define('MyApp.view.demo.FileDropDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.filedropdemo',

    requires: [
        'MyApp.view.demo.EventLog'
    ],

    onFileAdd: function (zone, record) {
        MyApp.view.demo.EventLog.log('fileadd', [zone, record.get('name')]);
    },

    onFileReject: function (zone, file, reason) {
        MyApp.view.demo.EventLog.log('filereject', [zone, file.name, reason]);
    },

    // Progress comes often: only the half way point is logged.
    onUploadProgress: function (zone, record, percent) {
        if (percent === 50) {
            MyApp.view.demo.EventLog.log('uploadprogress', [record.get('name'), '50%']);
        }
    },

    onUploadSuccess: function (zone, record) {
        MyApp.view.demo.EventLog.log('uploadsuccess', [zone, record.get('name')]);
    },

    onUploadFailure: function (zone, record) {
        MyApp.view.demo.EventLog.log('uploadfailure', [zone, record.get('name'), record.get('error')]);
    },

    onAllComplete: function (zone) {
        MyApp.view.demo.EventLog.log('allcomplete', [zone]);
    },

    onUpload: function () {
        this.lookup('manual').upload();
    },

    onClear: function () {
        this.lookup('manual').clear();
    }
});
