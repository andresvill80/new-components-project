/**
 * Shared base of {@link NC.filedrop.FileDropZone} for both toolkits: an area where files can be
 * dropped or picked, and the list of the files with their progress. It draws everything from
 * `Ext.XTemplate`s and delegates the work to an {@link NC.filedrop.UploadQueue}; the toolkit
 * classes only say which element is the root.
 *
 * Markup, the same in both toolkits:
 *
 *     .nc-fd-drop                    the area (the Tab stop; a click, Enter and Space open the dialog)
 *       .nc-fd-icon, .nc-fd-text (+ .nc-fd-browse), .nc-fd-hint
 *       input.nc-fd-input            the hidden file input
 *     ul.nc-fd-list
 *       li.nc-fd-file                + nc-fd-status-<status>
 *         .nc-fd-preview, .nc-fd-info (name, meta, progress bar), .nc-fd-actions (retry, remove)
 *     .nc-fd-live                    a message for screen readers
 *
 * The whole component is the target of drops: it listens to the drag events of its element
 * (counting the entries and the exits, so moving between its children does not end the drag) and
 * keeps the browser from opening a file that is dropped.
 *
 * Toolkit classes must set `fileDropReady = true` once the component can take CSS classes
 * (`initComponent` in Classic, `initialize` in Modern) and `fileDropDomReady = true` once the root
 * element exists, calling {@link #initFileDrop}, and implement {@link #getFileDropRoot} and
 * {@link #isFileDropDisabled}. Call {@link #refreshFileDropState} when the component is disabled
 * or enabled.
 *
 * @abstract
 */
