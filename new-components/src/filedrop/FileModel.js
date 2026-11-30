/**
 * A file of an {@link NC.filedrop.UploadQueue}: what the user dropped or picked, and what is
 * happening to it. The records of the queue are of this class.
 *
 * `status` is one of:
 *
 * - `'queued'`: waiting to be uploaded;
 * - `'uploading'`: being uploaded, `progress` says how much (0 to 100);
 * - `'success'`: uploaded, `response` is what the server answered;
 * - `'failure'`: the upload failed, `error` says why (it can be retried);
 * - `'rejected'`: it was not accepted (type, size or count), `error` says why; it is not
 *   uploaded.
 */
Ext.define('NC.filedrop.FileModel', {
    extend: 'Ext.data.Model',

    requires: [
        'Ext.String'
    ],

    fields: [
        { name: 'name', type: 'string' },
        { name: 'size', type: 'int' },
        { name: 'type', type: 'string' },
        { name: 'status', type: 'string', defaultValue: 'queued' },
        { name: 'progress', type: 'int', defaultValue: 0 },
        { name: 'error', type: 'string' },

        // What the server answered.
        { name: 'response', type: 'auto', persist: false },

        // The address of an image of the file, for a preview (see `showPreviews`).
        { name: 'previewUrl', type: 'string', persist: false },

        // The native `File` (not for a rejected file).
        { name: 'file', type: 'auto', persist: false }
    ],

    /**
     * Tells whether the file is an image, by its type.
     * @return {Boolean}
     */
    isImage: function () {
        return Ext.String.startsWith(this.get('type'), 'image/', true);
    }
});
