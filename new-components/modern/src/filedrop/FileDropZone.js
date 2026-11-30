/**
 * An area for the Modern toolkit where the user drops files (or picks them with a dialog), with a
 * list of the files that shows their progress and lets a failed one be retried.
 *
 *     Ext.create('NC.filedrop.FileDropZone', {
 *         renderTo: Ext.getBody(),
 *         width: 480,
 *         url: '/upload',
 *         accept: ['image/*', '.pdf'],
 *         maxFileSize: 2 * 1024 * 1024,
 *         showPreviews: true,
 *         listeners: {
 *             filereject: function (zone, file, reason) { Ext.toast(reason); },
 *             uploadsuccess: function (zone, record, response) { Ext.toast('Uploaded'); }
 *         }
 *     });
 *
 * All configs, methods and events live in {@link NC.filedrop.FileDropZoneBase} and are the same in
 * the Classic toolkit; this class only provides the Modern root element. The upload itself is done
 * by an {@link NC.filedrop.UploadQueue}.
 */
Ext.define('NC.filedrop.FileDropZone', {
    extend: 'NC.filedrop.FileDropZoneBase',
    xtype: 'nc-filedropzone',

    initialize: function () {
        var me = this;

        me.callParent();

        // The element exists now.
        me.fileDropReady = true;
        me.fileDropDomReady = true;
        me.initFileDrop();
    },

    getFileDropRoot: function () {
        return this.element;
    },

    isFileDropDisabled: function () {
        return !!this.getDisabled();
    },

    updateDisabled: function (disabled, oldDisabled) {
        this.callParent([disabled, oldDisabled]);
        this.refreshFileDropState();
    }
});
