/**
 * An area for the Classic toolkit where the user drops files (or picks them with a dialog), with a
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
 * the Modern toolkit; this class only provides the Classic root element. The upload itself is done
 * by an {@link NC.filedrop.UploadQueue}.
 */
Ext.define('NC.filedrop.FileDropZone', {
    extend: 'NC.filedrop.FileDropZoneBase',
    xtype: 'nc-filedropzone',

    initComponent: function () {
        var me = this;

        me.callParent();

        // From here on config changes can add CSS classes.
        me.fileDropReady = true;
    },

    afterRender: function () {
        var me = this;

        me.callParent();

        me.fileDropDomReady = true;
        me.initFileDrop();
    },

    getFileDropRoot: function () {
        return this.el;
    },

    isFileDropDisabled: function () {
        return !!this.disabled;
    },

    // The height of the zone changes with the list. Classic's layout measured it when the page
    // was laid out, so the parents are told, or they cut the list off.
    onFileDropContentChange: function () {
        var me = this;

        if (me.rendered && !me.destroying && !me.destroyed) {
            me.updateLayout();
        }
    },

    onDisable: function () {
        this.callParent();
        this.refreshFileDropState();
    },

    onEnable: function () {
        this.callParent();
        this.refreshFileDropState();
    }
});
