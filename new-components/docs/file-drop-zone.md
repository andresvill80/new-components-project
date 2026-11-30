# File Drop Zone

`nc-filedropzone` is an area where the user drops files, or picks them with the file dialog, and a list of those files with their progress. It checks the type, the size and the number of files before it queues them, uploads a few at a time, and lets a failed upload be retried. Classic and Modern have the same configs, methods and events, and draw the same markup.

Classes: `NC.filedrop.FileDropZone` (`nc-filedropzone`), `NC.filedrop.UploadQueue` (the logic, with no user interface, usable on its own) and `NC.filedrop.FileModel` (a file in the queue).

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `url` | String | `null` | Where the files are sent: a `POST` of a `multipart/form-data` body, one request for each file. |
| `fieldName` | String | `'file'` | Name of the form field that has the file. |
| `extraParams` | Object | `null` | More form fields sent with each file. |
| `headers` | Object | `null` | Request headers, for example an authorization token. |
| `multiple` | Boolean | `true` | `false` keeps one file: a new one replaces the one that was there. |
| `accept` | String[] | `null` | What is accepted: a type (`'application/pdf'`), a group of types (`'image/*'`) or an extension (`'.pdf'`). `null` accepts everything. |
| `maxFileSize` | Number | `null` | Largest file in bytes. |
| `maxFiles` | Number | `null` | Most files in the list. Rejected files do not count. |
| `autoUpload` | Boolean | `true` | Upload a file as soon as it is accepted. `false` waits for `upload()`. |
| `concurrency` | Number | `2` | How many files are uploaded at the same time. |
| `showPreviews` | Boolean | `false` | Show a thumbnail of each image. |
| `timeout` | Number | `0` | Milliseconds a request can take; `0` is no limit. |
| `uploader` | Function | `null` | Sends a file instead of `Ext.Ajax`, see "Your own uploader". |
| `dropText` | String | `'Drag files here or'` | Text of the area. |
| `browseText` | String | `'browse'` | Text of the link that opens the dialog. |

The area also shows a hint built from `accept`, `maxFileSize` and `maxFiles`.

## Methods

| Method | Description |
|---|---|
| `upload()` | Uploads the files that wait (with `autoUpload: false` this starts them). |
| `clear()` | Takes every file out of the list and cancels the uploads. |
| `removeFile(id)` | Takes a file out of the list. An upload that is going on is cancelled. |
| `retry(id)` | Uploads a file again after it failed. |
| `addFiles(files)` | Puts files in the list as if they were dropped (a `FileList` or an array of `File`). |
| `getFiles()` | The records of all the files, with their `status`. |
| `getStore()` | The store of the files. |

`id` is the id of the record (`record.getId()`).

## Events

| Event | Arguments | Description |
|---|---|---|
| `fileadd` | `zone, record` | A file was accepted and queued. |
| `filereject` | `zone, file, reason` | A file was not accepted; `file` is the native `File` and `reason` the text the list shows. |
| `uploadprogress` | `zone, record, percent` | As a file is uploaded (0 to 100). |
| `uploadsuccess` | `zone, record, response` | A file was uploaded. |
| `uploadfailure` | `zone, record, response` | An upload failed (it can be retried). |
| `allcomplete` | `zone` | Every file that was being uploaded is done, successfully or not. |

## The files (FileModel)

Each file is a record with `name`, `size`, `type`, `status`, `progress` (0 to 100), `error`, `response`, `previewUrl` and `file` (the native `File`). `status` is one of `queued`, `uploading`, `success`, `failure` and `rejected`; a rejected file is kept in the list with its reason in `error`, and it is never uploaded.

## Behavior

- **Drop and browse:** the area highlights while files are dragged over it (not for other drags, such as text). A click, or Enter or Space on the focused area, opens the dialog, which is a hidden file input in the markup. Picking the same file twice works.
- **Checks before queueing:** the type against `accept`, the size against `maxFileSize` and the number against `maxFiles`. The message uses `Ext.util.Format.fileSize`: "photo.png is 3.4 MB, and the limit is 2 MB". Each rejected file appears in the list ("Not added: ...") and fires `filereject`; the user can dismiss it.
- **List:** name, size, a progress bar while uploading, the status, and buttons: retry (after a failure) and remove (cancel while uploading).
- **Uploads:** at most `concurrency` at the same time; the others wait. A failed file stays in the list until it is retried or removed.
- **Memory:** the object URLs of the previews are released when a file is removed, when the list is cleared and when the zone is destroyed. Uploads still going on are cancelled then too.

