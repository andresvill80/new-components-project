/**
 * The shapes of a Gantt chart as plain numbers: where a bar is in its row, how big a milestone is,
 * how a link goes from one bar to another around the bars, and which rows are in view. There is no
 * drawing and no dates here (the timeline turns dates into x with {@link NC.gantt.TimeAxis} first),
 * so it can be used and tested on its own.
 *
 * y is counted from the top of the area of the rows, and a row `i` takes `[i * rowHeight,
 * (i + 1) * rowHeight)`.
 */
Ext.define('NC.gantt.Geometry', {
    singleton: true,

    requires: [
        'Ext.Array'
    ],

    /**
     * @property {Number} barRatio
     * How much of the height of a row a bar takes.
     */
    barRatio: 0.5,

    /**
     * @property {Number} summaryRatio
     * How much of the height of a row the bar of a summary task takes.
     */
    summaryRatio: 0.3,

    /**
     * @property {Number} milestoneRatio
     * The size of a milestone (the side of the square that the diamond is in) as a share of a row.
     */
    milestoneRatio: 0.6,

    /**
     * @property {Number} minWidth
     * The narrowest a bar is drawn, so a short task far away is still seen.
     */
    minWidth: 3,

    /**
     * @property {Number} linkGap
     * How far a link goes out of a bar, and how far before a bar it turns.
     */
    linkGap: 8,

    /**
     * Gets the shape of the bar of a task in its row.
     *
     * @param {String} kind `'bar'`, `'summary'` or `'milestone'`.
     * @param {Number} left The x of the start of the task.
     * @param {Number} right The x of the end of the task (the end of its last day). For a milestone,
     * the x of the middle of its day (`left` is used).
     * @param {Number} rowTop The y of the top of the row.
     * @param {Number} rowHeight
     * @param {Number} [percent=0] The progress, 0 to 100.
     * @return {Object} `{ kind, left, right, width, top, height, cy, progress }`; a milestone also
     * has `cx`. `progress` is the width of the part that is done.
     */
    getShape: function (kind, left, right, rowTop, rowHeight, percent) {
        var me = this,
            cy = rowTop + rowHeight / 2,
            height, width, size;

        if (kind === 'milestone') {
            size = Math.max(8, Math.round(rowHeight * me.milestoneRatio / 2) * 2);

            return {
                kind: kind,
                cx: left,
                cy: cy,
                left: left - size / 2,
                right: left + size / 2,
                width: size,
                top: cy - size / 2,
                height: size,
                progress: 0
            };
        }

        height = Math.max(kind === 'summary' ? 5 : 6, Math.round(rowHeight * (kind === 'summary' ? me.summaryRatio : me.barRatio)));
        width = Math.max(me.minWidth, right - left);

        return {
            kind: kind,
            left: left,
            right: left + width,
            width: width,
            top: Math.round(cy - height / 2),
            height: height,
            cy: cy,
            progress: Math.max(0, Math.min(100, percent || 0)) * width / 100
        };
    },

    /**
     * Gets the route of a link from the end of a bar to the start of another: out to the right, and
     * into the left of the second one. If the second one starts after the first one ends the route
     * has three parts; otherwise it goes between the two rows, so it never crosses a bar.
     *
     * @param {Object} from The shape of the first bar (`right` and `cy` are used).
     * @param {Object} to The shape of the second bar (`left` and `cy` are used).
     * @param {Number} rowHeight
     * @return {Number[][]} The route as `[x, y]` pairs.
     */
    getRoute: function (from, to, rowHeight) {
        var gap = this.linkGap,
            x1 = from.right,
            y1 = from.cy,
            x2 = to.left,
            y2 = to.cy,
            between;

        if (x2 >= x1 + gap + 4) {
            return [[x1, y1], [x1 + gap, y1], [x1 + gap, y2], [x2, y2]];
        }

        // Back over the bars: down (or up) to the line between the two rows, along it, and in.
        between = y1 + (y2 >= y1 ? rowHeight / 2 : -rowHeight / 2);

        return [[x1, y1], [x1 + gap, y1], [x1 + gap, between], [x2 - gap, between], [x2 - gap, y2], [x2, y2]];
    },

    /**
     * Writes a route as the text of a path (`M x,y L x,y ...`).
     * @param {Number[][]} points
     * @return {String}
     */
    toPath: function (points) {
        return Ext.Array.map(points, function (point, index) {
            return (index ? 'L' : 'M') + point[0] + ',' + point[1];
        }).join(' ');
    },

    /**
     * Writes the head of an arrow that ends at a point and points right, as the text of a closed path.
     * @param {Number[]} point The end of the route.
     * @param {Number} [size=6]
     * @return {String}
     */
    getArrow: function (point, size) {
        var s = size || 6;

        return 'M' + (point[0] - s) + ',' + (point[1] - s / 2 - 1) + ' L' + point[0] + ',' + point[1] +
            ' L' + (point[0] - s) + ',' + (point[1] + s / 2 + 1) + ' Z';
    },

    /**
     * @property {Number} edgeSize
     * How wide the grip at the right end of a bar is (the part that changes its duration), at most a
     * third of the bar.
     */
    edgeSize: 6,

    /**
     * Gets the x of the progress handle of a bar and the path of its triangle (it hangs under the end of
     * the part that is done).
     * @param {Object} shape The shape of a bar.
     * @return {Object} `{ x, path, top, bottom }`
     */
    getProgressHandle: function (shape) {
        var x = shape.left + shape.progress,
            top = shape.top + shape.height - 1,
            bottom = top + 8;

        return {
            x: x,
            top: top,
            bottom: bottom,
            path: 'M' + x + ',' + top + ' L' + (x - 4) + ',' + bottom + ' L' + (x + 4) + ',' + bottom + ' Z'
        };
    },

    /**
     * Gets the handle that a link is dragged from: a small circle just after the end of a bar or of a
     * milestone.
     * @param {Object} shape The shape of a bar or of a milestone.
     * @return {Object} `{ x, y, r }`
     */
    getLinkHandle: function (shape) {
        return { x: shape.right + 8, y: shape.cy, r: 4 };
    },

    /**
     * Gets how far a point is from a route (the nearest of its segments).
     * @param {Number[][]} route The points of the route, `[x, y]` each.
     * @param {Number} x
     * @param {Number} y
     * @return {Number} Pixels.
     */
    getRouteDistance: function (route, x, y) {
        var best = Infinity,
            i, a, b, dx, dy, t, px, py;

        for (i = 0; i < route.length - 1; i++) {
            a = route[i];
            b = route[i + 1];
            dx = b[0] - a[0];
            dy = b[1] - a[1];
            t = dx || dy ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
            px = a[0] + t * dx;
            py = a[1] + t * dy;
            best = Math.min(best, Math.sqrt((x - px) * (x - px) + (y - py) * (y - py)));
        }

        return best;
    },

    /**
     * Finds what is under a point: the link handle or the progress handle of a bar, the grip at the end
     * of a bar, or the body of a bar or of a milestone. A summary cannot be edited, so it is never found.
     *
     * @param {Object[]} shapes The shapes of the bars that are in view (see {@link #getShape}).
     * @param {Number} x
     * @param {Number} y
     * @param {Function} [showHandle] Called with a shape; `true` if the progress handle of that bar is
     * shown (so it can be taken). Without it no handle is found.
     * @return {Object} `{ mode, shape }` with `mode` being `'link'`, `'progress'`, `'resize'` or
     * `'move'`, or `null` if there is nothing.
     */
    hitTest: function (shapes, x, y, showHandle) {
        var me = this,
            found = null;

        Ext.Array.each(shapes, function (shape) {
            var handle, edge;

            if (shape.kind === 'summary') {
                return;
            }

            if (showHandle && showHandle(shape)) {
                handle = me.getLinkHandle(shape);

                if (Math.abs(x - handle.x) <= handle.r + 3 && Math.abs(y - handle.y) <= handle.r + 3) {
                    found = { mode: 'link', shape: shape };

                    return false;
                }
            }

            if (shape.kind === 'bar' && showHandle && showHandle(shape)) {
                handle = me.getProgressHandle(shape);

                if (Math.abs(x - handle.x) <= 6 && y >= handle.top && y <= handle.bottom + 1) {
                    found = { mode: 'progress', shape: shape };

                    return false;
                }
            }

            if (y >= shape.top && y <= shape.top + shape.height && x >= shape.left - 1 && x <= shape.right + 1) {
                edge = Math.min(me.edgeSize, shape.width / 3);

                found = {
                    mode: shape.kind === 'bar' && x >= shape.right - edge ? 'resize' : 'move',
                    shape: shape
                };

                return false;
            }
        });

        return found;
    },

    /**
     * Gets which rows are in view.
     *
     * @param {Number} scrollTop How far the rows are scrolled up.
     * @param {Number} height The height of the area of the rows.
     * @param {Number} rowHeight
     * @param {Number} count How many rows there are.
     * @return {Object} `{ first, last }`, both inclusive; `last < first` when there is none.
     */
    getVisibleRows: function (scrollTop, height, rowHeight, count) {
        return {
            first: Math.max(0, Math.floor(scrollTop / rowHeight)),
            last: Math.min(count - 1, Math.ceil((scrollTop + height) / rowHeight) - 1)
        };
    },

    /**
     * Joins consecutive `true` values: used to draw a weekend as one block and not as two days.
     * @param {Boolean[]} flags
     * @return {Object[]} `{ start, count }` of each run of `true`, `start` being an index in `flags`.
     */
    getRuns: function (flags) {
        var runs = [],
            run = null;

        Ext.Array.each(flags, function (flag, index) {
            if (flag) {
                if (run) {
                    run.count++;
                }
                else {
                    run = { start: index, count: 1 };
                    runs.push(run);
                }
            }
            else {
                run = null;
            }
        });

        return runs;
    }
});
