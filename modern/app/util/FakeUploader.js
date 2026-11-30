/**
 * Demo helper that simulates a server for the file drop zone, because the test apps have no
 * upload endpoint. It makes an `uploader` function (see `NC.filedrop.FileDropZone`) that reports
 * progress in steps, and then succeeds or fails. The bigger the file, the more steps (and the
 * longer it takes).
 *
 *     uploader: MyApp.util.FakeUploader.create({ failFirst: true })
 *
 * To upload to a real server give the zone a `url` instead: `url: '/upload'`. Any endpoint that
 * accepts a `multipart/form-data` POST with a field called `file` works (an echo server, for
 * example).
 */
Ext.define('MyApp.util.FakeUploader', {
    singleton: true,

    /**
     * Makes an uploader.
     * @param {Object} [options]
     * @param {Number} [options.interval=250] Milliseconds between two steps.
     * @param {Boolean} [options.failFirst=false] `true` to fail the first try of every file: a
     * retry works.
     * @param {RegExp} [options.failPattern] Files whose name matches always fail.
     * @return {Function}
     */
    create: function (options) {
        var settings = Ext.apply({
                interval: 250,
                failFirst: false,
                failPattern: null
            }, options),
            attempts = {};

        return function (record, callbacks) {
            var id = String(record.getId()),
                name = record.get('name'),
                // One step for each 200 KB, from 4 to 20 steps.
                steps = Math.max(4, Math.min(20, Math.ceil(record.get('size') / 204800))),
                fail,
                step = 0,
                timer;

            attempts[id] = (attempts[id] || 0) + 1;

            fail = (settings.failFirst && attempts[id] === 1) ||
                (settings.failPattern && settings.failPattern.test(name));

            function tick() {
                step++;

                // A failing upload stops half way.
                if (fail && step > steps / 2) {
                    callbacks.onfailure({ status: 500, statusText: 'Simulated server error' });

                    return;
                }

                callbacks.onprogress(step * 100 / steps);

                if (step >= steps) {
                    callbacks.onsuccess({
                        status: 200,
                        statusText: 'OK',
                        responseText: Ext.encode({ ok: true, name: name })
                    });

                    return;
                }

                timer = Ext.defer(tick, settings.interval);
            }

            timer = Ext.defer(tick, settings.interval);

            return {
                abort: function () {
                    Ext.undefer(timer);
                }
            };
        };
    }
});
