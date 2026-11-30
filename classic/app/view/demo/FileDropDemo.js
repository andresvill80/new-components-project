/**
 * Demo page of NC.filedrop.FileDropZone (Classic). The Modern app has the same sections so both
 * toolkits can be compared side by side. The apps have no backend: most zones use
 * `MyApp.util.FakeUploader` to simulate a server, and one sends a real request to an address that
 * does not exist.
 */
Ext.define('MyApp.view.demo.FileDropDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-filedrop',

    requires: [
        'Ext.button.Button',
        'Ext.toolbar.Toolbar',
        'NC.filedrop.FileDropZone',

        'MyApp.util.FakeUploader',
        'MyApp.view.demo.FileDropDemoController'
    ],

    controller: 'filedropdemo',

    title: 'File Drop Zone',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('Images only, with previews and a 2 MB limit', me.images()),
            me.section('Documents of several types, at most 5 files', me.documents()),
            me.section('Manual upload: the files wait for the Upload button', me.manual()),
            me.section('A failure and a retry: the first try of every file fails', me.failure()),
            me.section('A real request to an address that does not exist', me.real()),
            me.section('Disabled', me.disabledZone())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'filedrop-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'filedrop-demo-hint',
            html: text
        };
    },

    /** A zone whose events go to the event log. */
    zone: function (config) {
        return Ext.apply({
            xtype: 'nc-filedropzone',
            width: 600,
            listeners: {
                fileadd: 'onFileAdd',
                filereject: 'onFileReject',
                uploadprogress: 'onUploadProgress',
                uploadsuccess: 'onUploadSuccess',
                uploadfailure: 'onUploadFailure',
                allcomplete: 'onAllComplete'
            }
        }, config);
    },

    images: function () {
        var me = this;

        return [
            me.hint('Drop pictures from your computer, or click the area. A file that is not ' +
                'an image, or is over 2 MB, is not added and the list says why.'),
            me.zone({
                accept: ['image/*'],
                maxFileSize: 2 * 1024 * 1024,
                showPreviews: true,
                uploader: MyApp.util.FakeUploader.create()
            })
        ];
    },

    documents: function () {
        var me = this;

        return [
            me.zone({
                accept: ['.pdf', '.doc', '.docx', '.txt', 'application/pdf', 'text/plain'],
                maxFiles: 5,
                concurrency: 2,
                dropText: 'Drop your documents here or',
                browseText: 'choose files',
                uploader: MyApp.util.FakeUploader.create({ interval: 400 })
            })
        ];
    },

    manual: function () {
        var me = this;

        return [
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Upload',
                    handler: 'onUpload'
                }, {
                    text: 'Clear',
                    handler: 'onClear'
                }]
            },
            me.zone({
                reference: 'manual',
                autoUpload: false,
                multiple: true,
                uploader: MyApp.util.FakeUploader.create()
            })
        ];
    },

    failure: function () {
        var me = this;

        return [
            me.hint('Every file fails half way. Press the retry button of a file: the second try ' +
                'works. A file whose name has "fail" in it always fails.'),
            me.zone({
                uploader: MyApp.util.FakeUploader.create({
                    failFirst: true,
                    failPattern: /fail/i
                })
            })
        ];
    },

    real: function () {
        var me = this;

        return [
            me.hint('This zone sends a real request (a POST of a form) to ' +
                '<code>resources/data/upload-missing</code>: the dev server has no such address, ' +
                'so the list shows the real answer of the server. Point <code>url</code> at an ' +
                'upload endpoint of your own to try a real upload.'),
            me.zone({
                url: 'resources/data/upload-missing',
                extraParams: { folder: 'demo' }
            })
        ];
    },

    // Not called `disabled`: that is a setting of every Classic component.
    disabledZone: function () {
        return [{
            xtype: 'nc-filedropzone',
            width: 600,
            disabled: true
        }];
    }
});