Ext.define('NC.filedrop.FileDropZoneBase', {
    extend: 'Ext.Component',

    requires: [
        'NC.filedrop.UploadQueue',
        'Ext.Array',
        'Ext.String',
        'Ext.XTemplate',
        'Ext.util.Format'
    ],

    baseCls: 'nc-filedropzone',

    /**
     * @event fileadd
     * Fires when a file is accepted and put in the queue.
     * @param {NC.filedrop.FileDropZone} zone This zone.
     * @param {NC.filedrop.FileModel} record The file.
     */

    /**
     * @event filereject
     * Fires when a file is not accepted (wrong type, too large, too many). It is shown in the list
     * as a rejected file.
     * @param {NC.filedrop.FileDropZone} zone This zone.
     * @param {File} file The native file.
     * @param {String} reason Why it was rejected.
     */

    /**
     * @event uploadprogress
     * Fires as a file is uploaded.
     * @param {NC.filedrop.FileDropZone} zone This zone.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Number} percent From 0 to 100.
     */

    /**
     * @event uploadsuccess
     * Fires when a file was uploaded.
     * @param {NC.filedrop.FileDropZone} zone This zone.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Object} response What the server answered.
     */

    /**
     * @event uploadfailure
     * Fires when the upload of a file failed (it can be retried).
     * @param {NC.filedrop.FileDropZone} zone This zone.
     * @param {NC.filedrop.FileModel} record The file.
     * @param {Object} response What the server answered, if it did.
     */

    /**
     * @event allcomplete
     * Fires when every file that was being uploaded is done, successfully or not.
     * @param {NC.filedrop.FileDropZone} zone This zone.
     */

    /**
     * @property {Object} statusTexts
     * The text of each status of a file; `{0}` is the percent, or the reason. Override for other
     * languages.
     */
    statusTexts: {
        queued: 'Waiting',
        uploading: 'Uploading {0}%',
        success: 'Uploaded',
        failure: 'Failed: {0}',
        rejected: 'Not added: {0}'
    },

    /**
     * @property {String} removeText
     * Label of the button that takes a file out of the list.
     */
    removeText: 'Remove',

    /**
     * @property {String} cancelText
     * Label of that button while the file is being uploaded.
     */
    cancelText: 'Cancel',

    /**
     * @property {String} retryText
     * Label of the button that uploads a file again.
     */
    retryText: 'Retry',

    /**
     * @property {String} listLabel
     * Accessible label of the list of files.
     */
    listLabel: 'Files',

    /**
     * @property {String} acceptHintText
     * Hint under the drop text about the types that are accepted: `{0}` is the list.
     */
    acceptHintText: 'Accepted: {0}',

    /**
     * @property {String} sizeHintText
     * Hint about the largest file: `{0}` is its size.
     */
    sizeHintText: 'Up to {0} each',

    /**
     * @property {String} countHintText
     * Hint about the most files: `{0}` is how many.
     */
    countHintText: 'Up to {0} files',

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
         * The most files (those that were rejected do not count); `null` for no limit.
         */
        maxFiles: null,

        /**
         * @cfg {Boolean} autoUpload
         * `true` to upload a file as soon as it is accepted; `false` to wait for `upload()`.
         */
        autoUpload: true,

        /**
         * @cfg {Number} concurrency
         * How many files are uploaded at the same time.
         */
        concurrency: 2,

        /**
         * @cfg {Boolean} showPreviews
         * `true` to show a thumbnail of each image.
         */
        showPreviews: false,

        /**
         * @cfg {Number} timeout
         * Milliseconds a request can take; 0 for no limit.
         */
        timeout: 0,

        /**
         * @cfg {Function} uploader
         * Sends a file instead of `Ext.Ajax`: `function (record, callbacks)`, where `callbacks` has
         * `onprogress(percent)`, `onsuccess(response)` and `onfailure(response)`. It returns an
         * object with `abort()`. Useful to use another kind of request, or to simulate a server.
         */
        uploader: null,

        /**
         * @cfg {String} dropText
         * Text of the drop area.
         */
        dropText: 'Drag files here or',

        /**
         * @cfg {String} browseText
         * Text of the link that opens the file dialog.
         */
        browseText: 'browse'
    },

    updateUrl: function () {
        this.onFileDropConfigChange();
    },

    updateFieldName: function () {
        this.onFileDropConfigChange();
    },

    updateExtraParams: function () {
        this.onFileDropConfigChange();
    },

    updateHeaders: function () {
        this.onFileDropConfigChange();
    },

    updateMultiple: function () {
        this.onFileDropConfigChange();
    },

    updateAccept: function () {
        this.onFileDropConfigChange();
    },

    updateMaxFileSize: function () {
        this.onFileDropConfigChange();
    },

    updateMaxFiles: function () {
        this.onFileDropConfigChange();
    },

    updateAutoUpload: function () {
        this.onFileDropConfigChange();
    },

    updateConcurrency: function () {
        this.onFileDropConfigChange();
    },

    updateShowPreviews: function () {
        this.onFileDropConfigChange();
    },

    updateTimeout: function () {
        this.onFileDropConfigChange();
    },

    updateUploader: function () {
        this.onFileDropConfigChange();
    },

    updateDropText: function () {
        this.onFileDropConfigChange();
    },

    updateBrowseText: function () {
        this.onFileDropConfigChange();
    },

    /**
     * Uploads the files that are waiting (with `autoUpload` off, this is what starts them).
     */
    upload: function () {
        this.queue.upload();
    },

    /**
     * Takes every file out of the list and cancels the uploads.
     */
    clear: function () {
        this.queue.clear();
    },

    /**
     * Takes a file out of the list; an upload that is going on is cancelled.
     * @param {String} id The id of the record.
     */
    removeFile: function (id) {
        this.queue.removeFile(id);
    },

    /**
     * Uploads a file again after it failed.
     * @param {String} id The id of the record.
     */
    retry: function (id) {
        this.queue.retry(id);
    },

    /**
     * Puts files in the list, as if the user had dropped them.
     * @param {FileList/File[]} files
     */
    addFiles: function (files) {
        if (this.queue && !this.isFileDropDisabled()) {
            this.queue.addFiles(files);
        }
    },

    /**
     * Gets the records of the files: queued, uploading, uploaded, failed and rejected ones (see
     * the `status` of {@link NC.filedrop.FileModel}).
     * @return {NC.filedrop.FileModel[]}
     */
    getFiles: function () {
        return this.queue.getStore().getRange();
    },

    /**
     * Gets the store of the files.
     * @return {Ext.data.Store}
     */
    getStore: function () {
        return this.queue.getStore();
    },

    /**
     * Makes the queue, listens to the events and draws the zone. Call once the DOM exists.
     * @protected
     */
    initFileDrop: function () {
        var me = this,
            root = me.getFileDropRoot(),
            queue;

        queue = me.queue = new NC.filedrop.UploadQueue(me.getFileDropQueueConfig());

        // The zone tells what the queue tells, with itself as the first argument.
        Ext.Array.each(['fileadd', 'filereject', 'uploadprogress', 'uploadsuccess', 'uploadfailure',
            'allcomplete'], function (name) {
            queue.on(name, function () {
                // filereject has a fourth argument, the record, that the zone does not pass.
                var args = Ext.Array.slice(arguments, 1, name === 'filereject' ? 3 : undefined);

                me.onFileDropEvent(name, args);
                me.fireEvent.apply(me, [name, me].concat(args));
            });
        });

        me.fileDropStoreListeners = queue.getStore().on({
            datachanged: 'onFileDropStoreChange',
            update: 'onFileDropUpdate',
            scope: me,
            destroyable: true
        });

        me.mon(root, {
            click: 'onFileDropClick',
            keydown: 'onFileDropKeyDown',
            delegate: '.nc-fd-drop',
            scope: me
        });
        me.mon(root, {
            click: 'onFileDropButton',
            delegate: '.nc-fd-btn',
            scope: me
        });
        me.mon(root, {
            change: 'onFileDropInput',
            delegate: '.nc-fd-input',
            scope: me
        });

        // Drops are handled with the events of the element, not with Ext.drag.Target: the target
        // takes the pointer moving between two children of the zone as a drag that left, and then
        // ignores the drop. The zone counts the entries and the exits instead.
        me.fileDropDepth = 0;

        me.mon(root, {
            dragenter: 'onFileDropDragEnter',
            dragover: 'onFileDropDragOver',
            dragleave: 'onFileDropDragLeave',
            drop: 'onFileDropDrop',
            scope: me
        });

        me.refreshFileDropFrame();
    },

    onFileDropDragEnter: function (e) {
        var me = this;

        if (me.hasFiles(e)) {
            e.preventDefault();
            me.fileDropDepth++;

            if (!me.isFileDropDisabled()) {
                me.getFileDropRoot().addCls('nc-fd-over');
            }
        }
    },

    // The browser only allows a drop where the drag over is cancelled.
    onFileDropDragOver: function (e) {
        var me = this;

        if (me.hasFiles(e)) {
            e.preventDefault();

            // native: tells the browser what the drop does (it shows a "copy" cursor)
            e.browserEvent.dataTransfer.dropEffect = me.isFileDropDisabled() ? 'none' : 'copy';
        }
    },

    onFileDropDragLeave: function (e) {
        var me = this;

        if (me.hasFiles(e)) {
            me.fileDropDepth = Math.max(0, me.fileDropDepth - 1);

            if (!me.fileDropDepth) {
                me.getFileDropRoot().removeCls('nc-fd-over');
            }
        }
    },

    onFileDropDrop: function (e) {
        var me = this,
            // native: the files of a drop are in the browser's DataTransfer
            files = e.browserEvent.dataTransfer.files;

        // Do not let the browser open the file.
        e.preventDefault();

        me.fileDropDepth = 0;
        me.getFileDropRoot().removeCls('nc-fd-over');

        if (files && files.length) {
            me.addFiles(files);
        }
    },

    // The queue and the frame follow the configs.
    onFileDropConfigChange: function () {
        var me = this;

        if (me.queue) {
            me.queue.setConfig(me.getFileDropQueueConfig());
        }

        me.refreshFileDropFrame();
    },

    /**
     * Draws the drop area again, and the list.
     * @protected
     */
    refreshFileDropFrame: function () {
        var me = this,
            accept = me.getAccept();

        if (!me.fileDropReady || !me.fileDropDomReady || !me.queue || me.isDestroying ||
                me.destroying || me.destroyed) {
            return;
        }

        me.getFileDropRoot().setHtml(me.getFileDropFrameTpl().apply({
            dropText: me.getDropText(),
            browseText: me.getBrowseText(),
            hint: me.getFileDropHint(),
            label: me.getDropText() + ' ' + me.getBrowseText(),
            listLabel: me.listLabel,
            multiple: me.getMultiple() ? ' multiple' : '',
            accept: accept && accept.length ? ' accept="' + Ext.String.htmlEncode(accept.join(',')) + '"' : ''
        }));

        me.refreshFileDropList();
        me.refreshFileDropState();
    },

    /**
     * Draws the list of files.
     * @protected
     */
    refreshFileDropList: function () {
        var me = this,
            list;

        if (!me.fileDropDomReady || !me.queue || me.isDestroying || me.destroying || me.destroyed) {
            return;
        }

        list = me.getFileDropRoot().down('.nc-fd-list');

        if (list) {
            list.setHtml(me.getFileRowsTpl().apply({
                files: Ext.Array.map(me.queue.getStore().getRange(), function (record) {
                    return me.getFileRowData(record);
                })
            }));

            // The zone is taller or shorter now.
            me.onFileDropContentChange();
        }
    },

    /**
     * Called after the list of files was drawn, when the height of the zone may have changed.
     * Classic needs to tell its layout; Modern does not.
     * @template
     * @protected
     */
    onFileDropContentChange: Ext.emptyFn,

    /**
     * Brings the disabled state up to date. Call when the component is disabled or enabled.
     * @protected
     */
    refreshFileDropState: function () {
        var me = this,
            root, disabled;

        if (!me.fileDropDomReady || me.isDestroying || me.destroying || me.destroyed) {
            return;
        }

        root = me.getFileDropRoot();
        disabled = me.isFileDropDisabled();

        root[disabled ? 'addCls' : 'removeCls']('nc-fd-disabled');

        Ext.Array.each(root.query('.nc-fd-drop, .nc-fd-input'), function (node) {
            var el = Ext.fly(node);

            if (el.hasCls('nc-fd-input')) {
                el.set({ disabled: disabled ? 'disabled' : undefined });
            }
            else {
                el.set({
                    tabindex: disabled ? '-1' : '0',
                    'aria-disabled': disabled ? 'true' : 'false'
                });
            }
        });
    },

    // Something the queue told: a message for screen readers.
    onFileDropEvent: function (name, args) {
        var me = this,
            record;

        if (name === 'filereject') {
            me.setFileDropLive(args[1]);
        }
        else if (name === 'uploadfailure') {
            record = args[0];
            me.setFileDropLive(Ext.String.format(me.statusTexts.failure, record.get('error')) +
                ': ' + record.get('name'));
        }
        else if (name === 'allcomplete') {
            me.setFileDropLive('');
        }
    },

    onFileDropStoreChange: function () {
        var me = this;

        // A change comes with several events; the list is drawn once.
        if (!me.fileDropTimer) {
            me.fileDropTimer = Ext.defer(function () {
                me.fileDropTimer = null;
                me.refreshFileDropList();
            }, 10);
        }
    },

    onFileDropUpdate: function (store, record, operation, modified) {
        var me = this;

        // Progress changes often: only the bar and the text move.
        if (modified && modified.length === 1 && modified[0] === 'progress') {
            me.updateFileRowProgress(record);
        }
        else {
            me.onFileDropStoreChange();
        }
    },

    // A click on the area (not on the input, which also bubbles its click) opens the dialog.
    onFileDropClick: function (e) {
        var me = this;

        if (!Ext.fly(e.target).hasCls('nc-fd-input') && !me.isFileDropDisabled()) {
            me.openFileDialog();
        }
    },

    onFileDropKeyDown: function (e, target) {
        var me = this,
            key = e.getKey();

        if ((key === e.ENTER || key === e.SPACE) && e.target === target && !me.isFileDropDisabled()) {
            e.stopEvent();
            me.openFileDialog();
        }
    },

    onFileDropButton: function (e, target) {
        var el = Ext.fly(target),
            id = el.getAttribute('data-id');

        if (el.getAttribute('data-action') === 'retry') {
            this.retry(id);
        }
        else {
            this.removeFile(id);
        }
    },

    onFileDropInput: function (e, target) {
        var me = this;

        // native: the files that the user picked are in the input
        me.addFiles(target.files);
        // native: the input is emptied so the same file can be picked again
        target.value = '';
    },

    /**
     * Opens the dialog to pick files.
     * @private
     */
    openFileDialog: function () {
        var input = this.getFileDropRoot().down('.nc-fd-input');

        if (input) {
            // native: a click on the file input is what opens the dialog
            input.dom.click();
        }
    },

    /**
     * Brings the bar and the status text of a file up to date, without drawing the list.
     * @param {NC.filedrop.FileModel} record
     * @private
     */
    updateFileRowProgress: function (record) {
        var me = this,
            id = String(record.getId()),
            percent = record.get('progress');

        Ext.Array.each(me.getFileDropRoot().query('.nc-fd-file'), function (node) {
            var row = Ext.fly(node),
                bar;

            if (row.getAttribute('data-id') === id) {
                bar = row.down('.nc-fd-bar');

                if (bar) {
                    bar.set({ 'aria-valuenow': String(percent) });
                    bar.down('.nc-fd-fill').setStyle({ width: percent + '%' });
                }

                row.down('.nc-fd-status').setHtml(Ext.String.htmlEncode(me.getStatusText(record)));

                return false;
            }
        });
    },

    /**
     * Shows a message for screen readers (and nothing for the eyes).
     * @param {String} text
     * @private
     */
    setFileDropLive: function (text) {
        var live = this.getFileDropRoot().down('.nc-fd-live');

        if (live) {
            live.setHtml(Ext.String.htmlEncode(text));
        }
    },

    /**
     * Tells whether a drag carries files (and not, for example, text).
     * @param {Ext.event.Event} e A drag event.
     * @return {Boolean}
     * @private
     */
    hasFiles: function (e) {
        // native: the types of a DataTransfer say what is being dragged
        var transfer = e.browserEvent.dataTransfer,
            types = transfer ? Ext.Array.toArray(transfer.types) : [];

        return Ext.Array.contains(types, 'Files');
    },

    privates: {
        getFileDropQueueConfig: function () {
            var me = this;

            return {
                url: me.getUrl(),
                fieldName: me.getFieldName(),
                extraParams: me.getExtraParams(),
                headers: me.getHeaders(),
                multiple: me.getMultiple(),
                accept: me.getAccept(),
                maxFileSize: me.getMaxFileSize(),
                maxFiles: me.getMaxFiles(),
                autoUpload: me.getAutoUpload(),
                concurrency: me.getConcurrency(),
                showPreviews: me.getShowPreviews(),
                timeout: me.getTimeout(),
                uploader: me.getUploader()
            };
        },

        // The hint under the drop text: what is accepted, and the limits.
        getFileDropHint: function () {
            var me = this,
                accept = me.getAccept(),
                parts = [];

            if (accept && accept.length) {
                parts.push(Ext.String.format(me.acceptHintText, accept.join(', ')));
            }

            if (me.getMaxFileSize()) {
                parts.push(Ext.String.format(me.sizeHintText,
                    Ext.util.Format.fileSize(me.getMaxFileSize())));
            }

            if (me.getMaxFiles()) {
                parts.push(Ext.String.format(me.countHintText, me.getMaxFiles()));
            }

            return parts.join(' · ');
        },

        getStatusText: function (record) {
            var me = this,
                status = record.get('status'),
                text = me.statusTexts[status];

            if (status === 'uploading') {
                return Ext.String.format(text, record.get('progress'));
            }

            if (status === 'failure' || status === 'rejected') {
                return Ext.String.format(text, record.get('error'));
            }

            return text;
        },

        // What the template needs for one file.
        getFileRowData: function (record) {
            var me = this,
                status = record.get('status'),
                name = record.get('name'),
                label = status === 'uploading' ? me.cancelText : me.removeText;

            return {
                id: record.getId(),
                name: name,
                status: status,
                size: Ext.util.Format.fileSize(record.get('size')),
                statusText: me.getStatusText(record),
                progress: record.get('progress'),
                previewUrl: record.get('previewUrl'),
                showBar: status === 'uploading' || status === 'success',
                canRetry: status === 'failure',
                removeLabel: label,
                removeAria: Ext.String.format('{0}: {1}', label, name),
                retryAria: Ext.String.format('{0}: {1}', me.retryText, name),
                retryText: me.retryText
            };
        },

        getFileDropFrameTpl: function () {
            var proto = NC.filedrop.FileDropZoneBase.prototype;

            return proto.fileDropFrameTpl || (proto.fileDropFrameTpl = new Ext.XTemplate(
                '<div class="nc-fd-drop" role="button" tabindex="0" aria-label="{label:htmlEncode}">',
                    '<span class="nc-fd-icon" aria-hidden="true"></span>',
                    '<span class="nc-fd-text">{dropText:htmlEncode} ',
                        '<span class="nc-fd-browse">{browseText:htmlEncode}</span>',
                    '</span>',
                    '<tpl if="hint"><span class="nc-fd-hint">{hint:htmlEncode}</span></tpl>',
                    '<input type="file" class="nc-fd-input" tabindex="-1" aria-hidden="true"{multiple}{accept}>',
                '</div>',
                '<ul class="nc-fd-list" aria-label="{listLabel:htmlEncode}"></ul>',
                '<div class="nc-fd-live" role="status" aria-live="polite"></div>'
            ));
        },

        // Everything that comes from a file (its name, the reason it failed) is encoded.
        getFileRowsTpl: function () {
            var proto = NC.filedrop.FileDropZoneBase.prototype;

            return proto.fileRowsTpl || (proto.fileRowsTpl = new Ext.XTemplate(
                '<tpl for="files">',
                    '<li class="nc-fd-file nc-fd-status-{status}" data-id="{id:htmlEncode}">',
                        '<span class="nc-fd-preview" aria-hidden="true">',
                            '<tpl if="previewUrl"><img src="{previewUrl:htmlEncode}" alt="">',
                            '<tpl else><span class="nc-fd-fileicon"></span></tpl>',
                        '</span>',
                        '<span class="nc-fd-info">',
                            '<span class="nc-fd-name" title="{name:htmlEncode}">{name:htmlEncode}</span>',
                            '<span class="nc-fd-meta">',
                                '<span class="nc-fd-size">{size:htmlEncode}</span>',
                                '<span class="nc-fd-status">{statusText:htmlEncode}</span>',
                            '</span>',
                            '<tpl if="showBar">',
                                '<span class="nc-fd-bar" role="progressbar" aria-label="{name:htmlEncode}" ',
                                    'aria-valuemin="0" aria-valuemax="100" aria-valuenow="{progress}">',
                                    '<span class="nc-fd-fill" style="width:{progress}%"></span>',
                                '</span>',
                            '</tpl>',
                        '</span>',
                        '<span class="nc-fd-actions">',
                            '<tpl if="canRetry">',
                                '<button type="button" class="nc-fd-btn nc-fd-retry" data-action="retry" ',
                                    'data-id="{id:htmlEncode}" title="{retryText:htmlEncode}" ',
                                    'aria-label="{retryAria:htmlEncode}">',
                                    '<span aria-hidden="true">↻</span>',
                                '</button>',
                            '</tpl>',
                            '<button type="button" class="nc-fd-btn nc-fd-remove" data-action="remove" ',
                                'data-id="{id:htmlEncode}" title="{removeLabel:htmlEncode}" ',
                                'aria-label="{removeAria:htmlEncode}">',
                                '<span aria-hidden="true">×</span>',
                            '</button>',
                        '</span>',
                    '</li>',
                '</tpl>'
            ));
        }
    },

    doDestroy: function () {
        var me = this;

        me.fileDropReady = me.fileDropDomReady = false;
        Ext.undefer(me.fileDropTimer);
        Ext.destroy(me.fileDropStoreListeners);
        me.fileDropStoreListeners = null;

        // The uploads are cancelled and the previews released.
        Ext.destroy(me.queue);
        me.queue = null;

        me.callParent();
    },

    /**
     * Gets the element that receives the markup: the component's own element.
     * @return {Ext.dom.Element}
     * @abstract
     * @protected
     */
    getFileDropRoot: Ext.emptyFn,

    /**
     * Tells whether the zone is disabled.
     * @return {Boolean}
     * @abstract
     * @protected
     */
    isFileDropDisabled: Ext.emptyFn
});