## Uploads

Files are sent with `Ext.Ajax.request`: a `FormData` with the file (and `extraParams`) goes as the `rawData`, with `Content-Type` left to the browser so it adds the boundary. Ext JS reports no upload progress, so the native request that `Ext.Ajax` makes (`request.xhr`) is asked for it; that, `FormData`, the object URLs and the drop and input events are the only native code, and each is marked with a comment.

The server gets a normal form POST, with the file in the field named `fieldName`. Any endpoint that reads `multipart/form-data` works. A response with a status of 200 to 299 is a success; the `response` argument is the `Ext.Ajax` response (`responseText`, `status`).

## Your own uploader

`uploader` replaces the request. It gets the record and an object of callbacks and returns an object with `abort`:

```javascript
uploader: function (record, callbacks) {
    var file = record.get('file'),
        task = myClient.send(file, {
            progress: function (loaded, total) { callbacks.onprogress(loaded * 100 / total); },
            done: function (result) { callbacks.onsuccess(result); },
            error: function (error) { callbacks.onfailure(error); }
        });

    return { abort: function () { task.cancel(); } };
}
```

The demo uses this to simulate a server (`MyApp.util.FakeUploader`), because the test apps have no upload endpoint.

## Examples

```javascript
// Classic and Modern are the same
{
    xtype: 'nc-filedropzone',
    url: '/api/upload',
    accept: ['image/*', '.pdf'],
    maxFileSize: 2 * 1024 * 1024,
    maxFiles: 10,
    showPreviews: true,
    extraParams: { folder: 'invoices' },
    headers: { Authorization: 'Bearer ...' },
    listeners: {
        filereject: function (zone, file, reason) { Ext.toast(reason); },
        uploadsuccess: 'onUploaded',
        allcomplete: 'onAllUploaded'
    }
}
```

```javascript
// Wait for a button
{ xtype: 'nc-filedropzone', reference: 'zone', url: '/api/upload', autoUpload: false }
// ... handler of the button:
this.lookup('zone').upload();
```

## Texts for other languages

Override these properties on the class or in a subclass: on `FileDropZone`, `statusTexts` (`queued`, `uploading`, `success`, `failure`, `rejected`), `removeText`, `cancelText`, `retryText`, `listLabel`, `acceptHintText`, `sizeHintText` and `countHintText`; on `UploadQueue`, `typeText`, `sizeText`, `countText` and `failedText`.

## Styling

- Variables in `sass/etc/all.scss`: `$nc-filedrop-border-color`, `-accent-color`, `-over-background`, `-background`, `-color`, `-muted-color`, `-row-border-color`, `-disabled-color`, `-success-color`, `-error-color`, `-bar-background`, `-preview-size`.
- Classes: `.nc-filedropzone`, `.nc-fd-drop`, `.nc-fd-over` (while dragging over), `.nc-fd-disabled`, `.nc-fd-list`, `.nc-fd-file`, `.nc-fd-status-<status>`, `.nc-fd-bar`, `.nc-fd-fill`, `.nc-fd-btn`.

## Accessibility

- The area is a button that can be focused (Tab) and opened with Enter or Space, with a visible focus ring. The file input itself is hidden from assistive technology.
- Each file's progress bar is a `progressbar` with its value, the buttons are named ("Remove: photo.png", "Retry: photo.png"), and rejections and failures are read from a polite live region.
- Success, failure and rejection are written in words, not only in color.

## Known limitations

- Every file is sent in its own request, whole: there are no chunks and no resuming.
- Folders that are dropped are not read (only the files that are in the drop).
- Dragging works with the mouse; on touch screens use the file dialog.
- The whole list is drawn, so it is meant for tens of files, not thousands.
