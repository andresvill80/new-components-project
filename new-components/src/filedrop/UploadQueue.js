/**
 * The logic of {@link NC.filedrop.FileDropZone}, with no user interface: it validates the files,
 * keeps them in a store of {@link NC.filedrop.FileModel} records, uploads them a few at a time,
 * lets a failed one be retried, and fires events about all that. Both toolkits share it.
 *
 *     var queue = Ext.create('NC.filedrop.UploadQueue', {
 *         url: '/upload',
 *         accept: ['image/*', '.pdf'],
 *         maxFileSize: 2 * 1024 * 1024,
 *         listeners: {
 *             uploadsuccess: function (queue, record, response) { ... }
 *         }
 *     });
 *
 *     queue.addFiles(input.files);
 *
 * Files are sent with `Ext.Ajax`, as a `multipart/form-data` body. Ext JS reports no upload
 * progress, so the native request that `Ext.Ajax` makes is asked for it. A different way to send
 * them (or a simulation) can be given as the {@link #cfg-uploader}.
 *
 * Object URLs made for previews are released when a file is removed and when the queue is
 * destroyed.
 */
Ext.define('NC.filedrop.UploadQueue', {
    mixins: [
        'Ext.mixin.Observable'
    ],

    requires: [
        'NC.filedrop.FileModel',
        'Ext.Ajax',
        'Ext.Array',
        'Ext.Object',
        'Ext.String',
        'Ext.data.Store',
        'Ext.util.Format'
    ],

    /**
     * @event fileadd
     * Fires when a file is accepted and put in the queue.
     * @param {NC.filedrop.UploadQueue} queue This queue.
     * @param {NC.filedrop.FileModel} record The file.
     */

    /**
     * @event filereject
     * Fires when a file is not accepted. It is put in the queue as a rejected file, with the
     * reason as its `error`.
     * @param {NC.filedrop.UploadQueue} queue This queue.
     * @param {File} file The native file.
     * @param {String} reason Why it was rejected.
     * @param {NC.filedrop.FileModel} record The rejected file.
     */

    /**
     * @event uploadprogress
     * Fires as a file is uploaded.
     * @param {NC.filedrop.UploadQueue} queue This queue.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Number} percent From 0 to 100.
     */

    /**
     * @event uploadsuccess
     * Fires when a file was uploaded.
     * @param {NC.filedrop.UploadQueue} queue This queue.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Object} response What the server answered.
     */

    /**
     * @event uploadfailure
     * Fires when the upload of a file failed (it can be retried).
     * @param {NC.filedrop.UploadQueue} queue This queue.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Object} response What the server answered, if it did.
     */

    /**
     * @event allcomplete
     * Fires when every file that was being uploaded is done, successfully or not.
     * @param {NC.filedrop.UploadQueue} queue This queue.
     */

    /**
     * @property {String} typeText
     * Why a file of the wrong type was rejected: `{0}` is the name. Override for other languages.
     */
    typeText: '{0} is not an accepted type of file',

    /**
     * @property {String} sizeText
     * Why a file that is too large was rejected: `{0}` is the name, `{1}` its size and `{2}` the
     * limit.
     */
    sizeText: '{0} is {1}, and the limit is {2}',

    /**
     * @property {String} countText
     * Why a file was rejected because there are too many: `{0}` is the most that are allowed.
     */
    countText: 'Only {0} files are allowed',

    /**
     * @property {String} failedText
     * Why an upload failed when the server gave no reason.
     */
    failedText: 'The upload failed',

    config: {
        /**
         * @cfg {String} url
         * Where the files are sent (a POST with `multipart/form-data`).
         */
        url: null,

        /**
         * @cfg {String} fieldName
         * Name of the form field that has the file.
         */
        fieldName: 'file',

        /**
         * @cfg {Object} extraParams
         * More form fields that are sent with each file.
         */
        extraParams: null,

        /**
         * @cfg {Object} headers
         * Request headers, for example an authorization token.
         */
        headers: null,

        /**
         * @cfg {Boolean} multiple
         * `false` to keep only one file: a new one replaces the one that was there.
         */
        multiple: true,

        /**
         * @cfg {String[]} accept
         * The files that are accepted: a type (`'application/pdf'`), a group of types
         * (`'image/*'`) or an extension (`'.pdf'`). `null` accepts everything.
         */
        accept: null,

        /**
         * @cfg {Number} maxFileSize
         * The largest file, in bytes; `null` for no limit.
         */
        maxFileSize: null,

        /**
         * @cfg {Number} maxFiles
         * The most files in the queue (those that were rejected do not count); `null` for no
         * limit.
         */
        maxFiles: null,

        /**
         * @cfg {Boolean} autoUpload
         * `true` to upload a file as soon as it is accepted; `false` to wait for
         * {@link #method-upload}.
         */
        autoUpload: true,

        /**
         * @cfg {Number} concurrency
         * How many files are uploaded at the same time.
         */
        concurrency: 2,

        /**
         * @cfg {Boolean} showPreviews
         * `true` to make an object URL of each image, for a preview (`previewUrl`).
         */
        showPreviews: false,

        /**
         * @cfg {Number} timeout
         * Milliseconds a request can take; 0 for no limit.
         */
        timeout: 0,

        /**
         * @cfg {Function} uploader
         * Sends a file instead of `Ext.Ajax`: `function (record, callbacks)`, where `callbacks`
         * has `onprogress(percent)`, `onsuccess(response)` and `onfailure(response)`. It returns
         * an object with `abort()`, called when the file is removed.
         */
        uploader: null
    },

    constructor: function (config) {
        var me = this;

        me.active = 0;
        me.handles = {};
        me.started = false;
        me.manual = false;

        me.store = new Ext.data.Store({
            model: 'NC.filedrop.FileModel'
        });

        // Will call initConfig
        me.mixins.observable.constructor.call(me, config);
    },

    applyConcurrency: function (count) {
        return Ext.isNumeric(count) ? Math.max(1, Math.floor(+count)) : 2;
    },

    applyMaxFileSize: function (size) {
        return Ext.isNumeric(size) && +size > 0 ? +size : null;
    },

    applyMaxFiles: function (count) {
        return Ext.isNumeric(count) && +count > 0 ? Math.floor(+count) : null;
    },

    applyAccept: function (accept) {
        return accept ? Ext.Array.from(accept) : null;
    },

    /**
     * Gets the store of files.
     * @return {Ext.data.Store}
     */
    getStore: function () {
        return this.store;
    },

    /**
     * Tells whether a file is of an accepted type.
     * @param {File} file
     * @return {Boolean}
     */
    isAccepted: function (file) {
        var accept = this.getAccept(),
            name = String(file.name || '').toLowerCase(),
            type = String(file.type || '').toLowerCase(),
            ok = !accept || !accept.length;

        Ext.Array.each(accept, function (pattern) {
            pattern = String(pattern).toLowerCase();

            if (pattern.charAt(0) === '.') {
                ok = Ext.String.endsWith(name, pattern);
            }
            else if (Ext.String.endsWith(pattern, '/*')) {
                ok = Ext.String.startsWith(type, pattern.slice(0, -1));
            }
            else {
                ok = type === pattern;
            }

            // The first pattern that matches is enough.
            return !ok;
        });

        return ok;
    },

    /**
     * Gets why a file cannot be added, or `null` if it can.
     * @param {File} file
     * @param {Number} count How many files are already in the queue.
     * @return {String}
     */
    getRejection: function (file, count) {
        var me = this,
            max = me.getMaxFileSize(),
            format = Ext.util.Format.fileSize;

        if (!me.isAccepted(file)) {
            return Ext.String.format(me.typeText, file.name);
        }

        if (max && file.size > max) {
            return Ext.String.format(me.sizeText, file.name, format(file.size), format(max));
        }

        if (me.getMaxFiles() && count >= me.getMaxFiles()) {
            return Ext.String.format(me.countText, me.getMaxFiles());
        }

        return null;
    },

    /**
     * Puts files in the queue: the ones that are accepted wait to be uploaded, the others are
     * kept as rejected files, with the reason.
     * @param {FileList/File[]} files The files that were dropped or picked.
     * @return {Object} `{ added, rejected }`: arrays of records.
     */
    addFiles: function (files) {
        var me = this,
            result = { added: [], rejected: [] },
            list = Ext.Array.toArray(files);

        if (!me.getMultiple() && list.length) {
            // One file: it replaces the one that was there.
            list = list.slice(0, 1);
            me.clear();
        }

        Ext.Array.each(list, function (file) {
            var reason = me.getRejection(file, me.getCount()),
                record = me.store.add({
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    status: reason ? 'rejected' : 'queued',
                    error: reason || '',
                    file: reason ? null : file
                })[0];

            if (reason) {
                result.rejected.push(record);
                me.fireEvent('filereject', me, file, reason, record);
            }
            else {
                if (me.getShowPreviews() && record.isImage()) {
                    // native: Ext JS has no API to show a file the user picked; an object URL does
                    record.set('previewUrl', window.URL.createObjectURL(file), { dirty: false });
                }

                result.added.push(record);
                me.fireEvent('fileadd', me, record);
            }
        });

        me.pump();

        return result;
    },

    /**
     * Gets how many files are in the queue, not counting the rejected ones.
     * @return {Number}
     */
    getCount: function () {
        return this.store.queryBy(function (record) {
            return record.get('status') !== 'rejected';
        }).getCount();
    },

    /**
     * Uploads the files that are waiting (with `autoUpload` off, this is what starts them).
     */
    upload: function () {
        this.manual = true;
        this.pump();
    },

    /**
     * Uploads a file again after it failed.
     * @param {String} id The id of the record.
     */
    retry: function (id) {
        var me = this,
            record = me.store.getById(id);

        if (record && record.get('status') === 'failure') {
            record.set({ status: 'queued', progress: 0, error: '' });
            me.manual = true;
            me.pump();
        }
    },

    /**
     * Takes a file out of the queue: an upload that is going on is cancelled, and its preview is
     * released.
     * @param {String} id The id of the record.
     */
    removeFile: function (id) {
        var me = this,
            record = me.store.getById(id);

        if (record) {
            me.release(record);
            me.store.remove(record);
            me.pump();
        }
    },

    /**
     * Takes every file out of the queue and cancels the uploads.
     */
    clear: function () {
        var me = this;

        me.store.each(function (record) {
            me.release(record);
        });

        me.store.removeAll();
        me.active = 0;
        me.handles = {};
        me.started = false;
        me.manual = false;
    },

    doDestroy: function () {
        var me = this;

        // The uploads are cancelled and the previews released.
        me.clear();
        Ext.destroy(me.store);
        me.store = null;

        me.callParent();
    },

    privates: {
        // Cancels the upload of a record and releases its preview.
        release: function (record) {
            var me = this,
                id = record.getId(),
                handle = me.handles[id],
                url = record.get('previewUrl');

            if (handle) {
                delete me.handles[id];
                me.active--;

                if (handle.abort) {
                    handle.abort();
                }
            }

            if (url) {
                // native: an object URL has to be released, or the file stays in memory
                window.URL.revokeObjectURL(url);
                record.set('previewUrl', '', { dirty: false });
            }
        },

        // Starts the files that wait, as many as the concurrency allows.
        pump: function () {
            var me = this,
                index;

            if (me.destroyed || me.destroying) {
                return;
            }

            if (me.getAutoUpload() || me.manual) {
                while (me.active < me.getConcurrency()) {
                    index = me.store.findBy(function (record) {
                        return record.get('status') === 'queued';
                    });

                    if (index < 0) {
                        break;
                    }

                    me.start(me.store.getAt(index));
                }
            }

            // Nothing is waiting or running any more: the batch is done.
            if (me.started && !me.active && me.store.findBy(function (record) {
                return record.get('status') === 'queued';
            }) < 0) {
                me.started = false;
                me.manual = false;
                me.fireEvent('allcomplete', me);
            }
        },

        start: function (record) {
            var me = this,
                id = record.getId(),
                uploader = me.getUploader() || me.defaultUploader,
                handle,
                callbacks = {
                    onprogress: function (percent) {
                        me.onProgress(record, handle, percent);
                    },
                    onsuccess: function (response) {
                        me.onDone(record, handle, true, response);
                    },
                    onfailure: function (response) {
                        me.onDone(record, handle, false, response);
                    }
                };

            me.started = true;
            me.active++;
            record.set({ status: 'uploading', progress: 0, error: '' });

            // The handle is set before the uploader can answer, so a late answer can be told from
            // the answer of an upload that was cancelled.
            // The same object stays in `handles`: the uploader's `abort` is copied into it.
            handle = me.handles[id] = {};
            Ext.apply(handle, uploader.call(me, record, callbacks) || {});
        },

        // True while `handle` is still the upload of the record (it was not cancelled).
        isCurrent: function (record, handle) {
            var me = this;

            return !me.destroyed && !me.destroying && me.handles[record.getId()] === handle;
        },

        onProgress: function (record, handle, percent) {
            var me = this;

            if (!me.isCurrent(record, handle)) {
                return;
            }

            percent = Math.max(0, Math.min(100, Math.round(percent)));
            record.set('progress', percent);
            me.fireEvent('uploadprogress', me, record, percent);
        },

        onDone: function (record, handle, success, response) {
            var me = this,
                error;

            if (!me.isCurrent(record, handle)) {
                return;
            }

            delete me.handles[record.getId()];
            me.active--;

            if (success) {
                record.set({ status: 'success', progress: 100, response: response, error: '' });
                me.fireEvent('uploadsuccess', me, record, response);
            }
            else {
                error = me.getFailureText(response);
                record.set({ status: 'failure', response: response, error: error });
                me.fireEvent('uploadfailure', me, record, response);
            }

            me.pump();
        },

        // The reason of a failure, from what the server answered.
        getFailureText: function (response) {
            var text;

            if (Ext.isString(response) && response) {
                return response;
            }

            if (response && (response.status || response.statusText)) {
                text = Ext.String.trim((response.status || '') + ' ' + (response.statusText || ''));
            }

            return text || this.failedText;
        },

        // Sends the file with Ext.Ajax, as the body of a form.
        defaultUploader: function (record, callbacks) {
            var me = this,
                file = record.get('file'),
                form, request;

            // native: FormData builds the multipart/form-data body that carries a file
            form = new FormData();

            Ext.Object.each(me.getExtraParams() || {}, function (name, value) {
                form.append(name, value);
            });

            // native: the file goes in the form with its own name
            form.append(me.getFieldName(), file, file.name);

            request = Ext.Ajax.request({
                url: me.getUrl(),
                method: 'POST',
                rawData: form,
                // A null Content-Type is not sent: the browser sets it, with the boundary of the
                // form.
                headers: Ext.apply({ 'Content-Type': null }, me.getHeaders()),
                // 0 is no limit, and Ext.Ajax would take it for its own 30 seconds.
                timeout: me.getTimeout() || 86400000,
                success: function (response) {
                    callbacks.onsuccess(response);
                },
                failure: function (response) {
                    callbacks.onfailure(response);
                }
            });

            // native: Ext JS reports no upload progress: the request it made does
            if (request.xhr && request.xhr.upload) {
                request.xhr.upload.addEventListener('progress', function (e) {
                    if (e.lengthComputable) {
                        callbacks.onprogress(e.loaded * 100 / e.total);
                    }
                });
            }

            return {
                abort: function () {
                    Ext.Ajax.abort(request);
                }
            };
        }
    }
});
